import pytest
from google.genai import errors as genai_errors

import gemini_service as gs
from gemini_service import AuditError, CloudAuditResponse, calculate_costs

DESC = "A ride sharing web app for university students in Lahore with trips and seats."
SECRET = "SECRET-KEY-VALUE-123"


@pytest.fixture(autouse=True)
def isolate_env_file(tmp_path, monkeypatch):
    """Tests never read the real .env or its key."""
    monkeypatch.setattr(gs, "ENV_PATH", tmp_path / "missing.env")


def api_error(code, status):
    cls = genai_errors.ClientError if code < 500 else genai_errors.ServerError
    return cls(
        code,
        {"error": {"code": code, "message": f"{status} {SECRET}", "status": status}},
    )


class FakeResponse:
    def __init__(self, parsed):
        self.parsed = parsed


class FakeModels:
    def __init__(self, outcomes):
        self.outcomes = list(outcomes)
        self.calls = []

    def generate_content(self, model, contents, config):
        self.calls.append({"model": model, "contents": contents, "config": config})
        outcome = self.outcomes.pop(0)
        if isinstance(outcome, Exception):
            raise outcome
        return FakeResponse(outcome)


class FakeClient:
    def __init__(self, *outcomes):
        self.models = FakeModels(outcomes)


def good_audit(**update):
    return gs.get_preset("Campus Carpool FYP").model_copy(update=update)


def run(client, **kw):
    return gs.generate_audit(
        DESC, client=client, model="primary-m", fallback_model="fallback-m", **kw
    )


# ------------------------------------------------------------- presets -----
def test_three_approved_presets_exist():
    assert gs.PRESET_NAMES == [
        "Campus Carpool FYP",
        "Lahore Food Rescue",
        "E-Commerce MVP",
    ]
    assert all(gs.PRESET_DESCRIPTIONS[n] for n in gs.PRESET_NAMES)


@pytest.mark.parametrize("name", gs.PRESET_NAMES)
def test_preset_is_complete_and_local(name):
    audit = gs.get_preset(name)
    assert isinstance(audit, CloudAuditResponse)
    assert audit.project_name == name
    assert len(audit.risks) == 3
    assert audit.components and audit.free_tier_path and audit.usage
    assert any("assumptions" in a for a in audit.assumptions)
    safe, ok, reason = gs.validate_mermaid(audit.mermaid_diagram)
    assert ok, reason
    assert safe.count('["') <= gs.MAX_MERMAID_NODES
    valid = set(gs.allowed_pricing_keys())
    assert all(u.pricing_key in valid for u in audit.usage)
    assert calculate_costs(audit.usage).dropped_keys == []


def test_get_preset_returns_a_copy():
    a = gs.get_preset("E-Commerce MVP")
    a.project_name = "changed"
    assert gs.get_preset("E-Commerce MVP").project_name == "E-Commerce MVP"
    with pytest.raises(KeyError):
        gs.get_preset("nope")


