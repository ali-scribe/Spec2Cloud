"""GET /api/health."""

from api_support import client, clock, core, write_env  # noqa: F401 - pytest fixtures

import gemini_service as gs


def test_health_shape_without_a_key(client, core):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "gemini_configured": False,
        "pricing_last_verified": gs.load_pricing().get("last_verified"),
    }
    assert response.json()["pricing_last_verified"] == "2026-11-29"
    assert core.rate_fetches == 0 and core.clients == []


def test_health_reports_a_configured_key_without_revealing_it(client, core, monkeypatch, tmp_path):
    write_env(monkeypatch, tmp_path, "GEMINI_API_KEY=dummy-health-key-7731\nGEMINI_MODEL=model-x\n")
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["gemini_configured"] is True
    for secret in ("dummy-health-key-7731", "dummy", "7731", "model-x"):
        assert secret not in response.text
        assert all(secret not in v for v in response.headers.values())
    assert core.rate_fetches == 0 and core.clients == []


def test_placeholder_key_is_not_configured(client, monkeypatch, tmp_path):
    write_env(monkeypatch, tmp_path, "GEMINI_API_KEY=your-api-key-here\n")
    assert client.get("/api/health").json()["gemini_configured"] is False


def test_health_is_never_rate_limited(client):
    for _ in range(80):
        assert client.get("/api/health").status_code == 200
