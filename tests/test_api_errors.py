"""backend.errors: status mapping, error bodies and exception handlers."""

import logging

import pytest
from fastapi.testclient import TestClient

import gemini_service as gs
from backend import errors
from backend.config import Settings
from backend.main import create_app

from api_support import FakeClock, core  # noqa: F401 - pytest fixture

SENTINEL = "SENTINEL-err-51f0"

AUDIT_KINDS = {
    "input": 422,
    "missing_key": 503,
    "invalid_key": 502,
    "quota": 429,
    "model_unavailable": 503,
    "network": 502,
    "bad_output": 502,
    "api_error": 502,
    "unknown": 500,
    "something_new": 500,
}


def test_status_table_matches_the_design():
    for kind, status in AUDIT_KINDS.items():
        assert errors.status_for(kind) == status, kind


@pytest.fixture
def app_client(core):
    app = create_app(Settings(), clock=FakeClock())

    def raise_audit(kind: str):
        raise gs.AuditError(kind, f"Core message for {kind}.", "some-model")

    def raise_api():
        raise errors.ApiError(429, "rate_limited", "Slow down.", {"Retry-After": "7"})

    def boom():
        raise RuntimeError(f"secret detail {SENTINEL}")

    app.add_api_route("/api/test/audit/{kind}", raise_audit, methods=["GET"])
    app.add_api_route("/api/test/api-error", raise_api, methods=["GET"])
    app.add_api_route("/api/test/boom", boom, methods=["GET"])
    with TestClient(app, raise_server_exceptions=False) as client:
        yield client


@pytest.mark.parametrize(("kind", "status"), list(AUDIT_KINDS.items()))
def test_audit_errors_map_to_status_and_keep_the_core_message(app_client, kind, status):
    response = app_client.get(f"/api/test/audit/{kind}")
    assert response.status_code == status
    assert response.json() == {
        "error": {"kind": kind, "message": f"Core message for {kind}.", "details": []}
    }
    assert response.headers["content-type"].startswith("application/json")


def test_api_error_keeps_its_headers(app_client):
    response = app_client.get("/api/test/api-error")
    assert response.status_code == 429
    assert response.headers["retry-after"] == "7"
    assert response.json()["error"]["kind"] == "rate_limited"


def test_unexpected_exception_is_a_fixed_500_and_logs_type_and_path_only(app_client, caplog):
    with caplog.at_level(logging.DEBUG):
        response = app_client.get("/api/test/boom")
    assert response.status_code == 500
    assert response.json() == {
        "error": {"kind": "internal_error", "message": "Internal server error.", "details": []}
    }
    assert SENTINEL not in response.text
    assert SENTINEL not in caplog.text and "Traceback" not in caplog.text
    records = [r for r in caplog.records if r.name == "backend"]
    assert [r.getMessage() for r in records] == ["Unhandled RuntimeError on /api/test/boom"]


def test_not_found_and_method_not_allowed(app_client):
    missing = app_client.get("/api/does-not-exist")
    assert missing.status_code == 404
    assert missing.json()["error"] == {"kind": "not_found", "message": "Not found.", "details": []}
    wrong = app_client.post("/api/health")
    assert wrong.status_code == 405
    assert wrong.json()["error"]["kind"] == "method_not_allowed"
    assert "GET" in wrong.headers.get("allow", "")


def test_safe_details_drop_input_and_context():
    raw = [
        {"type": "x", "loc": ("body", "users", 0), "msg": "Input should be valid", "input": SENTINEL, "ctx": {"secret": SENTINEL}},
        {"type": "y", "loc": ("body",), "msg": "Value error, boom"},
    ]
    assert errors.safe_details(raw) == [
        {"loc": ["body", "users", 0], "msg": "Input should be valid"},
        {"loc": ["body"], "msg": "Value error, boom"},
    ]
