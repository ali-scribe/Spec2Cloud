"""POST /api/costs: server-side repricing of client-submitted usage."""

import json

import pytest

import gemini_service as gs
import golden_support as gold
from test_golden_regression import assert_same
from test_reference_equivalence import pricing_keys, rand, random_usage

from api_support import client, clock, core, golden_summary, preset_usage  # noqa: F401 - fixtures

USAGE = {
    "service_name": "Cloud Run",
    "pricing_key": "cloud_run_requests.requests",
    "baseline_quantity": 4_000_000,
    "period": "month",
    "usage_unit": "requests",
    "assumption": "busy month",
}


def post(client, body):
    return client.post("/api/costs", json=body)


# ---------------------------------------------------------- happy path -----
def test_costs_shape_and_server_side_totals(client, core):
    response = post(client, {"usage": [USAGE], "users": 5_000})
    assert response.status_code == 200
    data = response.json()
    assert set(data) == {"summary", "rate", "coverage"}
    assert data["rate"] == gs.fallback_rate().model_dump()
    expected = gs.calculate_costs([gs.UsageItem(**USAGE)], users=5_000, rate_pkr=278.0)
    assert data["summary"] == expected.model_dump(mode="json")
    assert data["summary"]["net_known_usd"] == pytest.approx(0.80)  # 2M paid x $0.40 per million
    assert data["coverage"] == {"priced_services": 1, "total_services": 1, "unknown_services": []}
    assert core.clients == []


@pytest.mark.parametrize(("preset", "users"), [(p, u) for p in gold.PRESETS for u in gold.USER_COUNTS])
def test_preset_usage_matches_the_golden_fixtures(client, preset, users):
    response = post(client, {"usage": preset_usage(preset), "users": users})
    assert response.status_code == 200
    assert_same(response.json()["summary"], golden_summary(preset, users))


@pytest.mark.parametrize("seed", range(100))
def test_random_usage_matches_the_core(client, seed):
    usage = random_usage(rand(seed, "api-costs"), pricing_keys(gs.load_pricing()), allow_empty=False)
    users = rand(seed, "api-users").randint(gs.MIN_USERS, gs.MAX_USERS)
    response = post(client, {"usage": usage, "users": users})
    assert response.status_code == 200, response.text
    expected = gs.calculate_costs([gs.UsageItem(**u) for u in usage], users=users, rate_pkr=278.0)
    assert response.json()["summary"] == json.loads(expected.model_dump_json())
    pricing = gs.load_pricing()["services"]
    for line in response.json()["summary"]["lines"]:
        svc, _, item = line["pricing_key"].partition(".")
        if pricing[svc]["usage_items"][item].get("price_usd") is None:
            assert line["gross_cost_usd"] is None and line["status"] != "paid"


def test_unknown_pricing_keys_are_dropped_and_listed(client):
    usage = [USAGE, {**USAGE, "pricing_key": "made_up.thing"}]
    data = post(client, {"usage": usage, "users": 5_000}).json()
    assert data["summary"]["dropped_keys"] == ["made_up.thing"]
    assert any("made_up.thing" in note for note in data["summary"]["notes"])
    assert [line["pricing_key"] for line in data["summary"]["lines"]] == ["cloud_run_requests.requests"]


def test_unknown_price_is_null_never_zero(client):
    usage = [{**USAGE, "pricing_key": "firestore.reads", "baseline_quantity": 100_000, "period": "day"}]
    line = post(client, {"usage": usage, "users": 5_000}).json()["summary"]["lines"][0]
    assert line["status"] == "unknown_price"
    assert line["net_cost_usd"] is None and line["gross_cost_usd"] is None


def test_rate_is_fetched_once_and_reused(client, core):
    for users in (100, 5_000, 20_000):
        assert post(client, {"usage": [USAGE], "users": users}).status_code == 200
    assert core.rate_fetches == 1


# ---------------------------------------------------------- validation -----
BAD_BODIES = {
    "no_usage": {"users": 5_000},
    "no_users": {"usage": [USAGE]},
    "empty_usage": {"usage": [], "users": 5_000},
    "sixteen_items": {"usage": [USAGE] * 16, "users": 5_000},
    "users_low": {"usage": [USAGE], "users": 99},
    "users_high": {"usage": [USAGE], "users": 100_001},
    "users_bool": {"usage": [USAGE], "users": True},
    "users_string": {"usage": [USAGE], "users": "5000"},
    "users_float": {"usage": [USAGE], "users": 5000.0},
    "negative_quantity": {"usage": [{**USAGE, "baseline_quantity": -1}], "users": 5_000},
    "huge_quantity": {"usage": [{**USAGE, "baseline_quantity": 1e13}], "users": 5_000},
    "bad_period": {"usage": [{**USAGE, "period": "week"}], "users": 5_000},
    "missing_field": {"usage": [{k: v for k, v in USAGE.items() if k != "period"}], "users": 5_000},
    "item_net_cost": {"usage": [{**USAGE, "net_cost_usd": 0}], "users": 5_000},
    "item_price": {"usage": [{**USAGE, "price_usd": 0}], "users": 5_000},
    "client_lines": {"usage": [USAGE], "users": 5_000, "lines": []},
    "client_rate": {"usage": [USAGE], "users": 5_000, "rate_pkr": 1.0},
    "client_total": {"usage": [USAGE], "users": 5_000, "gross_known_usd": 0},
    "client_net_total": {"usage": [USAGE], "users": 5_000, "net_known_pkr": 0},
    "usage_not_list": {"usage": USAGE, "users": 5_000},
}


@pytest.mark.parametrize("case", list(BAD_BODIES))
def test_invalid_bodies_are_422_and_nothing_is_priced(client, monkeypatch, case):
    calls = []
    monkeypatch.setattr(gs, "calculate_costs", lambda *a, **k: calls.append(1))
    response = post(client, BAD_BODIES[case])
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["kind"] == "validation_error" and error["message"] == "The request is not valid."
    assert error["details"] and all(set(d) == {"loc", "msg"} for d in error["details"])
    assert calls == []


def test_nan_quantity_is_rejected(client):
    body = '{"usage": [{"service_name": "x", "pricing_key": "cloud_run_requests.requests", ' \
           '"baseline_quantity": NaN, "period": "month", "usage_unit": "x", "assumption": "x"}], "users": 5000}'
    response = client.post("/api/costs", content=body, headers={"content-type": "application/json"})
    assert response.status_code == 422


def test_invalid_json_is_422(client):
    response = client.post("/api/costs", content=b"{not json", headers={"content-type": "application/json"})
    assert response.status_code == 422
    assert response.json()["error"]["kind"] == "validation_error"
