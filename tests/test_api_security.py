"""Secret and internals protection across every endpoint and error path, plus CORS.

One sentinel string is used as the server's dummy API key and inside every
fake upstream error and forced exception. It must never appear in a response
body, a response header or a log record.
"""

import logging

import pytest

import gemini_service as gs
from backend.config import Settings
from compat_support import api_error

from api_support import (  # noqa: F401 - fixtures
    DESC,
    GOOD,
    ROOT,
    clock,
    core,
    make_client,
    use_fake_gemini,
    write_env,
)

SENTINEL = "SENTINEL-sec-4b9e1d"
ENV_TEXT = f"GEMINI_API_KEY={SENTINEL}\nGEMINI_MODEL=server-primary\nGEMINI_FALLBACK_MODEL=server-fallback\n"
USAGE = {
    "service_name": "Cloud Run",
    "pricing_key": "cloud_run_requests.requests",
    "baseline_quantity": 1_000,
    "period": "month",
    "usage_unit": "requests",
    "assumption": "x",
}


@pytest.fixture
def secret_env(core, monkeypatch, tmp_path):
    write_env(monkeypatch, tmp_path, ENV_TEXT)
    return core


# Loggers of the test's own HTTP client. They record the URL the *test* sent
# (for example /api/<sentinel> in the 404 case), which is client-side and not
# something the API logged, so they are excluded from the log check.
CLIENT_LOGGERS = ("httpx", "httpx2", "httpcore", "httpcore2")


def server_log_text(caplog) -> str:
    return "\n".join(
        f"{r.name} {r.getMessage()} {r.exc_text or ''}"
        for r in caplog.records
        if not r.name.startswith(CLIENT_LOGGERS)
    )


def assert_clean(response, caplog):
    texts = [response.text, *response.headers.keys(), *response.headers.values(), server_log_text(caplog)]
    for text in texts:
        assert SENTINEL not in text
        assert "Traceback" not in text
        assert str(ROOT) not in text
        assert "GEMINI_API_KEY=" not in text
    if response.status_code >= 400:
        assert set(response.json()) == {"error"}
        assert set(response.json()["error"]) == {"kind", "message", "details"}


def gemini_error(outcomes):
    def run(client, monkeypatch, core):
        use_fake_gemini(monkeypatch, core, *outcomes)
        return client.post("/api/audits", json={"description": DESC})

    return run


SCENARIOS = {
    # successful paths
    "health": lambda c, m, s: c.get("/api/health"),
    "presets": lambda c, m, s: c.get("/api/presets"),
    "preset_audit": lambda c, m, s: c.post("/api/audits", json={"preset": "Lahore Food Rescue"}),
    "costs": lambda c, m, s: c.post("/api/costs", json={"usage": [USAGE], "users": 5_000}),
    "gemini_success": gemini_error([GOOD]),
    "gemini_fallback": gemini_error([api_error(429, "RESOURCE_EXHAUSTED", SENTINEL), GOOD]),
    # validation (submitted sentinel values must not be echoed)
    "422_preset": lambda c, m, s: c.post("/api/audits", json={"preset": SENTINEL}),
    "422_users": lambda c, m, s: c.post("/api/audits", json={"preset": "E-Commerce MVP", "users": SENTINEL}),
    "422_extra": lambda c, m, s: c.post("/api/audits", json={"preset": "E-Commerce MVP", "api_key": SENTINEL}),
    "422_usage": lambda c, m, s: c.post(
        "/api/costs", json={"usage": [{**USAGE, "period": SENTINEL}], "users": 5_000}
    ),
    "422_json": lambda c, m, s: c.post(
        "/api/costs", content=("{" + SENTINEL).encode(), headers={"content-type": "application/json"}
    ),
    "422_input": lambda c, m, s: c.post("/api/audits", json={"description": SENTINEL[:10]}),
    # size and routing
    "413": lambda c, m, s: c.post("/api/costs", content=(SENTINEL * 2_000).encode()),
    "404": lambda c, m, s: c.get(f"/api/{SENTINEL}"),
    "405": lambda c, m, s: c.delete("/api/presets"),
    # core errors with the sentinel in the upstream message
    "502_invalid_key": gemini_error([api_error(401, "UNAUTHENTICATED", f"bad key {SENTINEL}")]),
    "429_quota": gemini_error(
        [api_error(429, "RESOURCE_EXHAUSTED", SENTINEL), api_error(429, "RESOURCE_EXHAUSTED", SENTINEL)]
    ),
    "503_unavailable": gemini_error(
        [api_error(503, "UNAVAILABLE", SENTINEL), api_error(503, "UNAVAILABLE", SENTINEL)]
    ),
    "502_api_error": gemini_error([api_error(500, "INTERNAL", SENTINEL)]),
    "502_network": gemini_error([ConnectionError(SENTINEL)]),
    "500_unknown": gemini_error([RuntimeError(SENTINEL)]),
}


