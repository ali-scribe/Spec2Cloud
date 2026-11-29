"""Golden regression tests for the pricing engine and Markdown export.

Fixtures live in tests/golden/. They were generated from the pre-migration
implementation. A failure here means pricing or export output changed. No
Gemini or network calls are made.
"""

import json
import math

import pytest

import gemini_service as gs
import golden_support as gold

CASES = [(p, u) for p in gold.PRESETS for u in gold.USER_COUNTS]
IDS = [gold.stem(p, u) for p, u in CASES]


def assert_same(actual, expected, path="root"):
    """Deep compare. Floats use a tight relative tolerance, everything else is exact."""
    if isinstance(expected, bool) or expected is None or isinstance(actual, bool):
        assert actual is expected, f"{path}: {actual!r} != {expected!r}"
    elif isinstance(expected, float) or isinstance(actual, float):
        assert isinstance(actual, int | float), f"{path}: {actual!r} is not a number"
        assert math.isclose(actual, expected, rel_tol=1e-9, abs_tol=1e-12), (
            f"{path}: {actual!r} != {expected!r}"
        )
    elif isinstance(expected, dict):
        assert isinstance(actual, dict) and actual.keys() == expected.keys(), path
        for key in expected:
            assert_same(actual[key], expected[key], f"{path}.{key}")
    elif isinstance(expected, list):
        assert isinstance(actual, list) and len(actual) == len(expected), path
        for i, (a, e) in enumerate(zip(actual, expected, strict=True)):
            assert_same(a, e, f"{path}[{i}]")
    else:
        assert actual == expected, f"{path}: {actual!r} != {expected!r}"


def load(preset, users):
    return json.loads(gold.json_path(preset, users).read_text(encoding="utf-8"))


# ------------------------------------------------------------ coverage ------
def test_every_preset_and_user_count_has_both_fixtures():
    assert gold.PRESETS == [
        "Campus Carpool FYP",
        "Lahore Food Rescue",
        "E-Commerce MVP",
    ]
    assert gold.USER_COUNTS == [100, 5_000, 20_000, 100_000]
    for preset, users in CASES:
        assert gold.json_path(preset, users).is_file(), (preset, users, "json")
        assert gold.md_path(preset, users).is_file(), (preset, users, "md")


def test_fixtures_use_the_fixed_rate():
    assert gold.RATE_PKR == 278.0
    for preset, users in CASES:
        data = load(preset, users)
        assert data["rate_pkr"] == 278.0 == data["summary"]["rate_pkr"]


# ------------------------------------------------------------ regression ----
@pytest.mark.parametrize(("preset", "users"), CASES, ids=IDS)
def test_pricing_matches_golden_json(preset, users):
    assert_same(gold.build_json(preset, users), load(preset, users))


@pytest.mark.parametrize(("preset", "users"), CASES, ids=IDS)
def test_markdown_export_matches_golden(preset, users):
    expected = gold.md_path(preset, users).read_text(encoding="utf-8")
    assert gold.build_markdown(preset, users) == expected


@pytest.mark.parametrize(("preset", "users"), CASES, ids=IDS)
def test_markdown_total_agrees_with_fixture_total(preset, users):
    data = load(preset, users)["summary"]
    md = gold.md_path(preset, users).read_text(encoding="utf-8")
    prefix = "at least " if data["has_unknown"] else ""
    assert f"**Total after free tier: {prefix}{gs.fmt_usd(data['net_known_usd'])}" in md
    assert f"about Rs. {data['net_known_pkr']:,.0f} at 278 PKR/USD" in md
    assert "Illustrative sample, not Gemini output" in md


# ------------------------------------------------------------ unknowns ------
def unpriced_keys():
    """pricing keys whose price_usd is null in pricing.json, read independently."""
    out = set()
    for svc, v in gs.load_pricing()["services"].items():
        for item, spec in v["usage_items"].items():
            if spec.get("price_usd") is None:
                out.add(f"{svc}.{item}")
    return out


