"""backend.schemas: request validation rules (model level)."""

import math

import pytest
from pydantic import ValidationError

import gemini_service as gs
from backend.schemas import AuditRequest, CostRequest, UsageIn

USAGE = {
    "service_name": "Cloud Run",
    "pricing_key": "cloud_run_requests.requests",
    "baseline_quantity": 1_500_000,
    "period": "month",
    "usage_unit": "requests",
    "assumption": "about 10 visits per user",
}


# ------------------------------------------------------- AuditRequest ------
def test_exactly_one_of_preset_or_description():
    assert AuditRequest(preset="E-Commerce MVP").users == gs.BASELINE_USERS
    assert AuditRequest(description="x").description == "x"
    for bad in ({}, {"preset": "E-Commerce MVP", "description": "x"}, {"users": 500}):
        with pytest.raises(ValidationError) as err:
            AuditRequest.model_validate(bad)
        assert "exactly one of 'preset' or 'description'" in str(err.value)


def test_unknown_preset_lists_the_allowed_names():
    with pytest.raises(ValidationError) as err:
        AuditRequest(preset="Karachi Taxi")
    message = str(err.value)
    assert all(name in message for name in gs.PRESET_NAMES)


@pytest.mark.parametrize("users", [100, 5_000, 100_000])
def test_users_bounds_accept(users):
    assert AuditRequest(preset="E-Commerce MVP", users=users).users == users
    assert CostRequest(usage=[USAGE], users=users).users == users


@pytest.mark.parametrize("users", [99, 100_001, 0, -1, True, False, "5000", 5000.0, None])
def test_users_must_be_a_strict_integer_in_range(users):
    with pytest.raises(ValidationError):
        AuditRequest.model_validate({"preset": "E-Commerce MVP", "users": users})
    with pytest.raises(ValidationError):
        CostRequest.model_validate({"usage": [USAGE], "users": users})


@pytest.mark.parametrize("field", ["model", "fallback_model", "api_key", "net_cost_usd", "rate_pkr"])
def test_audit_request_rejects_unknown_fields(field):
    with pytest.raises(ValidationError) as err:
        AuditRequest.model_validate({"preset": "E-Commerce MVP", field: "x"})
    assert "Extra inputs are not permitted" in str(err.value)


# --------------------------------------------------------- CostRequest -----
def test_cost_request_requires_users():
    with pytest.raises(ValidationError):
        CostRequest.model_validate({"usage": [USAGE]})


@pytest.mark.parametrize("count", [0, 16])
def test_usage_list_length(count):
    with pytest.raises(ValidationError):
        CostRequest.model_validate({"usage": [USAGE] * count, "users": 5000})


def test_usage_list_accepts_1_and_15_items():
    assert len(CostRequest(usage=[USAGE], users=5000).usage) == 1
    assert len(CostRequest(usage=[USAGE] * 15, users=5000).usage) == 15


@pytest.mark.parametrize(
    "field",
    ["net_cost_usd", "gross_cost_usd", "price_usd", "free_allowance", "status", "rate_pkr"],
)
def test_usage_items_reject_cost_fields(field):
    with pytest.raises(ValidationError):
        UsageIn.model_validate({**USAGE, field: 0})


@pytest.mark.parametrize("field", ["lines", "gross_known_usd", "net_known_usd", "rate_pkr", "summary"])
def test_cost_request_rejects_client_totals(field):
    with pytest.raises(ValidationError):
        CostRequest.model_validate({"usage": [USAGE], "users": 5000, field: 1})


@pytest.mark.parametrize("quantity", [math.nan, math.inf, -1, 1e13, 1e12 + 1e4])
def test_quantity_bounds(quantity):
    with pytest.raises(ValidationError):
        UsageIn.model_validate({**USAGE, "baseline_quantity": quantity})


@pytest.mark.parametrize("quantity", [0, 0.5, 1e12])
def test_quantity_bounds_accept(quantity):
    assert UsageIn.model_validate({**USAGE, "baseline_quantity": quantity}).baseline_quantity == quantity


def test_bad_period_is_rejected():
    with pytest.raises(ValidationError):
        UsageIn.model_validate({**USAGE, "period": "week"})


def test_usage_in_keeps_the_core_trimming_and_is_a_usage_item():
    data = {**USAGE, "service_name": "  " + "s" * 120 + "  ", "assumption": " a " * 200}
    ours, core = UsageIn.model_validate(data), gs.UsageItem.model_validate(data)
    assert ours.model_dump() == core.model_dump()
    assert isinstance(ours, gs.UsageItem)
