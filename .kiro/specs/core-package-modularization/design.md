# Design Document

## Overview

This is a pure structural refactor. The 1,500-line `gemini_service.py` is split into a flat
package, `spec2cloud/`, holding single-responsibility modules with no Streamlit dependency.
`gemini_service.py` becomes a thin façade: it re-exports everything from the package and keeps,
as real definitions in its own module globals, exactly the four names that tests monkeypatch
(`ENV_PATH`, `load_env_file`, and — because they read those two at call time — `get_models`,
`get_api_key`), plus `generate_audit` (because it must look up the patched `get_models`/
`get_api_key` from `gemini_service`'s own globals, not the package's). `app.py` and every
existing test keep calling `gemini_service`/`gs` exactly as before, unmodified.

No behavior changes. No bug fixes. No new dependencies. No FastAPI/React work.

## As built (Phase 1 implementation notes)

Phase 1 was implemented from this design. The approved text below is kept as written. Where
the implementation differs, the passage carries an **As built** note that points to this table.

| # | Design said | As built | Why |
|---|---|---|---|
| D1 | `_is_number` duplicated as a private copy in `fx.py`; `FALLBACK_PKR_RATE` in `fx.py` | Both are defined only in `spec2cloud/pricing.py`. `fx.py` imports them, which adds the edge `pricing --> fx`. | Review condition: one authoritative helper. `pricing.py` does not import `fx.py`, so the graph stays acyclic. `test_no_name_is_defined_in_two_package_modules` enforces it. |
| D2 | `PRICING_PATH = Path(__file__).resolve().parent.parent / "pricing.json"` | `PRICING_PATH = Path(__file__).parent.with_name("pricing.json")` | Same style as the original `Path(__file__).with_name("pricing.json")`, so the value equals the old path exactly (it is not resolved). |
| D3 | The façade `get_api_key` calls `load_env_file()` before `api_key_from_environ(explicit)` | `get_api_key` calls `load_env_file()` only when no explicit key is given | Keeps the original order: an explicit key never triggers a `.env` read. `test_load_env_file_patch_is_the_loader_used` checks the call counts. |
| D4 | Underscore-prefixed names are not re-exported | The façade re-exports all 105 top-level names of the original module, including underscore helpers and imported names such as `os`, `genai` and `types` | Review condition: complete interface. The frozen list is `tests/frozen_public_names.py`. |
| D5 | Not listed | The façade also exposes `run_audit`, `read_env_file`, `models_from_environ` and `api_key_from_environ` | The wrappers import them from the package. Additive only; no original name was removed. |
| D6 | Frozen reference at `tests/_frozen_reference.py` | `tests/reference/gemini_service_v0.py`, loaded as module `gemini_service_v0` by `tests/reference_support.py` | Not collected by pytest. `tests/test_reference_integrity.py` guards its hash, its git equality and its imports. |
| D7 | A frozen list of 47 public names | The 105-name frozen list from D4 | Follows from D4. |
| D8 | `presets.py` may import `schemas`, `mermaid` and `pricing` | `presets.py` imports only `schemas` | A subset of the planned graph. |

The five façade definitions are as designed: `ENV_PATH`, `load_env_file`, `get_models`,
`get_api_key` and `generate_audit`. `run_audit`'s injected parameters are named `get_models`
and `get_api_key`, so the moved body is byte-identical to the original `generate_audit` body.

**Monkeypatch limitation.** Only the five façade definitions propagate when patched on
`gemini_service`. Patching any re-exported name on the façade, public or private (for example
`gs._classify` or `gs.load_pricing`), changes only the façade attribute. Callers that go through
`gemini_service`, such as `app.py`, see the patch; calls made inside `spec2cloud/` do not. This is
the same mechanism that rules out Approach 1 below. No existing test or `app.py` relies on it:
the patched names are `ENV_PATH`, `load_env_file`, `generate_audit` and `get_usd_pkr_rate`
(the last two are called by `app.py` through `gs.`), plus `genai.Client` and `requests.get`,
which are patched on the shared module objects.

## Architecture

### Package layout

```
Spec2Cloud/
  gemini_service.py      <- façade: imports + 4 patch-sensitive wrappers + generate_audit
  spec2cloud/
    __init__.py           <- empty (no re-export here; façade does the re-exporting)
    schemas.py
    mermaid.py
    pricing.py
    export.py
    presets.py
    fx.py
    settings.py
    gemini.py
  app.py                  <- unchanged
  pricing.json             <- unchanged location
  .env                     <- unchanged location
  tests/                   <- unchanged
```

One level of nesting (`spec2cloud/<module>.py`), satisfying Requirement 1.4.

### Dependency graph (acyclic, package never imports `gemini_service`, `app`, or `streamlit`)

```mermaid
graph TD
  settings[settings.py]
  schemas[schemas.py]
  mermaid[mermaid.py]
  pricing[pricing.py]
  export[export.py]
  presets[presets.py]
  fx[fx.py]
  gemini[gemini.py]
  facade[gemini_service.py]

  schemas --> pricing
  schemas --> mermaid
  mermaid --> export
  pricing --> export
  schemas --> presets
  pricing --> presets
  mermaid --> presets
  schemas --> gemini
  mermaid --> gemini
  pricing --> gemini
  settings --> gemini
  pricing --> fx

  facade --> settings
  facade --> schemas
  facade --> mermaid
  facade --> pricing
  facade --> export
  facade --> presets
  facade --> fx
  facade --> gemini
```

`fx.py` has no intra-package dependency (it only needs `_is_number`, which it keeps as a tiny
private copy — see table below — to avoid a dependency edge from `fx` to `pricing` for one
four-line helper). Everything else follows the arrows above; there is no path back to `facade`,
so there is no cycle and the package stays importable without Streamlit or `gemini_service`.

> **As built (D1):** `fx.py` imports `_is_number` and `FALLBACK_PKR_RATE` from `pricing.py`
> (the `pricing --> fx` edge in the graph); there is no private copy. `pricing.py` does not import
> `fx.py`, so the graph is still acyclic. `tests/test_package_guards.py` checks the graph.

### Why this avoids circular imports

- The package is a strict DAG: `schemas` is the only module several others depend on, and it
  depends on nothing in the package.
- `gemini.py` needs environment lookups (`get_models`, `get_api_key`) but does **not** import
  `settings.py`'s env-reading functions directly into `run_audit`'s body as calls — instead
  `run_audit` takes `get_models` and `get_api_key` as **injected callables** (parameters). This
  means `gemini.py` has no edge to the façade and the façade decides, at call time, which
  `get_models`/`get_api_key` implementation (its own patch-sensitive wrapper) gets used. This is
  the key device that keeps monkeypatching working — detailed in "Compatibility risk" below.
