"""Shared helpers for the Phase 1 compatibility tests.

Fake Gemini clients, API error builders and environment isolation. Nothing here
reads the real .env, uses a real API key or touches the network.
"""

import os

from google.genai import errors as genai_errors

import reference_support as rs

DESC = "A ride sharing web app for university students in Lahore with trips and seats."
SECRET = "SECRET-KEY-VALUE-123"  # dummy value; must never appear in user messages
REAL_ENV = rs.ROOT / ".env"  # compared as a path only, never opened

# Every environment variable a test may set, directly or through a temp .env.
ENV_KEYS = (
    "GEMINI_API_KEY",
    "GEMINI_MODEL",
    "GEMINI_FALLBACK_MODEL",
    "S2C_TEST_SENTINEL",
    "S2C_TEST_OTHER",
)


def clear_env() -> None:
    for key in ENV_KEYS:
        os.environ.pop(key, None)


def env_guard():
    """Generator body for a fixture: clear ENV_KEYS, then restore them exactly.

    load_env_file() writes with os.environ.setdefault, which monkeypatch cannot
    undo, so the values are saved and restored here.
    """
    saved = {key: os.environ.get(key) for key in ENV_KEYS}
    clear_env()
    try:
        yield
    finally:
        for key, value in saved.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value


def api_error(code: int, status: str, message: str | None = None):
    cls = genai_errors.ClientError if code < 500 else genai_errors.ServerError
    text = message if message is not None else f"{status} {SECRET}"
    return cls(code, {"error": {"code": code, "message": text, "status": status}})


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
        if isinstance(outcome, BaseException):
            raise outcome
        return FakeResponse(outcome)


class FakeClient:
    def __init__(self, *outcomes):
        self.models = FakeModels(outcomes)

    @property
    def called_models(self) -> list[str]:
        return [c["model"] for c in self.models.calls]


def outcome(result=None, error=None) -> dict:
    """Comparable summary of one generate_audit call (success or AuditError)."""
    if error is not None:
        return {
            "error": type(error).__name__,
            "kind": getattr(error, "kind", None),
            "message": getattr(error, "message", str(error)),
            "model": getattr(error, "model", None),
        }
    return {
        "model_used": result.model_used,
        "used_fallback": result.used_fallback,
        "notices": list(result.notices),
        "audit": result.audit.model_dump(),
    }


def call_generate(module, description, outcomes, **kwargs) -> tuple[dict, list[str]]:
    """Run module.generate_audit with a fresh fake client; never raises."""
    client = FakeClient(*outcomes)
    try:
        result = module.generate_audit(description, client=client, **kwargs)
    except module.AuditError as err:
        return outcome(error=err), client.called_models
    return outcome(result), client.called_models