@pytest.mark.parametrize(("preset", "users"), CASES, ids=IDS)
def test_unknown_prices_stay_unknown_never_zero(preset, users):
    unpriced = unpriced_keys()
    summary = load(preset, users)["summary"]
    unknown_lines = 0
    for line in summary["lines"]:
        key = line["pricing_key"]
        if key in unpriced:
            # A null price can never produce a gross cost or a "paid" line.
            assert line["gross_cost_usd"] is None, key
            assert line["status"] != "paid", key
            if line["status"] == "within_free_allowance":
                assert line["net_cost_usd"] == 0.0 and line["paid_quantity_monthly"] == 0
            else:
                assert line["status"] == "unknown_price", key
                assert line["net_cost_usd"] is None, key
        if line["net_cost_usd"] is None:
            unknown_lines += 1
    assert summary["unknown_line_count"] == unknown_lines
    assert summary["has_unknown"] is (unknown_lines > 0)


def test_unknown_lines_are_excluded_from_totals_not_added_as_zero():
    for preset, users in CASES:
        s = load(preset, users)["summary"]
        known = [x["net_cost_usd"] for x in s["lines"] if x["net_cost_usd"] is not None]
        assert s["net_known_usd"] == pytest.approx(sum(known))
        assert s["net_known_pkr"] == pytest.approx(sum(known) * 278.0)


def test_some_fixture_actually_exercises_each_status():
    statuses = {
        line["status"]
        for preset, users in CASES
        for line in load(preset, users)["summary"]["lines"]
    }
    assert {"paid", "within_free_allowance", "unknown_price"} <= statuses


@pytest.mark.parametrize(("preset", "users"), CASES, ids=IDS)
def test_unknown_display_text_says_unknown(preset, users):
    data = load(preset, users)
    by_key = {x["pricing_key"]: x for x in data["summary"]["lines"]}
    for row in data["line_display"]:
        line = by_key[row["pricing_key"]]
        if line["status"] == "unknown_price":
            assert row["net"].startswith("unknown")
        if line["gross_cost_usd"] is None:
            assert row["gross"] == "unknown"


# --------------------------------------------------- free allowance once ----
def expected_line(preset, users, key):
    """Recompute one line from pricing.json and the raw preset usage."""
    services = gs.load_pricing()["services"]
    svc, _, item_name = key.partition(".")
    item = services[svc]["usage_items"][item_name]
    mult = gs.DAYS_PER_MONTH if item["period"] == "day" else 1
    scale = users / gs.BASELINE_USERS
    native = 0.0
    for u in gs.get_preset(preset).usage:
        if u.pricing_key != key:
            continue
        q = u.baseline_quantity
        if u.period != item["period"]:
            q = q / 30 if item["period"] == "day" else q * 30
        native += q
    native *= scale
    allowance = item["free_allowance"]
    paid = max(0.0, native - allowance)
    return native * mult, paid * mult, item.get("price_usd"), item.get("unit_size") or 1


@pytest.mark.parametrize(("preset", "users"), CASES, ids=IDS)
def test_free_allowance_is_applied_exactly_once_per_line(preset, users):
    for line in load(preset, users)["summary"]["lines"]:
        month_qty, paid_month, price, unit = expected_line(
            preset, users, line["pricing_key"]
        )
        assert line["quantity_monthly"] == pytest.approx(month_qty)
        assert line["paid_quantity_monthly"] == pytest.approx(paid_month)
        if price is not None and paid_month > 0:
            assert line["net_cost_usd"] == pytest.approx(paid_month / unit * price)
        if price is not None:
            assert line["gross_cost_usd"] == pytest.approx(month_qty / unit * price)