- Only `gemini_service.py` imports from the package. The package never imports
  `gemini_service`, so there is no cycle between façade and package.

## Components and Interfaces

### Full name-to-module map

Every top-level name currently in `gemini_service.py`, and where it goes. "Façade" means the
name becomes a real definition kept in `gemini_service.py` itself (not re-exported); everything
else is re-exported via explicit `from spec2cloud.X import name` lines (no `import *`).

| Current name | New home | Notes |
|---|---|---|
| `PRICING_PATH` | `spec2cloud/pricing.py` | computed as `Path(__file__).resolve().parent.parent / "pricing.json"`. **As built (D2):** `Path(__file__).parent.with_name("pricing.json")` |
| `BASELINE_USERS` | `spec2cloud/schemas.py` | used by schema docstring/Field and by pricing/presets |
| `MIN_USERS`, `MAX_USERS` | `spec2cloud/pricing.py` | only used by pricing/app, not by schemas |
| `DAYS_PER_MONTH` | `spec2cloud/pricing.py` | |
| `FALLBACK_PKR_RATE` | `spec2cloud/fx.py` | `pricing.py` imports it from `fx.py` as `calculate_costs`'s default (one edge `fx -> pricing`? see below). **As built (D1):** defined in `spec2cloud/pricing.py`; `fx.py` imports it |
| `MAX_MERMAID_NODES`, `MAX_MERMAID_EDGES` | `spec2cloud/mermaid.py` | |
| `FALLBACK_DIAGRAM` | `spec2cloud/mermaid.py` | |
| `SCALING_NOTE`, `PERIOD_NOTE`, `FREE_TIER_NOTE` | `spec2cloud/pricing.py` | |
| `_text`, `_items`, `_quantity`, `_exactly_three` | `spec2cloud/schemas.py` | private validators, not re-exported. **As built (D4):** re-exported, like every other underscore name |
| `Text60/80/100/300` | `spec2cloud/schemas.py` | |
| `Component`, `UsageItem`, `FreeTierStep`, `Risk`, `CloudAuditResponse` | `spec2cloud/schemas.py` | |
| `LineCost`, `CostSummary` | `spec2cloud/schemas.py` | kept with the other Pydantic models, used by `pricing.py` |
| `_HEADER_RE`, `_NODE_TOKEN_RE`, `_ARROW_RE`, `_RESERVED_IDS`, `_BAD_LABEL_CHARS` | `spec2cloud/mermaid.py` | private |
| `strip_mermaid_fences` | `spec2cloud/mermaid.py` | |
| `_clean_label` | `spec2cloud/mermaid.py` | private |
| `validate_mermaid` | `spec2cloud/mermaid.py` | |
| `load_pricing` | `spec2cloud/pricing.py` | same `@lru_cache(maxsize=1)` function object; façade imports and re-exports this exact object so `gs.load_pricing.cache_clear()` keeps working |
| `allowed_pricing_keys` | `spec2cloud/pricing.py` | |
| `_is_number` | `spec2cloud/pricing.py` (canonical) + private copy in `spec2cloud/fx.py` | see note below. **As built (D1):** `spec2cloud/pricing.py` only; `fx.py` imports it |
| `_to_native_period` | `spec2cloud/pricing.py` | private |
| `calculate_costs` | `spec2cloud/pricing.py` | |
| `gross_display`, `net_display`, `fmt_usd` | `spec2cloud/export.py` | |
| `to_markdown` | `spec2cloud/export.py` | calls `validate_mermaid` (import from `mermaid.py`) |
| `SAMPLE_LABEL`, `PRESET_ASSUMPTION` | `spec2cloud/presets.py` | |
| `_u`, `_risk` | `spec2cloud/presets.py` | private |
| `_STEP_CLOUD_RUN`, `_STEP_FIRESTORE`, `_STEP_STORAGE`, `_STEP_SECRETS` | `spec2cloud/presets.py` | private |
| `_PRESET_DATA` | `spec2cloud/presets.py` | private |
| `PRESET_NAMES`, `PRESET_DESCRIPTIONS`, `PRESETS` | `spec2cloud/presets.py` | |
| `get_preset` | `spec2cloud/presets.py` | |
| `DEFAULT_MODEL`, `DEFAULT_FALLBACK_MODEL` | `spec2cloud/settings.py` | |
| `MIN_DESCRIPTION_CHARS`, `MAX_DESCRIPTION_CHARS` | `spec2cloud/settings.py` | |
| `REQUEST_TIMEOUT_MS` | `spec2cloud/settings.py` | |
| `ENV_PATH` | **façade** (`gemini_service.py`) | patch-sensitive; see below |
| `load_env_file` | **façade** (`gemini_service.py`), delegates to `spec2cloud/settings.py:read_env_file` | patch-sensitive |
| `get_models` | **façade** (`gemini_service.py`), delegates to `spec2cloud/settings.py:models_from_environ` | patch-sensitive (reads `load_env_file` from façade globals) |
| `get_api_key` | **façade** (`gemini_service.py`), delegates to `spec2cloud/settings.py:api_key_from_environ` | patch-sensitive (reads `load_env_file` from façade globals) |
| `AuditError` | `spec2cloud/gemini.py` | |
| `GenerationResult` | `spec2cloud/gemini.py` | |
| `FALLBACK_KINDS`, `QUOTA_HONESTY`, `OFFLINE_HINT` | `spec2cloud/gemini.py` | |
| `SYSTEM_PROMPT` | `spec2cloud/gemini.py` | |
| `build_prompt` | `spec2cloud/gemini.py` | imports `load_pricing` from `pricing.py` |
| `_classify`, `_message_for` | `spec2cloud/gemini.py` | private |
| `_call_model` | `spec2cloud/gemini.py` | private, uses `genai`/`types` imported in `gemini.py` |
| `_finish` | `spec2cloud/gemini.py` | private |
| `generate_audit` | **façade** (`gemini_service.py`), delegates to `spec2cloud/gemini.py:run_audit` | orchestrator; must inject `get_models`/`get_api_key` looked up from façade globals |
| `RATE_URL` | `spec2cloud/fx.py` | |
| `RateInfo` | `spec2cloud/fx.py` | |
| `parse_rate_payload` | `spec2cloud/fx.py` | |
| `fallback_rate` | `spec2cloud/fx.py` | |
| `get_usd_pkr_rate` | `spec2cloud/fx.py` | keeps local `import requests` inside the function, as today |
| `_SAFE_NODE_RE`, `_SAFE_EDGE_RE` | `spec2cloud/mermaid.py` | private, used by `diagram_as_text` |
| `diagram_as_text` | `spec2cloud/mermaid.py` | grouped with the other diagram helpers (decision for Req 1.3) |
| `SEVERITY_ORDER` | `spec2cloud/schemas.py` | grouped with `CloudAuditResponse`/`Risk` since it is a severity-ranking constant over `Risk.severity` |
| `highest_severity` | `spec2cloud/schemas.py` | grouped with `SEVERITY_ORDER` and the `CloudAuditResponse`/`Risk` models it reads (decision for Req 1.3) |
| `service_coverage` | `spec2cloud/pricing.py` | grouped with `calculate_costs`/`CostSummary`, which it reads (decision for Req 1.3) |
| `pricing_source_line` | `spec2cloud/pricing.py` | calls `load_pricing` directly |
| `genai`, `genai_errors` (`google.genai.errors`), `types` | `spec2cloud/gemini.py` | imported there as `from google import genai` / `from google.genai import errors as genai_errors, types`; façade does `from spec2cloud.gemini import genai` so `gemini_service.genai` **is** the same module object. **As built:** the façade keeps its own `from google import genai` (and `errors`, `types`) lines; these are the same module objects as in `gemini.py` |
| `os`, `json`, `math`, `re`, `Path`, `lru_cache`, `Annotated`, `Literal`, `Field`, `BaseModel`, `AfterValidator`, `ValidationError` | kept as façade imports too, since `os` is used directly by a test (`gs.os.environ`) | façade re-imports `os` itself; the rest are implementation details not required by any test/app code, but `os` must remain `import os` in `gemini_service.py` |

