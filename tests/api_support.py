"""Shared fixtures and helpers for the FastAPI backend tests (Phase 2).

Every test gets a fresh app (own rate limiter and rate cache), an isolated
.env (a missing temp file), cleared GEMINI_* variables, a fake exchange rate
and a Gemini client factory that fails the test if it is ever used. No test
makes a network call or uses a real API key.
"""

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import compat_support as cs
import gemini_service as gs
import golden_support as gold
from backend.config import Settings
from backend.main import create_app

ROOT = Path(__file__).resolve().parents[1]
DESC = cs.DESC
GOOD = gs.get_preset("Campus Carpool FYP").model_dump()


class FakeClock:
    def __init__(self, start: float = 1_000.0):
        self.now = start

    def __call__(self) -> float:
        return self.now

    def advance(self, seconds: float) -> None:
        self.now += seconds


class CoreSpy:
    """Counts exchange-rate fetches and Gemini client creations."""

    def __init__(self):
        self.rate_fetches = 0
        self.clients: list[dict] = []


@pytest.fixture
def core(monkeypatch, tmp_path):
    """Isolate the core: no .env, no network, no real Gemini client."""
    spy = CoreSpy()
    monkeypatch.setattr(gs, "ENV_PATH", tmp_path / "missing.env")

    def fake_rate(*args, **kwargs):
        spy.rate_fetches += 1
        return gs.fallback_rate()

    def no_client(**kwargs):
        spy.clients.append(kwargs)
        raise AssertionError("a Gemini client must not be created in this test")

    monkeypatch.setattr(gs, "get_usd_pkr_rate", fake_rate)
    monkeypatch.setattr(gs.genai, "Client", no_client)
    guard = cs.env_guard()
    next(guard)
    try:
        yield spy
    finally:
        guard.close()


@pytest.fixture
def clock():
    return FakeClock()


def make_client(settings: Settings | None = None, clock=None) -> TestClient:
    app = create_app(settings or Settings(), clock=clock or FakeClock())
    return TestClient(app, raise_server_exceptions=False)


@pytest.fixture
def client(core, clock):
    with make_client(clock=clock) as test_client:
        yield test_client


def write_env(monkeypatch, tmp_path, text: str) -> Path:
    """Point gemini_service.ENV_PATH at a temp .env with dummy values."""
    path = tmp_path / "server.env"
    path.write_text(text, encoding="utf-8")
    monkeypatch.setattr(gs, "ENV_PATH", path)
    return path


def use_fake_gemini(monkeypatch, spy: CoreSpy, *outcomes):
    """Replace genai.Client so the core's real generate_audit uses a fake client."""
    fake = cs.FakeClient(*outcomes)

    def factory(**kwargs):
        spy.clients.append(kwargs)
        return fake

    monkeypatch.setattr(gs.genai, "Client", factory)
    return fake


def golden_summary(preset: str, users: int) -> dict:
    return json.loads(gold.json_path(preset, users).read_text(encoding="utf-8"))["summary"]


def preset_usage(name: str) -> list[dict]:
    return [u.model_dump() for u in gs.get_preset(name).usage]