@pytest.mark.parametrize("preset", gold.PRESETS)
@pytest.mark.parametrize("users", gold.USER_COUNTS)
def test_splitting_usage_across_duplicate_lines_does_not_reapply_allowance(
    preset, users
):
    audit = gs.get_preset(preset)
    split = []
    for u in audit.usage:  # each line becomes two halves with the same key
        half = u.model_copy(update={"baseline_quantity": u.baseline_quantity / 2})
        split += [half, half.model_copy()]
    whole = gs.calculate_costs(audit.usage, users, gold.RATE_PKR)
    halves = gs.calculate_costs(split, users, gold.RATE_PKR)
    assert_same(halves.model_dump(), whole.model_dump())


# ------------------------------------------------- all four pricing states --
def usage_item(key, quantity, period="month"):
    return gs.UsageItem(
        service_name=key.split(".")[0],
        pricing_key=key,
        baseline_quantity=quantity,
        period=period,
        usage_unit="units",
        assumption="controlled test input",
    )


FOUR_STATES_USAGE = [
    usage_item("cloud_run_requests.requests", 4_000_000),  # above 2M free, priced
    usage_item("firestore.writes", 5_000, "day"),  # below 20,000/day free
    usage_item("firestore.reads", 100_000, "day"),  # above 50,000/day, no price
    usage_item("compute_engine_e2_micro.instance_hours", 730),  # text allowance
]


def test_unknown_allowance_when_free_allowance_is_text_not_a_number():
    item = gs.load_pricing()["services"]["compute_engine_e2_micro"]["usage_items"][
        "instance_hours"
    ]
    assert isinstance(item["free_allowance"], str)  # precondition from pricing.json
    summary = gs.calculate_costs(
        [usage_item("compute_engine_e2_micro.instance_hours", 730)],
        users=gs.BASELINE_USERS,
        rate_pkr=gold.RATE_PKR,
    )
    (line,) = summary.lines
    assert line.status == "unknown_allowance"
    assert line.net_cost_usd is None  # unknown, not zero
    assert line.gross_cost_usd is None
    assert line.free_allowance_monthly is None
    assert line.paid_quantity_monthly is None
    assert gs.net_display(line) == "unknown (free allowance cannot be applied)"
    assert summary.has_unknown and summary.unknown_line_count == 1
    assert summary.net_known_usd == 0.0  # excluded from the total, not added as 0
    assert any("no verified price" in note for note in summary.notes)


@pytest.mark.parametrize("users", gold.USER_COUNTS)
def test_unknown_allowance_stays_unknown_at_every_user_count(users):
    summary = gs.calculate_costs(
        [usage_item("compute_engine_e2_micro.instance_hours", 730)],
        users=users,
        rate_pkr=gold.RATE_PKR,
    )
    assert summary.lines[0].status == "unknown_allowance"
    assert summary.lines[0].net_cost_usd is None


def test_all_four_pricing_states_are_covered_with_expected_values():
    summary = gs.calculate_costs(
        FOUR_STATES_USAGE, users=gs.BASELINE_USERS, rate_pkr=gold.RATE_PKR
    )
    by_key = {x.pricing_key: x for x in summary.lines}
    assert {k: x.status for k, x in by_key.items()} == {
        "cloud_run_requests.requests": "paid",
        "firestore.writes": "within_free_allowance",
        "firestore.reads": "unknown_price",
        "compute_engine_e2_micro.instance_hours": "unknown_allowance",
    }
    paid = by_key["cloud_run_requests.requests"]
    assert paid.paid_quantity_monthly == pytest.approx(2_000_000)  # allowance once
    assert paid.net_cost_usd == pytest.approx(0.80)  # 2 x $0.40 per million
    assert by_key["firestore.writes"].net_cost_usd == 0.0
    assert by_key["firestore.reads"].net_cost_usd is None
    assert by_key["compute_engine_e2_micro.instance_hours"].net_cost_usd is None
    assert summary.net_known_usd == pytest.approx(0.80)
    assert summary.net_known_pkr == pytest.approx(0.80 * 278.0)
    assert summary.unknown_line_count == 2 and summary.has_unknown