**Req 1.6 justification for `highest_severity`/`SEVERITY_ORDER` → `schemas.py` and
`service_coverage` → `pricing.py`:** the requirements list "display helpers" as their own
responsibility bucket, but each helper's only logic is reading one existing model/summary
(`Risk.severity` ordering, `CostSummary.lines` coverage). Giving them their own module would add
a ninth module whose only import is the model it decorates, for four total functions across two
tiny files. Co-locating them next to the data they inspect keeps the DAG shallower and avoids an
near-empty module; `diagram_as_text` stays with `mermaid.py` for the same reason (it formats
`validate_mermaid`'s output and nothing else).

**Note on `_is_number`:** `fx.py`'s `parse_rate_payload` needs a 4-line numeric-type check
identical to `pricing.py`'s `_is_number`. Importing `pricing.py` from `fx.py` only for this
helper would add an edge with no other purpose. The design keeps a private byte-identical copy
in `fx.py` (duplication of ~4 lines) rather than adding that edge or inventing a third
`constants.py`/`_util.py` module for one helper. This is called out as a compromise below.

> **As built (D1):** this compromise was rejected at review. `_is_number` and
> `FALLBACK_PKR_RATE` have one definition each, in `pricing.py`, and `fx.py` imports both.

### The façade: `gemini_service.py` after the refactor

```python
"""Spec2Cloud AI layer — façade. See spec2cloud/ for the implementation.

Kept here (not in spec2cloud/) because tests monkeypatch these names directly
on this module: ENV_PATH, load_env_file, get_models, get_api_key, generate_audit.
"""

import os
from pathlib import Path

from spec2cloud.gemini import (  # noqa: F401
    AuditError, GenerationResult, FALLBACK_KINDS, QUOTA_HONESTY, OFFLINE_HINT,
    SYSTEM_PROMPT, build_prompt, genai, run_audit,
)
from spec2cloud.schemas import (  # noqa: F401
    BASELINE_USERS, Component, UsageItem, FreeTierStep, Risk,
    CloudAuditResponse, LineCost, CostSummary, SEVERITY_ORDER, highest_severity,
)
from spec2cloud.mermaid import (  # noqa: F401
    MAX_MERMAID_NODES, MAX_MERMAID_EDGES, FALLBACK_DIAGRAM,
    strip_mermaid_fences, validate_mermaid, diagram_as_text,
)
from spec2cloud.pricing import (  # noqa: F401
    PRICING_PATH, MIN_USERS, MAX_USERS, DAYS_PER_MONTH,
    load_pricing, allowed_pricing_keys, calculate_costs,
    service_coverage, pricing_source_line,
)
from spec2cloud.export import fmt_usd, gross_display, net_display, to_markdown  # noqa: F401
from spec2cloud.presets import (  # noqa: F401
    SAMPLE_LABEL, PRESET_ASSUMPTION, PRESET_NAMES, PRESET_DESCRIPTIONS,
    PRESETS, get_preset,
)
from spec2cloud.fx import (  # noqa: F401
    RATE_URL, RateInfo, FALLBACK_PKR_RATE, parse_rate_payload,
    fallback_rate, get_usd_pkr_rate,
)
from spec2cloud.settings import (  # noqa: F401
    DEFAULT_MODEL, DEFAULT_FALLBACK_MODEL, MIN_DESCRIPTION_CHARS,
    MAX_DESCRIPTION_CHARS, REQUEST_TIMEOUT_MS,
    read_env_file, models_from_environ, api_key_from_environ,
)

# ---- patch-sensitive wrappers: real definitions stay in THIS module -------
ENV_PATH = Path(__file__).with_name(".env")


def load_env_file(path: Path | None = None) -> None:
    read_env_file(path or ENV_PATH)


def get_models() -> tuple[str, str]:
    load_env_file()
    return models_from_environ()


def get_api_key(explicit: str | None = None) -> str | None:
    load_env_file()
    return api_key_from_environ(explicit)


def generate_audit(
    description: str,
    api_key: str | None = None,
    client=None,
    model: str | None = None,
    fallback_model: str | None = None,
) -> GenerationResult:
    return run_audit(
        description,
        api_key=api_key,
        client=client,
        model=model,
        fallback_model=fallback_model,
        get_models=get_models,      # looked up HERE, from this module's globals
        get_api_key=get_api_key,    # looked up HERE, from this module's globals
    )
```

> **As built:** the implemented façade differs from this sketch in four ways.
> - `get_api_key` calls `load_env_file()` only when no explicit key is given (D3):
>   `if not (explicit and explicit.strip()): load_env_file()`, then
>   `return api_key_from_environ(explicit)`.
> - `FALLBACK_PKR_RATE` is imported from `spec2cloud.pricing`, not `spec2cloud.fx` (D1).
> - Every original name is re-exported, including underscore names and the stdlib and
>   third-party imports (D4). The kept imports carry `# noqa: F401`.
> - The wrappers keep the original docstrings and signatures, which the façade-surface tests
>   compare with the frozen reference.

`spec2cloud/settings.py`'s pure functions (no monkeypatch target; take explicit args):

```python
# spec2cloud/settings.py
import os
from pathlib import Path

DEFAULT_MODEL = "gemini-4-hydrogen"
DEFAULT_FALLBACK_MODEL = "gemini-3.5-flash-lite"
MIN_DESCRIPTION_CHARS = 15
MAX_DESCRIPTION_CHARS = 4000
REQUEST_TIMEOUT_MS = 90_000


def read_env_file(path: Path) -> None:
    """Load KEY=VALUE lines from path without overriding real env vars."""
    if not path.is_file():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


def models_from_environ() -> tuple[str, str]:
    primary = os.environ.get("GEMINI_MODEL", "").strip() or DEFAULT_MODEL
    fallback = os.environ.get("GEMINI_FALLBACK_MODEL", "").strip() or DEFAULT_FALLBACK_MODEL
    return primary, fallback


def api_key_from_environ(explicit: str | None = None) -> str | None:
    if explicit and explicit.strip():
        return explicit.strip()
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    return None if key in ("", "your-api-key-here") else key
```

`spec2cloud/gemini.py`'s `run_audit` is `generate_audit`'s current body with two edits: the
`get_models()`/`get_api_key(api_key)` calls are replaced by the injected parameters, and the
function signature gains `get_models`/`get_api_key` keyword parameters. No other line changes.

> **As built:** the injected parameters carry the same names, so the body text is byte-identical
> to the original `generate_audit` body. Only the function name, the keyword-only parameters and
> one docstring sentence changed.

```python
# spec2cloud/gemini.py (relevant excerpt)
def run_audit(
    description, api_key=None, client=None, model=None, fallback_model=None,
    *, get_models, get_api_key,
):
    description = (description or "").strip()
    if len(description) < MIN_DESCRIPTION_CHARS:
        raise AuditError("input", f"Describe your app in at least {MIN_DESCRIPTION_CHARS} characters.")
    if len(description) > MAX_DESCRIPTION_CHARS:
        raise AuditError("input", f"The description is too long (maximum {MAX_DESCRIPTION_CHARS:,} characters).")

    env_primary, env_fallback = get_models()          # <- injected, not imported
    primary = model or env_primary
    fallback = fallback_model if fallback_model is not None else env_fallback

    if client is None:
        key = get_api_key(api_key)                     # <- injected, not imported
        if not key:
            raise AuditError("missing_key", "No Gemini API key found. Add GEMINI_API_KEY to .env.")
        client = genai.Client(api_key=key, http_options=types.HttpOptions(timeout=REQUEST_TIMEOUT_MS))
    # ... unchanged fallback/try logic below, byte-identical to today's generate_audit
```

`run_audit`'s `get_models`/`get_api_key` parameters are an internal implementation detail of the
façade↔package boundary; they are not part of the public API and no test or `app.py` code calls
`run_audit` directly.

## Data Models

All Pydantic models (`Component`, `UsageItem`, `FreeTierStep`, `Risk`, `CloudAuditResponse`,
`LineCost`, `CostSummary`, `RateInfo`, `GenerationResult`) move to their modules in the table
above with **no field, validator, or docstring changes**. `AuditError` keeps its `kind`,
`message`, `model` attributes unchanged. Field constraint enforcement stays in Python validators
(`AfterValidator`), not JSON-schema keywords, exactly as today — this is moved code, not new
design, so the existing rationale comment in `gemini_service.py` about Gemini rejecting
schemas with `maxLength`/`minItems`/etc. is carried into `schemas.py` verbatim.

## Compatibility risk: `ENV_PATH` / `load_env_file`

### Why this is the risk

Python looks up an unqualified name used inside a function body in that function's **defining
module's global namespace**, at call time — not at definition time, and not in the namespace of
whatever module imported the function. `monkeypatch.setattr(gs, "X", value)` only rebinds the
attribute `X` on the `gs` module object; it does not and cannot change what name a function
defined elsewhere resolves when it runs.

Concretely: if `load_env_file`'s body is `path = path or ENV_PATH` and that function is *defined*
in `spec2cloud/settings.py`, then `ENV_PATH` inside it resolves in `spec2cloud.settings`'s
globals — even if `gemini_service.py` does `from spec2cloud.settings import load_env_file` and a
test does `monkeypatch.setattr(gs, "ENV_PATH", tmp_path / "missing.env")`. The patch only creates
or overwrites `gemini_service.ENV_PATH`; `spec2cloud.settings.ENV_PATH` (if it existed at all)
would be untouched, and the function would keep reading whatever `spec2cloud.settings.ENV_PATH`
is bound to — in this design, nothing, since `settings.py` has no `ENV_PATH` global at all; the
plain re-export approach (Approach 1 below) would need one, and patching `gs.ENV_PATH` would not
touch it.

The same applies to `monkeypatch.setattr(gs, "load_env_file", fake)`: any function that calls
`load_env_file()` as a bare name resolves that name in **its own** defining module's globals, not
in `gemini_service`'s globals, unless that function is itself defined in `gemini_service.py`.

### Compatibility approaches considered

| # | Approach | Mechanism | Verdict |
|---|---|---|---|
| 1 | Plain re-export façade (`from spec2cloud.settings import *`, all logic in package) | `gemini_service.py` is pure `import`/`from...import` lines; `ENV_PATH`, `load_env_file`, `get_models`, `get_api_key` are all *defined* in `spec2cloud/settings.py` | **Reject.** `monkeypatch.setattr(gs, "ENV_PATH", ...)` only rebinds `gemini_service.ENV_PATH`. `load_env_file`, `get_models`, `get_api_key` — defined in `settings.py` — still read `spec2cloud.settings.ENV_PATH`, the real repo-root `.env`. `test_missing_key_is_a_friendly_error`, `test_placeholder_key_counts_as_missing`, `test_models_are_configurable`, and the autouse `isolate_env_file`/`offline` fixtures in both test files would silently read the developer's real `.env` and `GEMINI_API_KEY` instead of being isolated — a secrets leak into test behavior, and tests would become machine-dependent. |
| 2 | Forwarding module proxy (replace `gemini_service` in `sys.modules` with a `ModuleType` subclass whose `__setattr__`/`__getattr__` forward to `spec2cloud.settings`) | Intercepts `monkeypatch.setattr(gs, "ENV_PATH", ...)` at the module-object level and writes through to the package | **Reject.** Works, but it is import-time metaprogramming that every future maintainer (and every type checker / IDE) must understand before touching settings code. It hides the real coupling between façade and package instead of making it an explicit, readable function call. The workflow's own constraint (Req 1.5) forbids introducing abstractions the current code does not already use; a self-aware module class is exactly such an abstraction for a four-name problem. |
| 3 | Keep all patch-sensitive code physically in `gemini_service.py` (`ENV_PATH`, `load_env_file`, `get_models`, `get_api_key`, and the entire `generate_audit` body including the Gemini call loop) | No injection; `generate_audit` stays one big function in the façade, calling `_call_model`/`_finish`/`build_prompt` imported from the package | **Viable fallback.** Zero risk, nothing to get wrong. But `generate_audit` — the single largest function, with the fallback/retry/error-classification logic a future FastAPI layer most wants to reuse — stays in the legacy-named module instead of the package. A later consumer importing core logic without Streamlit would still need to import `gemini_service` for the main orchestration function, defeating part of the point of this phase. |
| 4 | **Recommended.** Thin façade wrappers for exactly `ENV_PATH`, `load_env_file`, `get_models`, `get_api_key`, `generate_audit`; pure, dependency-injected implementations (`read_env_file(path)`, `models_from_environ()`, `api_key_from_environ(explicit)`, `run_audit(..., get_models=..., get_api_key=...)`) in the package | `load_env_file`/`get_models`/`get_api_key` are *defined in* `gemini_service.py` and read `ENV_PATH`/`load_env_file` as bare names resolved in `gemini_service`'s own globals at call time — exactly as before the refactor. `run_audit` never reads `get_models`/`get_api_key` as free names; the façade passes in whichever callables are currently bound to `gemini_service.get_models`/`gemini_service.get_api_key` at the moment `generate_audit` runs | **Adopted.** Keeps the package pure and reusable (settings-reading and the full Gemini orchestration logic both live there as functions of their explicit inputs) while every patch target stays a name that Python resolves in `gemini_service`'s globals, reproducing pre-refactor lookup semantics exactly. Four small wrapper functions (about 25 lines total) is proportionate, not "elaborate machinery." |

### Step-by-step trace of each test against Approach 4

**`isolate_env_file` / `offline` autouse fixtures** — `monkeypatch.setattr(gs, "ENV_PATH", tmp_path / "missing.env")`:
1. Rebinds `gemini_service.ENV_PATH` to a path that does not exist.
2. Any later call to `gs.get_models()`, `gs.get_api_key()`, or `gs.generate_audit(...)` invokes
   the wrapper *defined in* `gemini_service.py`.
3. That wrapper calls `load_env_file()` — resolved in `gemini_service`'s own globals (the
   façade's own `load_env_file`, not patched here) — which runs `read_env_file(path or ENV_PATH)`
   with `ENV_PATH` resolved, again, in `gemini_service`'s globals: the patched missing path.
4. `read_env_file` sees `path.is_file()` is `False` and returns immediately. No `.env` is read.
   ✅ secrets isolation holds.

**`test_missing_key_is_a_friendly_error`** — patches only `gs.load_env_file = lambda *a, **k: None` and clears `GEMINI_API_KEY`, then calls `gs.generate_audit(DESC)`:
1. `generate_audit` (façade) calls `run_audit(..., get_models=get_models, get_api_key=get_api_key)`,
   passing the *current* `gemini_service.get_models`/`gemini_service.get_api_key` objects (unpatched
   in this test, so still the façade wrappers).
2. `run_audit` validates description length (passes, `DESC` is long enough), then calls the
   injected `get_models()` → façade `get_models()` → calls `load_env_file()` resolved in
   `gemini_service`'s globals → **this is the patched no-op lambda**, so no file I/O happens →
   returns `models_from_environ()` reading plain `os.environ` (no `GEMINI_MODEL` set) → defaults.
3. `client is None` (no client passed), so `run_audit` calls the injected `get_api_key(api_key)`
   → façade `get_api_key(None)` → calls `load_env_file()` (patched no-op again) → `api_key_from_environ(None)`
   → `GEMINI_API_KEY` unset → returns `None`.
4. `run_audit` raises `AuditError("missing_key", ...)`. ✅ matches Baseline exactly; the patched
   `load_env_file` took effect because `get_models`/`get_api_key` — defined in `gemini_service.py`
   — call it as a bare name resolved in that same module's globals.

**`test_placeholder_key_counts_as_missing`** — same `load_env_file` patch, sets
`GEMINI_API_KEY=your-api-key-here`, asserts `gs.get_api_key() is None` and
`gs.get_api_key("  explicit  ") == "explicit"`:
1. `gs.get_api_key()` → façade wrapper → `load_env_file()` (patched no-op) → `api_key_from_environ(None)`
   → `key = "your-api-key-here"` → matches the placeholder sentinel → returns `None`. ✅
2. `gs.get_api_key("  explicit  ")` → `api_key_from_environ("  explicit  ")` → `explicit.strip()`
   truthy → returns `"explicit"` before ever looking at `os.environ`. ✅ (ordering preserved:
   explicit argument short-circuits before the env/file lookup, exactly as the original function.)

**`test_models_are_configurable`** — same `load_env_file` patch, sets
`GEMINI_MODEL`/`GEMINI_FALLBACK_MODEL`, asserts `gs.get_models() == ("model-a", "model-b")`, then
clears them and asserts defaults:
1. `gs.get_models()` → `load_env_file()` (patched no-op, so the real `.env` is never read even
   though `ENV_PATH` is not patched in this particular test) → `models_from_environ()` reads
   `os.environ` directly → returns the two set values, then after `delenv` returns
   `(DEFAULT_MODEL, DEFAULT_FALLBACK_MODEL)` imported from `spec2cloud.settings` and re-exported
   on the façade. ✅

**`test_env_file_does_not_override_real_environment`** — writes a real temp `.env`, sets
`GEMINI_MODEL` in `os.environ`, calls `gs.load_env_file(env)` directly (passing an explicit path,
not relying on `ENV_PATH`), asserts `gs.os.environ[...]` values:
1. `gs.load_env_file(env)` → façade wrapper → `path or ENV_PATH` → `path` is truthy (`env`), so
   `ENV_PATH` is never consulted → `read_env_file(env)` → reads the file, `os.environ.setdefault(...)`
   for each key → `GEMINI_MODEL` already set by the test, `setdefault` is a no-op for it, but sets
   `OTHER_VAR`. ✅ `gs.os` must remain `import os` in the façade (kept in the wrapper list above)
   for `gs.os.environ` to resolve.

**`test_presets_need_no_key_or_network`** — patches `gs.genai.Client` to fail the test if
called, deletes `GEMINI_API_KEY`, then only calls `gs.get_preset(...)` (never `generate_audit`):
1. `gs.genai` is re-exported from `spec2cloud.gemini` as the literal `google.genai` module
   object (`from spec2cloud.gemini import genai`), so `monkeypatch.setattr(gs.genai, "Client", ...)`
   patches the *real* `google.genai` module's `Client` attribute — the same object `_call_model`
   in `spec2cloud/gemini.py` calls as `genai.Client(...)`. Since `get_preset` never reaches
   `_call_model`, the patched failing `Client` is simply never invoked. ✅

### Ordering/behavior equivalence checklist (all preserved, verified line-by-line above)

- Description length validated before any key/model lookup (unchanged order in `run_audit`).
- `missing_key` raised only when `client is None` (unchanged `if client is None:` guard).
- `os.environ.setdefault` semantics unchanged (`read_env_file` is `load_env_file`'s body verbatim).
- `load_env_file` returns `None` (no-op) when the file does not exist — unchanged early return.
- `DEFAULT_MODEL = "gemini-4-hydrogen"`, `DEFAULT_FALLBACK_MODEL = "gemini-3.5-flash-lite"` —
  unchanged literal values, now defined once in `settings.py` and re-exported.
- `"your-api-key-here"` placeholder-as-missing check — unchanged literal comparison in
  `api_key_from_environ`.

A later phase may delete these four façade wrappers if tests are deliberately retargeted to
patch `spec2cloud.settings` directly instead of `gemini_service` — that is a test-code change
requiring explicit user approval and is out of scope now.

## How `app.py` keeps working unmodified

`app.py` only ever reaches Core_Package logic through `gs.<name>` attribute access (see
`app.py` lines importing `gemini_service as gs` and calling `gs.get_models()`, `gs.get_api_key()`,
`gs.generate_audit()`, `gs.get_usd_pkr_rate()`, `gs.calculate_costs()`, `gs.validate_mermaid()`,
`gs.diagram_as_text()`, `gs.service_coverage()`, `gs.to_markdown()`, `gs.get_preset()`,
`gs.PRESET_NAMES`, `gs.PRESET_DESCRIPTIONS`, `gs.SAMPLE_LABEL`, `gs.BASELINE_USERS`,
`gs.MIN_USERS`, `gs.MAX_USERS`, `gs.MAX_DESCRIPTION_CHARS`, `gs.AuditError`,
`gs.CloudAuditResponse`, `gs.fmt_usd`, `gs.gross_display`, `gs.net_display`,
`gs.highest_severity`, `gs.pricing_source_line`). Every one of these names is either a façade
wrapper (four of them) or a straight re-export of the identical package object (the rest). None
of `app.py`'s own source changes. `st.secrets` access (`api_key_from_secrets`) stays in `app.py`
untouched — it is Streamlit-specific and was never a candidate for the package.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of
a system — essentially, a formal statement about what the system should do. Properties serve as
the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

This feature is a refactor with a frozen reference implementation (the pre-refactor
`gemini_service.py`, available via `git show HEAD:gemini_service.py` or a copied snapshot module
used only by the test suite, e.g. `tests/_frozen_reference.py`, never regenerated and never
imported by application code). Each property below is a **model-based equivalence** property: the
moved function must produce the same output as the frozen reference function for the same input,
across randomly generated inputs. This is the appropriate PBT shape for a behavior-preserving
move, rather than inventing new abstract invariants that were not already true of the baseline.

`Hypothesis` is not installed in this environment and Requirement 8.1 forbids adding a dependency
without asking. These properties are written so they can be implemented with Python's built-in
`random` module plus `pytest.mark.parametrize`-generated seeds (minimum 100 iterations each, per
the workflow's PBT configuration requirement), without adding a new PBT library. If the user later
approves adding Hypothesis, the same property statements translate directly to `@given` strategies.

> **As built (D6):** the frozen reference is `tests/reference/gemini_service_v0.py`, a verbatim
> copy of `gemini_service.py` at commit `fb857ba`. Properties 1 to 6 are in
> `tests/test_reference_equivalence.py` (100 seeds each), and Properties 7 and 8 are in
> `tests/test_patch_propagation.py`.

### Property 1: `calculate_costs` equivalence

*For all* usage lists (varying `pricing_key`, `baseline_quantity`, `period`), user counts, exchange
rates, and pricing tables, the moved `calculate_costs` SHALL return a `CostSummary` equal to the one
returned by the frozen reference `calculate_costs` for the same inputs, and no line with an unknown
`price_usd` SHALL ever report a cost of `0` instead of `None`.

**Validates: Requirements 4.1, 4.2, 4.3**

### Property 2: `parse_rate_payload` / `fallback_rate` equivalence

*For all* JSON-like payload shapes (dicts with varying `result`, `rates`, and `PKR` value types,
including missing keys, non-numeric values, and non-finite numbers), the moved
`parse_rate_payload` SHALL return a result equal to the frozen reference function's result for the
same payload, and the moved `fallback_rate` SHALL always equal the frozen reference's fixed
`RateInfo`.

**Validates: Requirements 4.4**

### Property 3: `build_prompt` text equivalence

*For all* description strings (varying length, including empty, very long, and strings containing
characters that could interact with string formatting), the moved `build_prompt(description)` SHALL
produce output identical to the frozen reference `build_prompt(description)` for the same input and
the same `pricing.json`.

**Validates: Requirements 4.5**

### Property 4: Error classification and messaging equivalence

*For all* exception instances drawn from the families the system distinguishes (`genai_errors.APIError`
with varying `code`/`status`/`message`, `ConnectionError`, `TimeoutError`, generic exceptions from
network-library modules, and unrelated exceptions), the moved `_classify(exc)` and
`_message_for(kind, model, code)` SHALL return the same `kind` and message text as the frozen
reference implementations for the same input.

**Validates: Requirements 4.7**

### Property 5: `validate_mermaid` equivalence

*For all* candidate Mermaid source strings (valid `graph TD`/`flowchart` variants with random node
counts, labels, and edge styles, and invalid strings using reserved words, unsupported syntax, or
exceeding node/edge caps), the moved `validate_mermaid(source)` SHALL return the same
`(safe_diagram, is_valid, reason)` tuple as the frozen reference for the same input.

**Validates: Requirements 4.10**

### Property 6: `to_markdown` byte-identity

*For all* valid `(CloudAuditResponse, CostSummary, source_label)` triples (built from randomly
generated but schema-valid audits and summaries, including summaries with unknown-cost lines), the
moved `to_markdown(audit, summary, source_label)` SHALL produce a string byte-for-byte identical to
the frozen reference `to_markdown` for the same input.

**Validates: Requirements 4.11**

### Property 7: `ENV_PATH` patch propagation

*For all* temporary `.env` file contents (randomly generated `KEY=VALUE` lines, including comments
and quoted values) and *for all* paths, setting `gemini_service.ENV_PATH` to that path SHALL cause
`gemini_service.get_models()`, `gemini_service.get_api_key()`, and `gemini_service.generate_audit()`
(up to the point where they read environment configuration) to read exactly that file's values, and
never the real repo-root `.env`.

**Validates: Requirements 3.1**

### Property 8: `load_env_file` patch propagation

*For all* replacement callables assigned to `gemini_service.load_env_file` (including no-ops and
fakes that set arbitrary environment variables), calling `gemini_service.get_models()`,
`gemini_service.get_api_key()`, or `gemini_service.generate_audit()` SHALL invoke exactly that
replacement and SHALL NOT read any file from disk.

**Validates: Requirements 3.2**

Facade name-equivalence (Requirements 2.1–2.4) and path-invariance under nesting (Requirements
5.1–5.4) are **not** included above: both are checks over a fixed, enumerable set (the finite list
of public names; the two fixed paths), not over a generated input space, so randomizing them adds
no coverage. They are implemented as parametrized example tests — see Testing Strategy.

## Error Handling

No error-handling logic changes. `AuditError`, `_classify`, `_message_for`, and the
fallback/retry flow in `run_audit` are moved verbatim (modulo the `get_models`/`get_api_key`
injection described above). The façade introduces no new failure modes: if `spec2cloud` fails to
import (e.g. a typo in a re-export), `import gemini_service` raises `ImportError` immediately,
which is the same failure class as today's single-file import failing on a syntax error — Req 6.8
("the application SHALL load the Core_Package through the Facade without error") is verified by
`python -c "import app"` after the move succeeds, not by adding new exception handling.

## Testing Strategy

### Unit / example tests (new, additive — existing test files stay untouched)

- `tests/test_facade_surface.py` (new): parametrized over a frozen list of the 47 public names
  (**as built, D7:** 105 names) from Requirement 2.2, asserting `hasattr(gemini_service, name)` and that
  `getattr(gemini_service, name) is getattr(importlib.import_module("gemini_service"), name)`
  (object identity for the `from gemini_service import X` form, since Python's `from...import`
  binds the same object `gs.X` would return).
- `tests/test_facade_surface.py`: a fixed check that `gemini_service.PRICING_PATH` and
  `gemini_service.ENV_PATH` resolve to the same two files whether computed from the façade or
  from code one level deep in `spec2cloud/`, directly exercising Requirement 5.1–5.4 without
  randomization (paths are static per process, not an input-varying function).
- `tests/test_facade_surface.py`: one check that no file under `spec2cloud/` contains the text
  `import streamlit`, `import gemini_service`, or `import app` (simple text/AST scan), covering
  Requirement 1.2 and the "package never imports the façade" DAG claim.
- `tests/test_patch_propagation.py` (new): the two property tests (Properties 7 and 8) plus a
  concrete example for `monkeypatch.setattr(gs.genai, "Client", ...)` already covered by existing
  `test_presets_and_generation.py` — not duplicated, just confirmed to still pass unmodified.

> **As built:** the new test files are listed below. None of the existing test files changed.
> - `test_reference_integrity.py`: guards the frozen reference.
> - `test_facade_surface.py`: checks all 105 frozen names (D7) and compares signatures,
>   constants and model JSON schemas with the reference.
> - `test_patch_propagation.py`: `ENV_PATH` and `load_env_file` propagation.
> - `test_settings_and_generation_compat.py`: `get_models`, `get_api_key`, `generate_audit` and
>   `get_usd_pkr_rate` compared with the reference.
> - `test_reference_equivalence.py`: the property tests.
> - `test_package_guards.py`: the import, graph, duplicate-definition and ownership checks.
>
> The package import check is AST-based and lives in `test_package_guards.py`, not
> `test_facade_surface.py`.

### Property-based tests (new, 100+ iterations each, seeded `random` since Hypothesis is not
installed and Requirement 8.1 forbids adding it without approval)

| # | Property | Design ref | Tag |
|---|---|---|---|
| 1 | `calculate_costs` equivalence | Property 1 | `Feature: core-package-modularization, Property 1: calculate_costs equivalence` |
| 2 | `parse_rate_payload`/`fallback_rate` equivalence | Property 2 | `Feature: core-package-modularization, Property 2: parse_rate_payload equivalence` |
| 3 | `build_prompt` text equivalence | Property 3 | `Feature: core-package-modularization, Property 3: build_prompt equivalence` |
| 4 | error classification equivalence | Property 4 | `Feature: core-package-modularization, Property 4: error classification equivalence` |
| 5 | `validate_mermaid` equivalence | Property 5 | `Feature: core-package-modularization, Property 5: validate_mermaid equivalence` |
| 6 | `to_markdown` byte-identity | Property 6 | `Feature: core-package-modularization, Property 6: to_markdown byte-identity` |
| 7 | `ENV_PATH` patch propagation | Property 7 | `Feature: core-package-modularization, Property 7: ENV_PATH patch propagation` |
| 8 | `load_env_file` patch propagation | Property 8 | `Feature: core-package-modularization, Property 8: load_env_file patch propagation` |

Each property test imports the frozen reference module and the live `gemini_service`/`spec2cloud`
code in the same test process and asserts equality; none of them calls the real Gemini API or the
real exchange-rate endpoint (fakes/mocks only, consistent with the existing test suite's style).

### Regression verification (procedural, run after each extraction step and once at the end)

1. `python -m pytest -q` — compare against Baseline: 181 passed / 10 failed, same 10 failing
   test names (`test_preset_click_shows_full_offline_audit[...]` ×3,
   `test_severity_tags_use_words`, `test_exact_model_attribution_with_fallback`,
   `test_model_attribution_without_fallback`, `test_controls_are_rendered_disabled_when_busy`,
   `test_failure_marks_previous_result_as_stale`, `test_stale_flag_clears_after_a_new_success`,
   `test_theme_never_touches_session_state_across_interactions`).
2. `python -m pytest tests/test_golden_regression.py -q` — all 94 pass.
3. `git status --porcelain tests/golden` and `git diff --stat tests/golden` — must report no
   changes, proving fixtures were never regenerated.
4. `python -c "import app"` — imports without error (Req 6.8); not run as `streamlit run` since
   that requires a manual, long-running process the user starts themselves.
   **As built:** importing `app` runs its Streamlit `main()`, so Req 6.8 was checked with
   `python -c "import gemini_service, spec2cloud.<every module>"` plus the `tests/test_app.py`
   AppTest runs, whose outcomes and failure messages match the Baseline.
5. Ruff: only if already installed in the active environment (checked, and at the time of this
   design it is **not** installed — confirmed via `importlib.util.find_spec("ruff")` returning
   `None` and no `ruff.exe` in `.venv/Scripts`). Per Requirement 6.10, Ruff is not installed as
   part of this work; if the user installs it separately before implementation, Requirement 6.9
   applies and `ruff check` is run on changed files only.

### Why PBT applies here and how it is scoped

The moved functions are pure (no I/O except the two explicitly injected/local exceptions already
called out: `settings.read_env_file`'s file read, and `fx.get_usd_pkr_rate`'s local
`import requests`), have large input spaces (arbitrary usage lists, arbitrary JSON payloads,
arbitrary strings), and have a frozen reference to compare against — exactly the "model-based
testing" pattern. The façade wiring itself (which function gets called through `gs.`) is not
input-varying and is covered by the existing example-based `test_app.py`/`test_presets_and_generation.py`
suites, left untouched, plus the new patch-propagation properties above.

## Steering conflicts (proposed wording changes — not applied; await user approval)

| File | Conflicting text | Proposed smallest change |
|---|---|---|
| `.kiro/steering/structure.md` | `app.py`, `gemini_service.py` listed as the only code files; "Exactly four application files. New code goes into an existing one; ask before adding a module." | Add a `spec2cloud/` line to the tree with one summary line ("`spec2cloud/` — core package: schemas, pricing, mermaid, export, presets, fx, settings, gemini logic (no Streamlit)"), and change "Exactly four application files" to "Exactly four application files plus the `spec2cloud/` core package; ask before adding a module outside these." |
| `.kiro/steering/tech-stack.md` | "File responsibilities" section: `gemini_service.py`: "Pydantic models, prompt, Gemini call, fallback, validation. No UI code." and "Pricing math lives in plain Python functions (in `gemini_service.py` if no better home)..." | Reword `gemini_service.py`'s line to "`gemini_service.py`: façade over `spec2cloud/` — re-exports the core package's public API and keeps the four monkeypatch-sensitive settings/generation entry points. No UI code, no business logic of its own." and change "in `gemini_service.py` if no better home" to "in `spec2cloud/pricing.py`". |
| `.kiro/specs/spec2cloud-mvp/requirements.md` | Non-functional: "Only `app.py`, `gemini_service.py`, `pricing.json`, `requirements.txt`, plus `.streamlit/config.toml` and `tests/`; no extra packages." | Append "; plus the `spec2cloud/` core package (no new third-party dependency)." |
| `.kiro/steering/vibe-rules.md` | "Before touching more than 3 files in one step, show a short plan and wait." / "Never delete or rename files, or change a public API, without asking." | No wording change proposed — already satisfied: Requirement 9.4 and this design's incremental delivery plan (Requirement 7) keep each step ≤3 touched files where practical and ask before any rename/delete/API change; `vibe-rules.md` itself needs no edit. |

None of these edits are made in this phase; they are presented for approval before any
implementation task touches more than three files, per Requirement 9.3–9.4.

> **As built:** the user approved these changes after Phase 1 was implemented, and they were
> applied as a separate documentation step. The applied wording names all five façade
> definitions (`ENV_PATH`, `load_env_file`, `get_models`, `get_api_key`, `generate_audit`),
> where the proposal above said "four", and also lists the eight package modules in
> `structure.md`. `vibe-rules.md` was not changed.

## Risks and compromises

- The façade keeps four small wrapper functions (`load_env_file`, `get_models`, `get_api_key`,
  `generate_audit`) that duplicate the *shape* (not the substance) of their package counterparts.
  This is the explicit, accepted cost of Approach 4.
- `_is_number` is duplicated (4 lines) between `spec2cloud/pricing.py` and `spec2cloud/fx.py`
  rather than adding a dependency edge or a new module for one helper.
  **As built (D1):** not accepted. There is one definition, in `pricing.py`.
- Underscore-prefixed private names (`_classify`, `_message_for`, `_call_model`, `_finish`, `_u`,
  `_risk`, `_clean_label`, the regex constants, `_text`/`_items`/`_quantity`/`_exactly_three`) are
  **not** re-exported from the façade — no existing test or `app.py` code references them on `gs.`
  (verified by grep in the Verified Facts), so omitting them does not break Requirement 2's
  enumerated name list. If any are later found to be used, they are added to the façade's explicit
  import list, not solved with `import *`.
  **As built (D4, D5):** all underscore names are re-exported, and the façade also exposes
  `run_audit`, `read_env_file`, `models_from_environ` and `api_key_from_environ`. Patching a
  re-exported name on the façade does not reach code inside the package; see the monkeypatch
  limitation under "As built" at the top.
- `import *` is avoided everywhere; every façade import line names its symbols explicitly so
  static analysis and `# noqa: F401` stay precise if Ruff is run later.
- The 10 Known_Failures in `tests/test_app.py` are a pre-existing Streamlit-version mismatch
  (unrelated to this refactor). This design neither fixes nor worsens them; they are expected to
  fail identically before and after.
- `Hypothesis` is not installed; the property tests above are written to run with seeded
  `random` + `pytest.mark.parametrize`, which is more verbose than `@given` strategies. If the
  user approves adding Hypothesis later, the property tests can be rewritten to use it without
  changing the property statements themselves.

## Out of scope

FastAPI, React, Vite, removing Streamlit, authentication, databases, new pricing data, changes to
`pricing.json`, changes to Gemini model IDs, installing Ruff or Hypothesis, editing any steering
file (proposals only), and any frontend change.
