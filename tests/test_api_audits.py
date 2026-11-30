"""POST /api/audits: offline presets and Gemini descriptions."""

import pytest

import gemini_service as gs
import golden_support as gold
from backend.config import Settings
from test_golden_regression import assert_same

from compat_support import api_error

from api_support import (  # noqa: F401 - fixtures
    DESC,
    GOOD,
    client,
    clock,
    core,
    golden_summary,
    make_client,
    use_fake_gemini,
    write_env,
)


def audit(client, body):
    return client.post("/api/audits", json=body)


# ------------------------------------------------------------- presets -----
@pytest.mark.parametrize("name", gs.PRESET_NAMES)
def test_preset_audit_is_the_local_sample(client, core, name):
    response = audit(client, {"preset": name})
    assert response.status_code == 200
    data = response.json()
    assert (data["source"], data["sample_label"]) == ("sample", gs.SAMPLE_LABEL)
    assert (data["model_used"], data["used_fallback"], data["notices"]) == (None, False, [])
    preset = gs.get_preset(name)
    safe, valid, _ = gs.validate_mermaid(preset.mermaid_diagram)
    assert data["audit"] == {**preset.model_dump(mode="json"), "mermaid_diagram": safe}
    assert data["diagram"] == {"mermaid": safe, "valid": valid, "text": gs.diagram_as_text(safe)}
    assert data["diagram"]["valid"] is True
    assert data["highest_severity"] == gs.highest_severity(preset)
    assert data["costs"]["summary"]["users"] == gs.BASELINE_USERS
    assert data["costs"]["rate"] == gs.fallback_rate().model_dump()
    assert core.clients == []


@pytest.mark.parametrize(("preset", "users"), [(p, u) for p in gold.PRESETS for u in gold.USER_COUNTS])
def test_preset_costs_match_the_golden_fixtures(client, preset, users):
    response = audit(client, {"preset": preset, "users": users})
    assert response.status_code == 200
    assert_same(response.json()["costs"]["summary"], golden_summary(preset, users))


def test_lahore_coverage_reports_the_unknown_service(client):
    coverage = audit(client, {"preset": "Lahore Food Rescue"}).json()["costs"]["coverage"]
    assert coverage == {"priced_services": 3, "total_services": 4, "unknown_services": ["Cloud Firestore"]}


INVALID = {
    "neither": {},
    "both": {"preset": "E-Commerce MVP", "description": "A ride sharing app for students in Lahore."},
    "unknown_preset": {"preset": "Karachi Taxi"},
    "preset_wrong_case": {"preset": "e-commerce mvp"},
    "users_low": {"preset": "E-Commerce MVP", "users": 99},
    "users_high": {"preset": "E-Commerce MVP", "users": 100_001},
    "users_bool": {"preset": "E-Commerce MVP", "users": True},
    "users_string": {"preset": "E-Commerce MVP", "users": "5000"},
    "users_float": {"preset": "E-Commerce MVP", "users": 5000.0},
    "model_field": {"preset": "E-Commerce MVP", "model": "gemini-4-hydrogen"},
    "fallback_field": {"preset": "E-Commerce MVP", "fallback_model": "x"},
    "api_key_field": {"preset": "E-Commerce MVP", "api_key": "dummy"},
    "total_field": {"preset": "E-Commerce MVP", "net_known_pkr": 0},
    "preset_not_string": {"preset": 3},
}


@pytest.mark.parametrize("case", list(INVALID))
def test_invalid_audit_requests_are_422(client, core, monkeypatch, case):
    calls = []
    monkeypatch.setattr(gs, "get_preset", lambda *a, **k: calls.append(1))
    monkeypatch.setattr(gs, "generate_audit", lambda *a, **k: calls.append(1))
    response = audit(client, INVALID[case])
    assert response.status_code == 422
    assert response.json()["error"]["kind"] == "validation_error"
    assert calls == [] and core.clients == []


def test_unknown_preset_message_lists_the_allowed_names(client):
    details = audit(client, {"preset": "Karachi Taxi"}).json()["error"]["details"]
    message = " ".join(d["msg"] for d in details)
    assert all(name in message for name in gs.PRESET_NAMES)
    assert "Karachi Taxi" not in message  # the submitted value is not echoed


def test_preset_audits_do_not_use_the_gemini_budget(core, clock):
    with make_client(Settings(rate_limit_audits=1), clock) as limited:
        for _ in range(5):
            assert audit(limited, {"preset": "E-Commerce MVP"}).status_code == 200
    assert core.clients == []


# -------------------------------------------------------------- Gemini -----
SERVER_ENV = "GEMINI_API_KEY=dummy-server-key\nGEMINI_MODEL=server-primary\nGEMINI_FALLBACK_MODEL=server-fallback\n"


@pytest.fixture
def gemini_env(monkeypatch, tmp_path):
    write_env(monkeypatch, tmp_path, SERVER_ENV)


def test_gemini_success(client, core, monkeypatch, gemini_env):
    fake = use_fake_gemini(monkeypatch, core, GOOD)
    response = audit(client, {"description": DESC, "users": 20_000})
    assert response.status_code == 200
    data = response.json()
    assert (data["source"], data["sample_label"]) == ("gemini", None)
    assert (data["model_used"], data["used_fallback"]) == ("server-primary", False)
    assert fake.called_models == ["server-primary"]
    assert data["costs"]["summary"]["users"] == 20_000
    assert core.clients[0]["api_key"] == "dummy-server-key"
    assert core.clients[0]["http_options"].timeout == gs.REQUEST_TIMEOUT_MS