@pytest.mark.parametrize("case", list(SCENARIOS))
def test_no_secret_or_internals_leak(secret_env, clock, monkeypatch, caplog, case):
    with caplog.at_level(logging.DEBUG), make_client(Settings(), clock) as client:
        response = SCENARIOS[case](client, monkeypatch, secret_env)
    assert response.status_code < 600
    assert_clean(response, caplog)


def test_forced_internal_error_is_fixed_and_clean(secret_env, clock, monkeypatch, caplog):
    def boom(*args, **kwargs):
        raise RuntimeError(f"pricing exploded {SENTINEL}")

    monkeypatch.setattr(gs, "calculate_costs", boom)
    with caplog.at_level(logging.DEBUG), make_client(Settings(), clock) as client:
        response = client.post("/api/costs", json={"usage": [USAGE], "users": 5_000})
    assert response.status_code == 500
    assert response.json()["error"] == {"kind": "internal_error", "message": "Internal server error.", "details": []}
    assert_clean(response, caplog)
    assert "Unhandled RuntimeError on /api/costs" in server_log_text(caplog)


def test_server_log_check_sees_server_records(caplog):
    """Guard for the filter above: a server-side record with the sentinel is caught."""
    with caplog.at_level(logging.DEBUG):
        logging.getLogger("backend").error("leak %s", SENTINEL)
        logging.getLogger("uvicorn.error").error("leak %s", SENTINEL)
    assert server_log_text(caplog).count(SENTINEL) == 2


@pytest.mark.parametrize("kind", ["general", "gemini"])
def test_rate_limit_responses_are_clean(secret_env, clock, monkeypatch, caplog, kind):
    settings = Settings(rate_limit_requests=1) if kind == "general" else Settings(rate_limit_audits=1)
    use_fake_gemini(monkeypatch, secret_env, GOOD, GOOD)
    with caplog.at_level(logging.DEBUG), make_client(settings, clock) as client:
        client.post("/api/audits", json={"description": DESC})
        response = client.post("/api/audits", json={"description": DESC})
    assert response.status_code == 429 and response.json()["error"]["kind"] == "rate_limited"
    assert_clean(response, caplog)


def test_validation_details_never_echo_input(secret_env, clock):
    with make_client(Settings(), clock) as client:
        response = client.post(
            "/api/costs",
            json={"usage": [{**USAGE, "baseline_quantity": SENTINEL, "note": SENTINEL}], "users": SENTINEL},
        )
    assert response.status_code == 422
    for detail in response.json()["error"]["details"]:
        assert set(detail) == {"loc", "msg"}
        assert SENTINEL not in detail["msg"]


# -------------------------------------------------------------- CORS -------
ALLOWED = "http://localhost:5173"


def test_no_cors_headers_by_default(core, clock):
    with make_client(Settings(), clock) as client:
        response = client.get("/api/presets", headers={"origin": ALLOWED})
        preflight = client.options(
            "/api/costs", headers={"origin": ALLOWED, "access-control-request-method": "POST"}
        )
    assert "access-control-allow-origin" not in response.headers
    assert "access-control-allow-origin" not in preflight.headers


def test_cors_allows_only_the_configured_origin(core, clock):
    with make_client(Settings(cors_origins=(ALLOWED,)), clock) as client:
        allowed = client.get("/api/presets", headers={"origin": ALLOWED})
        other = client.get("/api/presets", headers={"origin": "https://evil.example"})
        preflight = client.options(
            "/api/costs",
            headers={
                "origin": ALLOWED,
                "access-control-request-method": "POST",
                "access-control-request-headers": "content-type",
            },
        )
        bad_method = client.options(
            "/api/costs", headers={"origin": ALLOWED, "access-control-request-method": "DELETE"}
        )
    assert allowed.headers["access-control-allow-origin"] == ALLOWED
    assert "access-control-allow-origin" not in other.headers
    assert preflight.status_code == 200
    assert preflight.headers["access-control-allow-origin"] == ALLOWED
    methods = {m.strip() for m in preflight.headers["access-control-allow-methods"].split(",")}
    assert methods == {"GET", "POST"}
    assert bad_method.status_code == 400
    for response in (allowed, other, preflight, bad_method):
        assert response.headers.get("access-control-allow-origin") != "*"
        assert "access-control-allow-credentials" not in response.headers


def test_cors_headers_are_on_error_responses_too(core, clock):
    with make_client(Settings(cors_origins=(ALLOWED,), rate_limit_requests=1), clock) as client:
        client.get("/api/presets", headers={"origin": ALLOWED})
        limited = client.get("/api/presets", headers={"origin": ALLOWED})
        too_big = client.post("/api/costs", content=b"x" * 20_000, headers={"origin": ALLOWED})
    assert limited.status_code == 429 and limited.headers["access-control-allow-origin"] == ALLOWED
    assert too_big.status_code == 413 and too_big.headers["access-control-allow-origin"] == ALLOWED
