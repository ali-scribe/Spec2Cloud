import re

import pytest
from pydantic import ValidationError

import gemini_service as gs
from gemini_service import (
    FALLBACK_DIAGRAM,
    CloudAuditResponse,
    UsageItem,
    calculate_costs,
    strip_mermaid_fences,
    validate_mermaid,
)

# Small pricing table so the maths can be checked by hand.
PRICING = {
    "services": {
        "svc": {
            "name": "Test service",
            "usage_items": {
                "requests": {
                    "unit": "requests",
                    "unit_size": 1_000_000,
                    "period": "month",
                    "price_usd": 0.40,
                    "free_allowance": 2_000_000,
                },
                "reads": {
                    "unit": "reads",
                    "unit_size": 100_000,
                    "period": "day",
                    "price_usd": 0.06,
                    "free_allowance": 50_000,
                },
                "storage": {
                    "unit": "GB",
                    "unit_size": 1,
                    "period": "month",
                    "price_usd": None,
                    "free_allowance": 5,
                },
                "hours": {
                    "unit": "hours",
                    "unit_size": 1,
                    "period": "month",
                    "price_usd": 0.01,
                    "free_allowance": "about 730 hours",
                },
            },
        }
    }
}


def u(key, qty, period="month"):
    return UsageItem(
        service_name="Test",
        pricing_key=key,
        baseline_quantity=qty,
        period=period,
        usage_unit="x",
        assumption="test",
    )


def line(summary, key):
    return next(x for x in summary.lines if x.pricing_key == key)


def valid_audit(**over):
    data = {
        "project_name": "Demo",
        "project_summary": "A demo.",
        "mermaid_diagram": "graph TD\nA[Web] --> B[API]",
        "components": [
            {
                "name": "API",
                "purpose": "Serves data",
                "cloud_service": "Cloud Run",
                "category": "compute",
            }
        ],
        "usage": [
            {
                "service_name": "Cloud Run",
                "pricing_key": "cloud_run_requests.requests",
                "baseline_quantity": 3_000_000,
                "period": "month",
                "usage_unit": "requests",
                "assumption": "guess",
            }
        ],
        "free_tier_path": [
            {
                "service_name": "Cloud Run",
                "alternative": "Use free tier",
                "eligibility_notes": "billing account",
                "region_notes": "us regions",
                "limits_and_overage": "billed beyond",
            }
        ],
        "risks": [
            {"severity": "High", "title": "t", "explanation": "e", "mitigation": "m"}
        ]
        * 3,
        "assumptions": ["a"],
    }
    data.update(over)
    return data


# ------------------------------------------------------------- schema ------
def test_schema_builds_and_valid_response_parses():
    schema = CloudAuditResponse.model_json_schema()
    assert {"project_name", "mermaid_diagram", "usage", "risks"} <= set(
        schema["properties"]
    )
    parsed = CloudAuditResponse.model_validate(valid_audit())
    assert len(parsed.risks) == 3


def test_schema_rejects_bad_responses():
    with pytest.raises(ValidationError):
        CloudAuditResponse.model_validate(valid_audit(risks=[]))
    with pytest.raises(ValidationError):
        CloudAuditResponse.model_validate(valid_audit(risks=valid_audit()["risks"][:2]))
    bad_usage = valid_audit()["usage"][0] | {"baseline_quantity": -1}
    with pytest.raises(ValidationError):
        CloudAuditResponse.model_validate(valid_audit(usage=[bad_usage]))
    with pytest.raises(ValidationError):
        UsageItem.model_validate(
            valid_audit()["usage"][0] | {"baseline_quantity": float("inf")}
        )


# ------------------------------------------------------------ mermaid ------
def test_strip_fences_and_mermaid_word():
    assert (
        strip_mermaid_fences("```mermaid\ngraph TD\nA --> B\n```")
        == "graph TD\nA --> B"
    )
    assert strip_mermaid_fences("mermaid\ngraph TD\nA --> B") == "graph TD\nA --> B"
    assert strip_mermaid_fences("```\ngraph TD\nA --> B\n```") == "graph TD\nA --> B"


def test_valid_diagram_is_rebuilt():
    out, ok, _ = validate_mermaid(
        "```mermaid\ngraph TD\nA[Web app] --> B[API]\nB -->|reads| C[Db]\n```"
    )
    assert ok
    assert out.startswith("graph TD")
    assert 'A["Web app"]' in out and "B -->|reads| C" in out


