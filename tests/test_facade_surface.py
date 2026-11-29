"""Façade contract: gemini_service keeps its complete pre-refactor interface.

Compared against the frozen reference (tests/reference/gemini_service_v0.py)
and the frozen name list. Passes on the monolith and must keep passing after
the code moves into spec2cloud/.
"""

import inspect
import os
import re

import google.genai
import pytest
from pydantic import BaseModel

import frozen_public_names as frozen
import gemini_service
import reference_support as rs

MODULE_PREFIXES = re.compile(r"\b(?:gemini_service_v0|gemini_service|spec2cloud\.\w+)\.")
SIMPLE_TYPES = (str, int, float, bool, tuple, list, dict, set, frozenset, re.Pattern)
MODEL_NAMES = (
    "Component",
    "UsageItem",
    "FreeTierStep",
    "Risk",
    "CloudAuditResponse",
    "LineCost",
    "CostSummary",
    "RateInfo",
    "GenerationResult",
)
HEAVY_KEYWORDS = ("maxLength", "minLength", "maxItems", "minItems", "minimum", "maximum")


@pytest.fixture
def ref(monkeypatch, tmp_path):
    return rs.isolated_reference(monkeypatch, tmp_path)


def plain(value):
    """Module-independent form of a value, for comparing live and reference data."""
    if isinstance(value, BaseModel):
        return {"__model__": type(value).__name__, **plain(value.model_dump())}
    if isinstance(value, re.Pattern):
        return ("re", value.pattern, value.flags)
    if isinstance(value, dict):
        return {k: plain(v) for k, v in value.items()}
    if isinstance(value, list | tuple):
        return type(value)(plain(v) for v in value)
    if isinstance(value, set | frozenset):
        return type(value)(value)
    return value


def signature_text(obj) -> str:
    return MODULE_PREFIXES.sub("", str(inspect.signature(obj)))


# ------------------------------------------------------------- names --------
@pytest.mark.parametrize("name", frozen.ALL_NAMES)
def test_every_frozen_name_is_on_the_facade(name):
    assert hasattr(gemini_service, name), name


@pytest.mark.parametrize("name", frozen.ALL_NAMES)
def test_from_import_returns_the_same_object(name):
    namespace = {}
    exec(f"from gemini_service import {name}", namespace)  # noqa: S102 - fixed names
    assert namespace[name] is getattr(gemini_service, name)


# -------------------------------------------------------- signatures --------
@pytest.mark.parametrize("name", frozen.PUBLIC_FUNCTIONS)
def test_public_function_signatures_are_unchanged(ref, name):
    live = getattr(gemini_service, name)
    assert callable(live)
    assert signature_text(live) == signature_text(getattr(ref, name))


def test_audit_error_constructor_and_attributes_are_unchanged(ref):
    assert signature_text(gemini_service.AuditError) == signature_text(ref.AuditError)
    assert issubclass(gemini_service.AuditError, Exception)
    err = gemini_service.AuditError("quota", "msg", "m")
    old = ref.AuditError("quota", "msg", "m")
    assert (err.kind, err.message, err.model, str(err)) == (
        old.kind,
        old.message,
        old.model,
        str(old),
    )


# --------------------------------------------------------- constants --------
def constant_names(module) -> list[str]:
    return [
        n
        for n in frozen.ALL_NAMES
        if n not in frozen.PATCH_SENSITIVE
        and isinstance(getattr(module, n), SIMPLE_TYPES)
    ]


def test_constant_coverage_includes_the_important_values(ref):
    names = set(constant_names(ref))
    expected = {
        "PRESET_NAMES",
        "PRESET_DESCRIPTIONS",
        "PRESETS",
        "_PRESET_DATA",
        "FALLBACK_DIAGRAM",
        "SCALING_NOTE",
        "PERIOD_NOTE",
        "FREE_TIER_NOTE",
        "SYSTEM_PROMPT",
        "QUOTA_HONESTY",
        "OFFLINE_HINT",
        "DEFAULT_MODEL",
        "DEFAULT_FALLBACK_MODEL",
        "FALLBACK_PKR_RATE",
        "BASELINE_USERS",
        "_HEADER_RE",
        "_RESERVED_IDS",
        "FALLBACK_KINDS",
        "SEVERITY_ORDER",
    }
    assert expected <= names, expected - names
    assert set(constant_names(gemini_service)) == names


@pytest.mark.parametrize("name", constant_names(rs.load_reference()))
def test_constant_values_are_unchanged(ref, name):
    assert plain(getattr(gemini_service, name)) == plain(getattr(ref, name))


# ------------------------------------------------------------ models --------
@pytest.mark.parametrize("name", MODEL_NAMES)
def test_model_json_schema_is_unchanged(ref, name):
    live = getattr(gemini_service, name)
    assert issubclass(live, BaseModel)
    assert live.model_json_schema() == getattr(ref, name).model_json_schema()


def test_schema_sent_to_gemini_still_has_no_heavy_bounds():
    text = str(gemini_service.CloudAuditResponse.model_json_schema())
    for keyword in HEAVY_KEYWORDS:
        assert keyword not in text


def test_presets_are_unchanged(ref):
    assert gemini_service.PRESET_NAMES == ref.PRESET_NAMES
    assert set(gemini_service.PRESETS) == set(ref.PRESETS)
    for name, audit in ref.PRESETS.items():
        assert gemini_service.PRESETS[name].model_dump() == audit.model_dump()
        assert gemini_service.get_preset(name).model_dump() == audit.model_dump()


# ---------------------------------------------------- imported names --------
def test_imported_module_names_are_the_real_modules():
    assert gemini_service.genai is google.genai
    assert gemini_service.types is google.genai.types
    assert gemini_service.genai_errors is google.genai.errors
    assert gemini_service.os is os
    assert gemini_service.re is re


@pytest.mark.parametrize("name", frozen.IMPORTED_NAMES)
def test_imported_names_are_the_same_objects_as_in_the_reference(ref, name):
    assert getattr(gemini_service, name) is getattr(ref, name)


def test_load_pricing_keeps_its_cache_api():
    assert callable(gemini_service.load_pricing.cache_clear)
    assert callable(gemini_service.load_pricing.cache_info)


# ------------------------------------------------------------- paths --------
def test_pricing_path_is_the_repo_root_file():
    assert gemini_service.PRICING_PATH.resolve() == (rs.ROOT / "pricing.json").resolve()
    assert gemini_service.load_pricing() == gemini_service.json.loads(
        (rs.ROOT / "pricing.json").read_text(encoding="utf-8")
    )


def test_default_env_path_is_the_repo_root_dotenv_path_value():
    # Path comparison only: the file is never opened or checked for existence.
    assert gemini_service.ENV_PATH == rs.ROOT / ".env"
