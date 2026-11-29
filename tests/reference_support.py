"""Load the frozen pre-refactor gemini_service as an independent module.

The copy in tests/reference/gemini_service_v0.py is loaded from its file under
the module name ``gemini_service_v0``, so it never shares objects with
``gemini_service`` or ``spec2cloud``. Its own paths would resolve inside
tests/reference/, so after loading:

- PRICING_PATH points at the repo-root pricing.json (the real price data), and
- ENV_PATH points at a path that does not exist, so it can never read .env.
"""

import importlib.util
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
REFERENCE_FILE = Path(__file__).resolve().parent / "reference" / "gemini_service_v0.py"
REFERENCE_NAME = "gemini_service_v0"
PRICING_FILE = ROOT / "pricing.json"
NO_ENV_FILE = REFERENCE_FILE.parent / "no-such-dir" / "missing.env"


def load_reference():
    """Return the frozen module, loading it once per test session."""
    module = sys.modules.get(REFERENCE_NAME)
    if module is None:
        spec = importlib.util.spec_from_file_location(REFERENCE_NAME, REFERENCE_FILE)
        module = importlib.util.module_from_spec(spec)
        sys.modules[REFERENCE_NAME] = module  # Pydantic resolves models by module name
        try:
            spec.loader.exec_module(module)
        except BaseException:
            del sys.modules[REFERENCE_NAME]
            raise
    module.PRICING_PATH = PRICING_FILE
    module.ENV_PATH = NO_ENV_FILE
    module.load_pricing.cache_clear()
    return module


def isolated_reference(monkeypatch: pytest.MonkeyPatch, tmp_path: Path):
    """The frozen reference, isolated from the real .env for one test.

    Test modules wrap this in their own ``ref`` fixture (there is no
    conftest.py, so a fixture defined here would not be discovered).
    """
    module = load_reference()
    monkeypatch.setattr(module, "ENV_PATH", tmp_path / "missing.env")
    monkeypatch.setattr(module, "PRICING_PATH", PRICING_FILE)
    module.load_pricing.cache_clear()
    return module


def to_reference(module, obj):
    """Rebuild a live Pydantic object as the same-named reference model."""
    return getattr(module, type(obj).__name__).model_validate(obj.model_dump())


def to_live(live_module, obj):
    """Rebuild a reference Pydantic object as the same-named live model."""
    return getattr(live_module, type(obj).__name__).model_validate(obj.model_dump())