def test_label_is_sanitised():
    out, ok, _ = validate_mermaid('graph TD\nA["<script>x</script>"] --> B')
    assert ok
    assert (
        "<" not in out and ">" not in out.replace("-->", "") and "script" in out.lower()
    )


@pytest.mark.parametrize(
    "bad",
    [
        "sequenceDiagram\nA->>B: hi",
        "graph TD\nA -- text --> B",
        'graph TD\nclick A "javascript:alert(1)"',
        "graph TD\nstyle A fill:#f00",
        "graph TD\nend --> B",
        "graph TD\nA",
        "",
    ],
)
def test_bad_diagrams_use_fallback(bad):
    out, ok, _ = validate_mermaid(bad)
    assert not ok and out == FALLBACK_DIAGRAM


def test_node_cap():
    many = "graph TD\n" + "\n".join(f"N{i} --> N{i + 1}" for i in range(16))  # 17 nodes
    out, ok, reason = validate_mermaid(many)
    assert not ok and out == FALLBACK_DIAGRAM and "large" in reason
    fifteen = "graph TD\n" + "\n".join(
        f"N{i} --> N{i + 1}" for i in range(14)
    )  # 15 nodes
    assert validate_mermaid(fifteen)[1]


# ------------------------------------------------------------ pricing ------
def test_monthly_allowance_applied_once():
    s = calculate_costs([u("svc.requests", 3_000_000)], 5000, 278.0, PRICING)
    x = line(s, "svc.requests")
    assert x.gross_cost_usd == pytest.approx(1.20)  # before free tier
    assert x.net_cost_usd == pytest.approx(0.40)  # 1,000,000 paid requests
    assert x.status == "paid"


def test_linear_scaling_from_5000_user_baseline():
    s = calculate_costs([u("svc.requests", 3_000_000)], 10_000, 278.0, PRICING)
    assert line(s, "svc.requests").quantity_monthly == pytest.approx(6_000_000)
    assert line(s, "svc.requests").net_cost_usd == pytest.approx(1.60)


def test_daily_quota_normalised_not_mixed_with_monthly():
    # 100,000 reads/day vs 50,000/day free: 50,000 paid per day, 1,500,000 per month.
    daily = calculate_costs([u("svc.reads", 100_000, "day")], 5000, 278.0, PRICING)
    assert line(daily, "svc.reads").paid_quantity_monthly == pytest.approx(1_500_000)
    assert line(daily, "svc.reads").net_cost_usd == pytest.approx(0.90)
    # The same load stated per month gives the same answer.
    monthly = calculate_costs(
        [u("svc.reads", 3_000_000, "month")], 5000, 278.0, PRICING
    )
    assert line(monthly, "svc.reads").net_cost_usd == pytest.approx(0.90)
    assert line(monthly, "svc.reads").free_allowance_monthly == pytest.approx(1_500_000)


def test_daily_quota_is_not_a_monthly_allowance():
    # Wrongly treating 50,000 as a monthly allowance would charge for 2,950,000 reads.
    s = calculate_costs([u("svc.reads", 60_000, "day")], 5000, 278.0, PRICING)
    assert line(s, "svc.reads").paid_quantity_monthly == pytest.approx(300_000)


def test_unknown_price_is_none_not_zero():
    s = calculate_costs([u("svc.storage", 50)], 5000, 278.0, PRICING)
    x = line(s, "svc.storage")
    assert x.net_cost_usd is None and x.gross_cost_usd is None
    assert x.status == "unknown_price"
    assert s.has_unknown and s.unknown_line_count == 1


def test_unknown_price_within_free_allowance_is_zero_net_but_gross_unknown():
    s = calculate_costs([u("svc.storage", 3)], 5000, 278.0, PRICING)
    x = line(s, "svc.storage")
    assert x.net_cost_usd == 0.0 and x.status == "within_free_allowance"
    assert x.gross_cost_usd is None
    assert not s.has_unknown


def test_text_allowance_is_unknown_not_zero():
    s = calculate_costs([u("svc.hours", 730)], 5000, 278.0, PRICING)
    x = line(s, "svc.hours")
    assert x.net_cost_usd is None and x.status == "unknown_allowance"
    assert x.gross_cost_usd == pytest.approx(7.30)