def test_presets_need_no_key_or_network(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.setattr(
        gs.genai,
        "Client",
        lambda *a, **k: pytest.fail("Gemini client must not be created"),
    )
    for name in gs.PRESET_NAMES:
        audit = gs.get_preset(name)
        summary = calculate_costs(audit.usage)
        assert summary.lines
        assert "assumptions" in gs.to_markdown(audit, summary, gs.SAMPLE_LABEL)


def test_carpool_baseline_is_fully_inside_free_allowances():
    s = calculate_costs(gs.get_preset("Campus Carpool FYP").usage)
    assert s.net_known_usd == 0 and not s.has_unknown
    assert all(x.status == "within_free_allowance" for x in s.lines)
    assert all(
        gs.net_display(x).startswith("$0.00 (within verified free allowance)")
        for x in s.lines
    )


def test_carpool_scales_to_known_paid_plus_unknown_lines():
    s = calculate_costs(gs.get_preset("Campus Carpool FYP").usage, users=20_000)
    # requests 4M paid x 0.40/M, cpu 180k x 0.000024, memory 360k x 0.0000025
    assert s.net_known_usd == pytest.approx(1.60 + 4.32 + 0.90)
    assert s.has_unknown  # Firestore and others are billable but have no verified price


def test_food_rescue_has_one_unknown_line_not_zero():
    s = calculate_costs(gs.get_preset("Lahore Food Rescue").usage)
    unknown = [x for x in s.lines if x.net_cost_usd is None]
    assert [x.pricing_key for x in unknown] == ["firestore.reads"]
    assert unknown[0].gross_cost_usd is None
    assert gs.net_display(unknown[0]).startswith("unknown")
    assert gs.gross_display(unknown[0]) == "unknown"
    assert s.has_unknown


def test_ecommerce_mixes_paid_and_unknown():
    s = calculate_costs(gs.get_preset("E-Commerce MVP").usage)
    assert s.net_known_usd == pytest.approx(0.40 + 0.48 + 0.05)
    assert {x.pricing_key for x in s.lines if x.net_cost_usd is None} == {
        "firestore.reads",
        "cloud_storage.storage_gb_month",
        "cloud_storage.class_b_operations",
    }


def test_display_labels():
    s = calculate_costs(gs.get_preset("E-Commerce MVP").usage)
    paid = next(x for x in s.lines if x.status == "paid")
    assert gs.net_display(paid).startswith("$") and "unknown" not in gs.net_display(
        paid
    )
    unknown = next(x for x in s.lines if x.status == "unknown_price")
    assert gs.gross_display(unknown) == "unknown"
    assert "price not verified" in gs.net_display(unknown)


# ----------------------------------------------------------- generation ----
def test_success_uses_schema_config_and_primary_model():
    client = FakeClient(good_audit())
    result = run(client)
    call = client.models.calls[0]
    assert call["model"] == "primary-m" and len(client.models.calls) == 1
    assert call["config"].response_schema is CloudAuditResponse
    assert call["config"].response_mime_type == "application/json"
    assert not result.used_fallback and result.model_used == "primary-m"


def test_prompt_lists_keys_wraps_description_and_forbids_prices():
    client = FakeClient(good_audit())
    run(client)
    prompt = client.models.calls[0]["contents"]
    assert "<app_description>" in prompt and DESC in prompt
    assert "cloud_run_requests.requests" in prompt
    assert "never prices" in prompt.lower()
    assert (
        "never state prices"
        in client.models.calls[0]["config"].system_instruction.lower()
    )


def test_gemini_prices_never_reach_the_calculation():
    # Even if usage text mentions prices, the cost comes only from pricing.json.
    audit = good_audit()
    audit.usage[0].assumption = "Costs $999 per request"
    result = run(FakeClient(audit))
    s = calculate_costs(result.audit.usage)
    assert s.net_known_usd == 0


def test_unsafe_diagram_is_replaced_with_notice():
    bad = good_audit(mermaid_diagram='graph TD\nclick A "javascript:alert(1)"')
    result = run(FakeClient(bad))
    assert result.audit.mermaid_diagram == gs.FALLBACK_DIAGRAM
    assert any("safe default" in n for n in result.notices)


def test_fenced_diagram_is_cleaned():
    fenced = good_audit(mermaid_diagram="```mermaid\ngraph TD\nA[Web] --> B[API]\n```")
    result = run(FakeClient(fenced))
    assert "```" not in result.audit.mermaid_diagram and not result.notices


def test_quota_falls_back_once_and_is_honest():
    client = FakeClient(api_error(429, "RESOURCE_EXHAUSTED"), good_audit())
    result = run(client)
    assert [c["model"] for c in client.models.calls] == ["primary-m", "fallback-m"]
    assert result.used_fallback and result.model_used == "fallback-m"
    assert "per project" in result.notices[0]


def test_model_unavailable_falls_back_once():
    client = FakeClient(api_error(404, "NOT_FOUND"), good_audit())
    assert run(client).used_fallback
    assert len(client.models.calls) == 2


def test_both_models_rate_limited_gives_project_wide_message_without_more_retries():
    client = FakeClient(
        api_error(429, "RESOURCE_EXHAUSTED"), api_error(429, "RESOURCE_EXHAUSTED")
    )
    with pytest.raises(AuditError) as err:
        run(client)
    assert len(client.models.calls) == 2  # exactly one fallback, no retry loop
    msg = err.value.message
    assert err.value.kind == "quota"
    assert (
        "project-wide" in msg and "midnight Pacific" in msg and "offline preset" in msg
    )
    assert SECRET not in msg


def test_no_fallback_when_same_or_missing_fallback_model():
    client = FakeClient(api_error(429, "RESOURCE_EXHAUSTED"))
    with pytest.raises(AuditError) as err:
        gs.generate_audit(DESC, client=client, model="m", fallback_model="m")
    assert len(client.models.calls) == 1 and "No separate fallback" in err.value.message


@pytest.mark.parametrize(
    "exc,kind",
    [
        (api_error(403, "PERMISSION_DENIED"), "invalid_key"),
        (api_error(401, "UNAUTHENTICATED"), "invalid_key"),
        (ConnectionError("down"), "network"),
        (TimeoutError("slow"), "network"),
    ],
)
def test_other_errors_do_not_trigger_fallback(exc, kind):
    client = FakeClient(exc)
    with pytest.raises(AuditError) as err:
        run(client)
    assert err.value.kind == kind and len(client.models.calls) == 1
    assert SECRET not in err.value.message


def test_unparsed_or_invalid_output_is_a_controlled_error():
    for outcome in (None, "not json", {"project_name": "x"}):
        client = FakeClient(outcome)
        with pytest.raises(AuditError) as err:
            run(client)
        assert err.value.kind == "bad_output" and len(client.models.calls) == 1


def test_dict_output_is_validated():
    result = run(FakeClient(good_audit().model_dump()))
    assert result.model_used == "primary-m"


def test_all_unknown_pricing_keys_is_rejected_and_some_are_reported():
    audit = good_audit()
    for u in audit.usage:
        u.pricing_key = "made_up.thing"
    with pytest.raises(AuditError) as err:
        run(FakeClient(audit))
    assert err.value.kind == "bad_output"
    mixed = good_audit()
    mixed.usage[0].pricing_key = "made_up.thing"
    result = run(FakeClient(mixed))
    assert any("made_up.thing" in n for n in result.notices)


def test_input_validation_makes_no_call():
    client = FakeClient()
    for bad in ("", "short", "x" * (gs.MAX_DESCRIPTION_CHARS + 1)):
        with pytest.raises(AuditError) as err:
            gs.generate_audit(bad, client=client)
        assert err.value.kind == "input"
    assert client.models.calls == []


def test_missing_key_is_a_friendly_error(monkeypatch):
    monkeypatch.setattr(gs, "load_env_file", lambda *a, **k: None)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    with pytest.raises(AuditError) as err:
        gs.generate_audit(DESC)
    assert err.value.kind == "missing_key" and "GEMINI_API_KEY" in err.value.message


def test_placeholder_key_counts_as_missing(monkeypatch):
    monkeypatch.setattr(gs, "load_env_file", lambda *a, **k: None)
    monkeypatch.setenv("GEMINI_API_KEY", "your-api-key-here")
    assert gs.get_api_key() is None
    assert gs.get_api_key("  explicit  ") == "explicit"


def test_models_are_configurable(monkeypatch):
    monkeypatch.setattr(gs, "load_env_file", lambda *a, **k: None)
    monkeypatch.setenv("GEMINI_MODEL", "model-a")
    monkeypatch.setenv("GEMINI_FALLBACK_MODEL", "model-b")
    assert gs.get_models() == ("model-a", "model-b")
    monkeypatch.delenv("GEMINI_MODEL")
    monkeypatch.delenv("GEMINI_FALLBACK_MODEL")
    assert gs.get_models() == (gs.DEFAULT_MODEL, gs.DEFAULT_FALLBACK_MODEL)


def test_env_file_does_not_override_real_environment(tmp_path, monkeypatch):
    env = tmp_path / ".env"
    env.write_text(
        "# c\nGEMINI_MODEL=from-file\nOTHER_VAR='quoted'\n", encoding="utf-8"
    )
    monkeypatch.setenv("GEMINI_MODEL", "from-env")
    monkeypatch.delenv("OTHER_VAR", raising=False)
    gs.load_env_file(env)
    assert gs.os.environ["GEMINI_MODEL"] == "from-env"
    assert gs.os.environ["OTHER_VAR"] == "quoted"
    monkeypatch.delenv("OTHER_VAR")


def test_schema_sent_to_gemini_has_no_heavy_constraints():
    # Gemini returned 400 "too many states" when these keywords were present.
    text = str(CloudAuditResponse.model_json_schema())
    for keyword in (
        "maxLength",
        "minLength",
        "maxItems",
        "minItems",
        "minimum",
        "maximum",
    ):
        assert keyword not in text


def test_long_text_is_trimmed_not_rejected():
    data = good_audit().model_dump()
    data["risks"][0]["title"] = "x" * 500
    audit = CloudAuditResponse.model_validate(data)
    assert len(audit.risks[0].title) == 100


def test_json_text_is_used_when_parsed_is_missing():
    class TextOnly:
        parsed = None
        text = good_audit().model_dump_json()

    class Models:
        def generate_content(self, model, contents, config):
            return TextOnly()

    class Client:
        models = Models()

    assert run(Client()).model_used == "primary-m"


# ------------------------------------------------------ UI helper logic ----
def test_parse_rate_payload_accepts_only_valid_pkr():
    good = {
        "result": "success",
        "rates": {"PKR": 281.5},
        "time_last_update_utc": "Sun, 29 Nov 2026",
    }
    info = gs.parse_rate_payload(good)
    assert info.rate == 281.5 and info.live and "29 Nov 2026" in info.label
    for bad in (
        None,
        {"result": "error"},
        {"result": "success", "rates": {}},
        {"result": "success", "rates": {"PKR": 0}},
        {"result": "success", "rates": {"PKR": "280"}},
        {"result": "success", "rates": {"PKR": float("nan")}},
    ):
        assert gs.parse_rate_payload(bad) is None


def test_rate_falls_back_on_network_error(monkeypatch):
    import requests

    def boom(*a, **k):
        raise requests.ConnectionError("offline")

    monkeypatch.setattr(requests, "get", boom)
    info = gs.get_usd_pkr_rate()
    assert info.rate == 278.0 and not info.live and "not live" in info.label


def test_diagram_as_text_uses_labels():
    safe, ok, _ = gs.validate_mermaid("graph TD\nA[Web] -->|HTTPS| B[API]\nB --> C[Db]")
    assert ok
    assert gs.diagram_as_text(safe) == ["Web → API (HTTPS)", "API → Db"]


def test_service_coverage_counts_services_not_lines():
    s = calculate_costs(gs.get_preset("Lahore Food Rescue").usage)
    priced, total, unknown = gs.service_coverage(s)
    assert (priced, total) == (3, 4) and unknown == ["Cloud Firestore"]


def test_highest_severity_and_source_line():
    assert gs.highest_severity(gs.get_preset("Campus Carpool FYP")) == "High"
    line = gs.pricing_source_line()
    assert "2026-11-29" in line and "pricing.json" in line
