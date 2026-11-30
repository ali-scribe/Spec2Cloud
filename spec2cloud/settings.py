"""Spec2Cloud settings: model IDs, input limits and environment reading.

Moved from gemini_service.py in Phase 1. These functions take their inputs
explicitly. ENV_PATH and the load_env_file, get_models and get_api_key
entry points stay in gemini_service.py, because tests monkeypatch them there.
"""

import os
from pathlib import Path

DEFAULT_MODEL = "gemini-4-hydrogen"  # listed on the official models page, 2026-11-29
DEFAULT_FALLBACK_MODEL = "gemini-3.5-flash-lite"  # same page, marked Stable
MIN_DESCRIPTION_CHARS = 15
MAX_DESCRIPTION_CHARS = 4000
REQUEST_TIMEOUT_MS = 90_000


def read_env_file(path: Path) -> None:
    """Load KEY=VALUE lines from path without overriding real environment variables."""
    if not path.is_file():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


def models_from_environ() -> tuple[str, str]:
    """Primary and fallback model IDs from the environment, with defaults."""
    primary = os.environ.get("GEMINI_MODEL", "").strip() or DEFAULT_MODEL
    fallback = (
        os.environ.get("GEMINI_FALLBACK_MODEL", "").strip() or DEFAULT_FALLBACK_MODEL
    )
    return primary, fallback


def api_key_from_environ(explicit: str | None = None) -> str | None:
    """Explicit key, else GEMINI_API_KEY from the environment. Never logged."""
    if explicit and explicit.strip():
        return explicit.strip()
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    return None if key in ("", "your-api-key-here") else key