def test_unknown_keys_dropped_and_listed():
    s = calculate_costs(
        [u("svc.requests", 1), u("nope.thing", 5), u("bad", 5)], 5000, 278.0, PRICING
    )
    assert [x.pricing_key for x in s.lines] == ["svc.requests"]
    assert s.dropped_keys == ["nope.thing", "bad"]
    assert any("nope.thing" in n for n in s.notes)


def test_duplicate_keys_share_one_allowance():
    s = calculate_costs(
        [u("svc.requests", 1_500_000), u("svc.requests", 1_500_000)],
        5000,
        278.0,
        PRICING,
    )
    assert len(s.lines) == 1
    assert line(s, "svc.requests").net_cost_usd == pytest.approx(
        0.40
    )  # 3M total, one 2M allowance


def test_totals_and_pkr_conversion():
    s = calculate_costs(
        [u("svc.requests", 3_000_000), u("svc.storage", 50)], 5000, 250.0, PRICING
    )
    assert s.net_known_usd == pytest.approx(0.40)
    assert s.net_known_pkr == pytest.approx(100.0)
    assert s.has_unknown  # total is a minimum


def test_invalid_inputs_raise():
    with pytest.raises(ValueError):
        calculate_costs([], 0, 278.0, PRICING)
    with pytest.raises(ValueError):
        calculate_costs([], 5000, 0, PRICING)


def test_notes_state_assumptions():
    s = calculate_costs([u("svc.requests", 1)], 5000, 278.0, PRICING)
    text = " ".join(s.notes)
    assert "assumptions" in text and "5,000" in text and "linearly" in text


# --------------------------------------------------- real pricing.json ------
def test_real_pricing_file_keys_and_known_calculation():
    keys = gs.allowed_pricing_keys()
    assert "cloud_run_requests.requests" in keys and "firestore.reads" in keys
    s = calculate_costs(
        [
            u("cloud_run_requests.requests", 3_000_000),
            u("firestore.reads", 100_000, "day"),
        ]
    )
    assert line(s, "cloud_run_requests.requests").net_cost_usd == pytest.approx(0.40)
    firestore = line(s, "firestore.reads")
    assert firestore.net_cost_usd is None  # price not verified, never zero
    assert firestore.paid_quantity_monthly == pytest.approx(1_500_000)


def test_markdown_export_marks_minimum_and_unknown():
    audit = CloudAuditResponse.model_validate(
        valid_audit(
            usage=[
                valid_audit()["usage"][0],
                valid_audit()["usage"][0]
                | {
                    "pricing_key": "firestore.reads",
                    "period": "day",
                    "baseline_quantity": 100_000,
                },
            ]
        )
    )
    s = calculate_costs(audit.usage)
    md = gs.to_markdown(audit, s, "Illustrative sample, not Gemini output")
    assert "unknown" in md and "at least" in md and "```mermaid" in md
    assert "Illustrative sample, not Gemini output" in md


@pytest.mark.parametrize(
    "src",
    [
        "flowchart LR\nA[Web] --> B[API]",
        "graph TD; A[Web] --> B[API]; B --> C[(Database)]",
        'graph TD\nA["Web app"] --> B("API") --> C{Cache}',
        "graph TD\nA((User)) -->|HTTPS| B[Web]",
    ],
)
def test_common_gemini_variants_are_accepted_and_normalised(src):
    out, ok, reason = validate_mermaid(src)
    assert ok, reason
    lines = out.splitlines()
    assert lines[0] == "graph TD"
    # Every rebuilt line is either a ["label"] node or a plain --> edge.
    node_or_edge = re.compile(
        r'^[A-Za-z]\w*\["[^"\[\]]*"\]$|^[A-Za-z]\w* -->(\|[^|]*\|)? [A-Za-z]\w*$'
    )
    assert all(node_or_edge.match(x) for x in lines[1:])


def test_chain_creates_all_edges():
    out, ok, _ = validate_mermaid("graph TD\nA --> B --> C")
    assert ok and "A --> B" in out and "B --> C" in out


def test_prompt_asks_for_plain_counts_not_millions():
    prompt = gs.build_prompt("A ride sharing app for students in Lahore.")
    assert "plain count" in prompt and "1,000,000" in prompt
