"""GET /api/presets."""

import gemini_service as gs
from backend.config import Settings

from api_support import client, clock, core, make_client  # noqa: F401 - fixtures


def test_presets_list_names_descriptions_and_label(client, core):
    response = client.get("/api/presets")
    assert response.status_code == 200
    assert response.json() == {
        "presets": [
            {"name": name, "description": gs.PRESET_DESCRIPTIONS[name]} for name in gs.PRESET_NAMES
        ],
        "sample_label": gs.SAMPLE_LABEL,
    }
    assert [p["name"] for p in response.json()["presets"]] == [
        "Campus Carpool FYP",
        "Lahore Food Rescue",
        "E-Commerce MVP",
    ]
    assert response.json()["sample_label"] == "Illustrative sample, not Gemini output"
    assert core.rate_fetches == 0 and core.clients == []


def test_presets_are_rate_limited(core, clock):
    with make_client(Settings(rate_limit_requests=2), clock) as limited:
        assert limited.get("/api/presets").status_code == 200
        assert limited.get("/api/presets").status_code == 200
        assert limited.get("/api/presets").status_code == 429