def test_gemini_result_equals_the_core_result(client, core, monkeypatch, gemini_env):
    use_fake_gemini(monkeypatch, core, GOOD)
    data = audit(client, {"description": DESC}).json()
    use_fake_gemini(monkeypatch, core, GOOD)
    expected = gs.generate_audit(DESC)
    assert data["audit"] == expected.audit.model_dump(mode="json")
    assert data["notices"] == expected.notices
    assert data["costs"]["summary"] == gs.calculate_costs(
        expected.audit.usage, users=gs.BASELINE_USERS, rate_pkr=278.0
    ).model_dump(mode="json")


def test_generate_audit_gets_the_description_only(client, monkeypatch):
    calls = []

    def spy(*args, **kwargs):
        calls.append((args, kwargs))
        return gs.GenerationResult(audit=gs.get_preset("E-Commerce MVP"), model_used="m", used_fallback=False, notices=[])

    monkeypatch.setattr(gs, "generate_audit", spy)
    assert audit(client, {"description": "  " + DESC + "  "}).status_code == 200
    assert calls == [(("  " + DESC + "  ",), {})]


def test_fallback_on_quota(client, core, monkeypatch, gemini_env):
    fake = use_fake_gemini(monkeypatch, core, api_error(429, "RESOURCE_EXHAUSTED"), GOOD)
    data = audit(client, {"description": DESC}).json()
    assert fake.called_models == ["server-primary", "server-fallback"]
    assert (data["model_used"], data["used_fallback"]) == ("server-fallback", True)
    assert any("used once instead" in n for n in data["notices"])


def test_both_models_rate_limited_is_429_quota(client, core, monkeypatch, gemini_env):
    use_fake_gemini(
        monkeypatch, core, api_error(429, "RESOURCE_EXHAUSTED"), api_error(429, "RESOURCE_EXHAUSTED")
    )
    response = audit(client, {"description": DESC})
    assert response.status_code == 429
    error = response.json()["error"]
    assert error["kind"] == "quota"
    assert "also rate-limited" in error["message"] and "per project" in error["message"]


@pytest.mark.parametrize(
    ("outcome", "status", "kind"),
    [
        (api_error(401, "UNAUTHENTICATED"), 502, "invalid_key"),
        (api_error(403, "PERMISSION_DENIED"), 502, "invalid_key"),
        (ConnectionError("down"), 502, "network"),
        (TimeoutError("slow"), 502, "network"),
        (None, 502, "bad_output"),
        (api_error(500, "INTERNAL"), 502, "api_error"),
        (RuntimeError("odd"), 500, "unknown"),
    ],
    ids=["401", "403", "connection", "timeout", "unparsed", "server_500", "unexpected"],
)
def test_core_errors_map_to_http(client, core, monkeypatch, gemini_env, outcome, status, kind):
    fake = use_fake_gemini(monkeypatch, core, outcome)
    response = audit(client, {"description": DESC})
    assert response.status_code == status
    assert response.json()["error"]["kind"] == kind
    assert len(fake.called_models) == 1  # no fallback for these errors


def test_model_unavailable_twice_is_503(client, core, monkeypatch, gemini_env):
    use_fake_gemini(monkeypatch, core, api_error(503, "UNAVAILABLE"), api_error(503, "UNAVAILABLE"))
    response = audit(client, {"description": DESC})
    assert response.status_code == 503
    assert response.json()["error"]["kind"] == "model_unavailable"


@pytest.mark.parametrize("description", ["x" * 14, "   short    ", "x" * (gs.MAX_DESCRIPTION_CHARS + 1)])
def test_description_length_is_422_input_without_a_client(client, core, gemini_env, description):
    response = audit(client, {"description": description})
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["kind"] == "input" and "characters" in error["message"]
    assert core.clients == []


def test_missing_key_is_503_and_no_client_is_created(client, core):
    response = audit(client, {"description": DESC})
    assert response.status_code == 503
    assert response.json()["error"] == {
        "kind": "missing_key",
        "message": "No Gemini API key found. Add GEMINI_API_KEY to .env.",
        "details": [],
    }
    assert core.clients == []


def test_server_default_models_are_used_without_model_env(client, core, monkeypatch, tmp_path):
    write_env(monkeypatch, tmp_path, "GEMINI_API_KEY=dummy-server-key\n")
    fake = use_fake_gemini(monkeypatch, core, GOOD)
    assert audit(client, {"description": DESC}).json()["model_used"] == gs.DEFAULT_MODEL
    assert fake.called_models == [gs.DEFAULT_MODEL]


def test_sixth_gemini_audit_is_rate_limited_without_a_call(core, clock, monkeypatch, gemini_env):
    outcomes = [GOOD] * 5
    fake = use_fake_gemini(monkeypatch, core, *outcomes)
    with make_client(Settings(), clock) as limited:
        for _ in range(5):
            assert audit(limited, {"description": DESC}).status_code == 200
        response = audit(limited, {"description": DESC})
        assert response.status_code == 429
        assert response.json()["error"]["kind"] == "rate_limited"
        assert 1 <= int(response.headers["retry-after"]) <= 60
        assert len(fake.called_models) == 5
        assert audit(limited, {"preset": "E-Commerce MVP"}).status_code == 200
        clock.advance(61)
        use_fake_gemini(monkeypatch, core, GOOD)
        assert audit(limited, {"description": DESC}).status_code == 200


def test_invalid_description_request_does_not_use_the_gemini_budget(core, clock, gemini_env):
    with make_client(Settings(rate_limit_audits=1), clock) as limited:
        for _ in range(3):
            assert audit(limited, {"description": DESC, "users": 1}).status_code == 422
        assert limited.app.state.limiter.check("gemini", "testclient", 1, 60) is None
