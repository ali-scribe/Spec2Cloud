"""Spec2Cloud AI layer: façade over the spec2cloud package.

The logic lives in spec2cloud/ (schemas, mermaid, pricing, export, presets,
fx, settings, gemini). This module re-exports every name it had before the
Phase 1 split, so `import gemini_service` keeps working unchanged.

Gemini only recommends services and usage assumptions. Every price, free
allowance and total is calculated from pricing.json. An unknown price is
None and is never turned into zero.

ENV_PATH, load_env_file, get_models, get_api_key and generate_audit are
defined here rather than re-exported: tests monkeypatch them on this module,
and they look each other up in this module's globals at call time.
"""

# Standard-library and third-party names are kept for the pre-split interface
# (for example gemini_service.os and gemini_service.genai are used by tests).
import json  # noqa: F401
import math  # noqa: F401
import os  # noqa: F401
import re  # noqa: F401
from functools import lru_cache  # noqa: F401
from pathlib import Path
from typing import Annotated, Literal  # noqa: F401

from google import genai  # noqa: F401
from google.genai import errors as genai_errors  # noqa: F401
from google.genai import types  # noqa: F401
from pydantic import AfterValidator, BaseModel, Field, ValidationError  # noqa: F401

# Re-exported from the spec2cloud package so gemini_service keeps its full interface.
from spec2cloud.schemas import (  # noqa: F401
    BASELINE_USERS,
    SEVERITY_ORDER,
    CloudAuditResponse,
    Component,
    CostSummary,
    FreeTierStep,
    LineCost,
    Risk,
    Text60,
    Text80,
    Text100,
    Text300,
    UsageItem,
    _exactly_three,
    _items,
    _quantity,
    _text,
    highest_severity,
)
from spec2cloud.mermaid import (  # noqa: F401
    FALLBACK_DIAGRAM,
    MAX_MERMAID_EDGES,
    MAX_MERMAID_NODES,
    _ARROW_RE,
    _BAD_LABEL_CHARS,
    _HEADER_RE,
    _NODE_TOKEN_RE,
    _RESERVED_IDS,
    _SAFE_EDGE_RE,
    _SAFE_NODE_RE,
    _clean_label,
    diagram_as_text,
    strip_mermaid_fences,
    validate_mermaid,
)
from spec2cloud.pricing import (  # noqa: F401
    DAYS_PER_MONTH,
    FALLBACK_PKR_RATE,
    FREE_TIER_NOTE,
    MAX_USERS,
    MIN_USERS,
    PERIOD_NOTE,
    PRICING_PATH,
    SCALING_NOTE,
    _is_number,
    _to_native_period,
    allowed_pricing_keys,
    calculate_costs,
    load_pricing,
    pricing_source_line,
    service_coverage,
)
from spec2cloud.export import (  # noqa: F401
    fmt_usd,
    gross_display,
    net_display,
    to_markdown,
)
from spec2cloud.presets import (  # noqa: F401
    _PRESET_DATA,
    _STEP_CLOUD_RUN,
    _STEP_FIRESTORE,
    _STEP_SECRETS,
    _STEP_STORAGE,
    PRESET_ASSUMPTION,
    PRESET_DESCRIPTIONS,
    PRESET_NAMES,
    PRESETS,
    SAMPLE_LABEL,
    _risk,
    _u,
    get_preset,
)
from spec2cloud.fx import (  # noqa: F401
    RATE_URL,
    RateInfo,
    fallback_rate,
    get_usd_pkr_rate,
    parse_rate_payload,
)
from spec2cloud.settings import (  # noqa: F401
    DEFAULT_FALLBACK_MODEL,
    DEFAULT_MODEL,
    MAX_DESCRIPTION_CHARS,
    MIN_DESCRIPTION_CHARS,
    REQUEST_TIMEOUT_MS,
    api_key_from_environ,
    models_from_environ,
    read_env_file,
)
from spec2cloud.gemini import (  # noqa: F401
    FALLBACK_KINDS,
    OFFLINE_HINT,
    QUOTA_HONESTY,
    SYSTEM_PROMPT,
    AuditError,
    GenerationResult,
    _call_model,
    _classify,
    _finish,
    _message_for,
    build_prompt,
    run_audit,
)

# -------------------------------------------------------------- settings ----
# ENV_PATH, load_env_file, get_models and get_api_key are real definitions
# here, not re-exports: tests monkeypatch them on this module, and these
# functions look the names up in this module's globals at call time.
ENV_PATH = Path(__file__).with_name(".env")


def load_env_file(path: Path | None = None) -> None:
    """Load KEY=VALUE lines from .env without overriding real environment variables."""
    read_env_file(path or ENV_PATH)


def get_models() -> tuple[str, str]:
    """Primary and fallback model IDs. Both are configurable through the environment."""
    load_env_file()
    return models_from_environ()


def get_api_key(explicit: str | None = None) -> str | None:
    """Explicit key (for example from st.secrets), else GEMINI_API_KEY. Never logged."""
    if not (explicit and explicit.strip()):
        load_env_file()  # as before: an explicit key never triggers a .env read
    return api_key_from_environ(explicit)


# ---------------------------------------------------------------- gemini ----
def generate_audit(
    description: str,
    api_key: str | None = None,
    client=None,
    model: str | None = None,
    fallback_model: str | None = None,
) -> GenerationResult:
    """Ask Gemini for a CloudAuditResponse. Prices never come from Gemini.

    The fallback model is tried once, only after a rate-limit or
    model-unavailable error on the primary model.
    """
    return run_audit(
        description,
        api_key,
        client,
        model,
        fallback_model,
        get_models=get_models,  # looked up in this module at call time
        get_api_key=get_api_key,
    )
