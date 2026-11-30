# Design Document

## Overview

Phase 2 adds `backend/`, a thin FastAPI layer over the existing core. The API validates requests, enforces limits, calls the core through the `gemini_service` façade, and turns core results and `AuditError`s into JSON. It owns no business logic. The Streamlit app, the façade, `spec2cloud/`, `pricing.json` and every existing test stay unchanged.

Four endpoints:

| Method and path | Purpose | Calls Gemini | Rate limits |
|---|---|---|---|
| `GET /api/health` | liveness, whether a key is configured | no | none |
| `GET /api/presets` | the three offline presets | no | general |
| `POST /api/audits` | full plan from a preset or a description | only for `description` | general, plus Gemini for `description` |
| `POST /api/costs` | reprice usage for a new user count | no | general |

### Facts checked before this design

- **Core entry points.** `gemini_service.generate_audit` already handles:
  - description length (15 to 4,000 characters after stripping)
  - a missing key (`missing_key`, raised only when no client is passed)
  - the single fallback on 429 or model-unavailable
  - safe messages: `AuditError.message` never contains raw upstream text, which Phase 1 tests check with a sentinel

  The API reuses this function unchanged.
- **One-hour FX cache.** It is not in the core. It lives in `app.py` as `@st.cache_data(ttl=3600)` around `gs.get_usd_pkr_rate()`, which the API cannot import (Streamlit). `spec2cloud/fx.py` has no cache. The API therefore needs its own small TTL cache around the same core function (see "Exchange rate"). This is the only reuse that cannot be literal.
- **Installed packages** (`pip show`, system Python 3.12.10):
  - not installed: `fastapi`
  - installed: `starlette 1.8.0`, `uvicorn 0.54.0`, `httpx 0.28.1`, `pydantic 2.14.1`
  - I did not verify why `starlette` and `uvicorn` are already present. They are most likely Streamlit dependencies.
- **PyPI (checked 2026-11-30):**
  - `fastapi 0.165.0` (2026-11-18) requires Python >= 3.11, `starlette>=1.6.0` and `pydantic>=2.9.0`.
  - `uvicorn 0.55.0` (2026-11-28) requires Python >= 3.11 and `click`, `h11`.
  - Both are compatible with the installed `starlette`, `pydantic` and Python.

## Architecture

### Package layout

```
Spec2Cloud/
  app.py                    unchanged (Streamlit UI)
  gemini_service.py         unchanged (façade; the API's only entry into the core)
  spec2cloud/               unchanged (core)
  backend/                  NEW: FastAPI HTTP layer, no business logic
    __init__.py             empty docstring only
    main.py                 create_app(settings) factory, middleware, handlers, `app`
    config.py               Settings dataclass read from environment variables
    schemas.py              API request and response models (reuse core models inside)
    routes.py               the four endpoints (one APIRouter)
    services.py             core glue: build costs, build audit results, cached FX rate
    limits.py               body-size ASGI middleware and in-memory rate limiter
    errors.py               AuditError kind -> HTTP status, exception handlers, Error_Body
  requirements-backend.txt  NEW: standalone backend install (core deps + fastapi + uvicorn, no Streamlit)
  requirements-backend-dev.txt  NEW: -r requirements-backend.txt + httpx (tests only)
  tests/
    test_api_health.py      NEW
    test_api_presets.py     NEW
    test_api_audits.py      NEW
    test_api_costs.py       NEW
    test_api_limits.py      NEW
    test_api_security.py    NEW
    test_backend_guards.py  NEW
    api_support.py          NEW: shared fixtures (app factory, env isolation, fake rate)
```

There are seven small Python modules, one per concern, with no base classes, registries or service layers beyond `services.py`.

### Import rules

```mermaid
graph TD
  routes[backend/routes.py] --> services[backend/services.py]
  routes --> schemas[backend/schemas.py]
  routes --> limits[backend/limits.py]
  routes --> errors[backend/errors.py]
  main[backend/main.py] --> routes
  main --> limits
  main --> errors
  main --> config[backend/config.py]
  services --> gs[gemini_service.py]
  schemas --> gs
  errors --> gs
  gs --> core[spec2cloud/*]
```

- The backend imports `gemini_service` and calls `gs.<name>` at call time. Patches that tests apply to `gemini_service` (`ENV_PATH`, `generate_audit`, `get_usd_pkr_rate`, `genai.Client`) therefore reach the API, as they reach `app.py`.
- `schemas.py` imports core model classes from `gemini_service` (the same objects as in `spec2cloud`) for response models.
- The backend never imports `streamlit` or `app`.
- `spec2cloud/` never imports `fastapi`, `starlette`, `uvicorn` or `backend`.
- `tests/test_backend_guards.py` checks these rules with an AST scan. The existing `tests/test_package_guards.py` is not modified.

### Request flow

```mermaid
sequenceDiagram
  participant C as Client
  participant B as BodySizeLimit
  participant R as RateLimit (general)
  participant H as Route handler
  participant G as gemini_service
  C->>B: POST /api/audits
  B-->>C: 413 if body > 16,384 bytes
  B->>R: request
  R-->>C: 429 if 60/min exceeded
  R->>H: request
  H->>H: validate body (422 on error)
  H->>H: description? check Gemini bucket (429 if 5/min exceeded)
  H->>G: get_preset(name) or generate_audit(description)
  G-->>H: CloudAuditResponse / GenerationResult / AuditError
  H->>G: validate_mermaid, diagram_as_text, highest_severity
  H->>G: calculate_costs(usage, users, cached rate), service_coverage
  H-->>C: 200 AuditResponse or Error_Body
```

Handlers are plain `def` functions, so FastAPI runs them in its threadpool. This matters because `generate_audit` blocks for up to `REQUEST_TIMEOUT_MS` (90 s).

## Components and Interfaces

### `backend/config.py`

```python
@dataclass(frozen=True)
class Settings:
    max_body_bytes: int = 16_384          # S2C_MAX_BODY_BYTES
    rate_limit_requests: int = 60         # S2C_RATE_LIMIT_REQUESTS  (per client, per window)
    rate_limit_audits: int = 5            # S2C_RATE_LIMIT_AUDITS    (Gemini audits only)
    rate_limit_window_s: int = 60         # S2C_RATE_LIMIT_WINDOW_S
    trust_proxy_headers: bool = False     # S2C_TRUST_PROXY ("1"/"true" to enable)
    cors_origins: tuple[str, ...] = ()    # S2C_CORS_ORIGINS, comma-separated exact origins
    fx_cache_seconds: int = 3_600         # matches app.py and pricing.json exchange_rate.cache_seconds

def settings_from_env(environ=os.environ) -> Settings: ...
```

- Invalid values (non-integer or not positive) raise `ValueError` at startup with the variable name only.
- Settings hold no secrets. The Gemini key and models are read by the core (`gs.get_api_key()`, `gs.get_models()`) from the environment or `.env`, exactly as for Streamlit.
- No new settings library: `pydantic-settings` is not added.

### `backend/main.py`

```python
def create_app(settings: Settings | None = None, *, clock=time.monotonic) -> FastAPI: ...
app = create_app()   # uvicorn backend.main:app
```

`create_app` does the following:
- builds a fresh `RateLimiter` and `RateCache` on `app.state`, so tests get isolated state;
- registers `BodySizeLimitMiddleware` (outermost), the general rate-limit middleware, and `CORSMiddleware` only if `settings.cors_origins` is non-empty;
- registers the exception handlers from `errors.py`;
- includes the router.

FastAPI's `debug` stays `False`. The OpenAPI docs (`/docs`, `/openapi.json`) stay enabled: they contain schemas only, no secrets.

### `backend/schemas.py`

Request models use `ConfigDict(extra="forbid")` so unknown fields are rejected, never ignored:

```python
UsersField = Annotated[StrictInt, Field(ge=gs.MIN_USERS, le=gs.MAX_USERS)]

class AuditRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    preset: str | None = None
    description: str | None = None
    users: UsersField = gs.BASELINE_USERS
    # model_validator: exactly one of preset / description; preset in gs.PRESET_NAMES

class UsageIn(gs.UsageItem):              # subclass: reuses every core field and validator
    model_config = ConfigDict(extra="forbid")
    # model_validator: baseline_quantity <= 1e12

class CostRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    usage: Annotated[list[UsageIn], Field(min_length=1, max_length=15)]
    users: UsersField
```

- `UsageIn` subclasses the core `UsageItem` rather than redefining it, so the trimming, finite and non-negative checks and the `day`/`month` literal come from the core.
- The extra 1e12 cap is an API input bound, not a pricing change. It keeps extreme floats out of the arithmetic.
- 15 items matches the core's `usage` cap (`_items(15)`).

Response models reuse core models directly:

```python
class Coverage(BaseModel):
    priced_services: int
    total_services: int
    unknown_services: list[str]

class CostResult(BaseModel):
    summary: gs.CostSummary
    rate: gs.RateInfo
    coverage: Coverage

class Diagram(BaseModel):
    mermaid: str
    valid: bool
    text: list[str]

class AuditResponse(BaseModel):
    source: Literal["sample", "gemini"]
    sample_label: str | None
    model_used: str | None
    used_fallback: bool
    notices: list[str]
    audit: gs.CloudAuditResponse
    diagram: Diagram
    highest_severity: Literal["High", "Medium", "Low"]
    costs: CostResult

class PresetInfo(BaseModel):
    name: str
    description: str

class PresetsResponse(BaseModel):
    presets: list[PresetInfo]
    sample_label: str

class HealthResponse(BaseModel):
    status: Literal["ok"]
    gemini_configured: bool
    pricing_last_verified: str | None

class ErrorDetail(BaseModel):
    loc: list[str | int]
    msg: str

class ErrorInfo(BaseModel):
    kind: str
    message: str
    details: list[ErrorDetail] = []

class ErrorBody(BaseModel):
    error: ErrorInfo
```

### `backend/services.py`

```python
class RateCache:
    """Caches gs.get_usd_pkr_rate() for ttl seconds; thread-safe; injectable clock."""
    def __init__(self, ttl_seconds: int, clock=time.monotonic): ...
    def get(self) -> gs.RateInfo: ...      # calls gs.get_usd_pkr_rate() on miss or expiry

def build_costs(usage, users: int, rates: RateCache) -> CostResult: ...
    # rate = rates.get(); summary = gs.calculate_costs(usage, users=users, rate_pkr=rate.rate)
    # priced, total, unknown = gs.service_coverage(summary)

def preset_result(name: str, users: int, rates: RateCache) -> AuditResponse: ...
    # gs.get_preset(name) -> shared _audit_response(source="sample", ...)

def gemini_result(description: str, users: int, rates: RateCache) -> AuditResponse: ...
    # result = gs.generate_audit(description)  -> AuditError propagates to errors.py
```

- `_audit_response` runs `gs.validate_mermaid(audit.mermaid_diagram)` and replaces the diagram with the safe output. This is a no-op for Gemini output, which `_finish` already sanitised, and harmless for presets.
- It then adds `gs.diagram_as_text(safe)`, `gs.highest_severity(audit)` and `build_costs(audit.usage, users, rates)`.
- No arithmetic happens in the backend.

### `backend/limits.py`

- **`BodySizeLimitMiddleware(app, max_bytes)`:** a pure ASGI middleware for HTTP requests with a body.
  - If `Content-Length` is greater than `max_bytes`, it responds 413 immediately.
  - Otherwise it wraps `receive` and counts streamed bytes. Once the count passes `max_bytes`, it sends 413 instead of passing the body on, if the response has not started.
  - The response is an Error_Body with kind `payload_too_large`.
- **`RateLimiter(clock=time.monotonic, max_keys=10_000)`:** sliding-window log.
  - `check(bucket: str, key: str, limit: int, window_s: int) -> float | None` returns `None` if allowed (and records the hit), otherwise the seconds until the oldest hit expires.
  - Thread-safe (`threading.Lock`).
  - `max_keys` counts (bucket, client) entries, so one client can use two (general and Gemini). When `max_keys` is reached, entries with no hits inside the window are pruned first, then the least recently used entry is evicted, so memory is bounded.
- **The general limit** is an HTTP middleware applied to every path under `/api/` except `/api/health` (bucket `"general"`, limit `rate_limit_requests`).
- **The Gemini limit** is checked inside `POST /api/audits` only after the body validated as a description request, and before `generate_audit` (bucket `"gemini"`, limit `rate_limit_audits`). A description audit counts against both buckets.
- **`client_key(request, settings)`** returns `request.client.host`, or the first `X-Forwarded-For` address when `trust_proxy_headers` is true.
- **On 429:** an Error_Body with kind `rate_limited`, plus header `Retry-After: ceil(seconds)`.

### `backend/errors.py`

`AuditError` kind to HTTP status:

| Core `AuditError.kind` | HTTP | Meaning for the client |
|---|---|---|
| `input` | 422 | description too short or too long (core message) |
| `missing_key` | 503 | Gemini not configured on the server |
| `invalid_key` | 502 | Gemini rejected the server's key |
| `quota` | 429 | Gemini quota or rate limit (core message explains per-project limits) |
| `model_unavailable` | 503 | model unavailable or overloaded, fallback also failed or not configured |
| `network` | 502 | server could not reach Gemini |
| `bad_output` | 502 | Gemini answered in an unusable format |
| `api_error` | 502 | other Gemini API error |
| `unknown` (or any other kind) | 500 | unexpected Gemini failure |

API-level errors:

| Situation | HTTP | `kind` |
|---|---|---|
| request body or query fails validation | 422 | `validation_error` |
| body larger than the cap | 413 | `payload_too_large` |
| API rate limit exceeded | 429 | `rate_limited` (plus `Retry-After`) |
| unknown path | 404 | `not_found` |
| wrong method | 405 | `method_not_allowed` |
| any other exception | 500 | `internal_error`, message "Internal server error." |

- **The `AuditError` handler** returns `{"error": {"kind": err.kind, "message": err.message, "details": []}}`. Core messages are already safe and contain no raw upstream text. The handler never includes `err.model` beyond what the message already states.
- **The `RequestValidationError` handler** returns `details` as `[{"loc": [...], "msg": "..."}]` only. It drops Pydantic's `input` and `ctx` values, so submitted text is never echoed.
- **The `StarletteHTTPException` handler** maps 404 and 405 to the Error_Body.
- **The generic `Exception` handler** logs `type(exc).__name__` and the request path at ERROR level, with no message, arguments or traceback in the response. It returns the fixed 500 body.

## API contracts

### `GET /api/health`

- **Request:** no body.
- **Response 200:**

```json
{"status": "ok", "gemini_configured": true, "pricing_last_verified": "2026-11-29"}
```

- **Reuses:** `gs.get_api_key()` (truthiness only), `gs.load_pricing().get("last_verified")`.
- **Errors:** none expected. 500 `internal_error` only if `pricing.json` cannot be read.

### `GET /api/presets`

- **Request:** no body.
- **Response 200:**

```json
{"presets": [{"name": "Campus Carpool FYP", "description": "A ride-sharing web app ..."}, ...],
 "sample_label": "Illustrative sample, not Gemini output"}
```

- **Reuses:** `gs.PRESET_NAMES`, `gs.PRESET_DESCRIPTIONS`, `gs.SAMPLE_LABEL`.
- **Errors:** 429 `rate_limited`.

### `POST /api/audits`

- **Request (one of):**

```json
{"preset": "Lahore Food Rescue", "users": 20000}
{"description": "A ride-sharing web app for students in Lahore ...", "users": 5000}
```

- **Validation:**
  - exactly one of `preset` and `description`;
  - `preset` must be in `PRESET_NAMES`;
  - `users` must be a strict integer from 100 to 100,000 (default 5,000);
  - no other fields. `model`, `fallback_model`, `api_key` and totals are all rejected.
  - Description length is validated by the core (15 to 4,000 characters after stripping), giving 422 `input`.
- **Response 200:** `AuditResponse`, for example:

```json
{"source": "sample", "sample_label": "Illustrative sample, not Gemini output",
 "model_used": null, "used_fallback": false, "notices": [],
 "audit": {"project_name": "...", "mermaid_diagram": "graph TD\n...", "components": [...],
           "usage": [...], "free_tier_path": [...], "risks": [...], "assumptions": [...]},
 "diagram": {"mermaid": "graph TD\n...", "valid": true, "text": ["Donor → React web app", "..."]},
 "highest_severity": "High",
 "costs": {"summary": {"users": 20000, "rate_pkr": 278.0, "lines": [...], "dropped_keys": [],
                        "gross_known_usd": 0.0, "net_known_usd": 0.0, "unknown_line_count": 1,
                        "net_known_pkr": 0.0, "gross_known_pkr": 0.0, "has_unknown": true,
                        "notes": [...]},
           "rate": {"rate": 278.0, "live": false, "label": "fallback rate 278, not live"},
           "coverage": {"priced_services": 3, "total_services": 4,
                        "unknown_services": ["Cloud Firestore"]}}}
```

  Numbers in this example are illustrative. Real values come from the core and `pricing.json`.
- **Reuses:** `get_preset`, `generate_audit`, `validate_mermaid`, `diagram_as_text`, `highest_severity`, `calculate_costs`, `service_coverage`, `get_usd_pkr_rate` (cached).
- **Statuses:** 200, 413, 422 (`validation_error` or `input`), 429 (`rate_limited` or `quota`), 500, 502, 503.

### `POST /api/costs`

- **Request:**

```json
{"users": 20000,
 "usage": [{"service_name": "Cloud Run", "pricing_key": "cloud_run_requests.requests",
            "baseline_quantity": 1500000, "period": "month", "usage_unit": "requests",
            "assumption": "5,000 users, about 10 visits each."}]}
```

- **Validation:**
  - 1 to 15 items, each a valid core `UsageItem` with `baseline_quantity` no greater than 1e12;
  - no unknown fields at any level, so `net_cost_usd`, `rate_pkr`, `lines` and the like give 422;
  - `users` as for audits (required).
- **Response 200:** `CostResult` (same shape as `costs` above). Unknown pricing keys appear in `summary.dropped_keys` and `summary.notes`, as the core does today.
- **Reuses:** `calculate_costs`, `service_coverage`, `get_usd_pkr_rate` (cached).
- **Statuses:** 200, 413, 422, 429, 500.
- **Trust rule:** the client sends usage quantities only. Prices, free allowances, rate and every total are computed on the server from `pricing.json` and the cached rate.

## Data Models

- **Reused unchanged:** `CloudAuditResponse`, `UsageItem`, `CostSummary`, `LineCost`, `RateInfo`. The API's JSON for these is exactly their `model_dump()` output.
- **New (API only):** `AuditRequest`, `UsageIn`, `CostRequest`, `Coverage`, `CostResult`, `Diagram`, `AuditResponse`, `PresetInfo`, `PresetsResponse`, `HealthResponse`, `ErrorDetail`, `ErrorInfo`, `ErrorBody`.

## Exchange rate

- **The cache.** `RateCache.get()` returns the cached `RateInfo` while its age is under `fx_cache_seconds` (3,600). Otherwise it calls `gs.get_usd_pkr_rate()` once under a lock and stores the result.
- **Caching the fallback.** The core already returns the labelled fallback (`rate 278.0`, `live false`, label "fallback rate 278, not live") on any failure. The fallback is cached for the same hour. That matches `app.py`'s `st.cache_data`, which caches whatever the function returned.
- **Scope.** The cache is per process.
- **No duplication.** The URL, the parsing rules, the 4-second timeout and the 278.0 fallback all stay in `spec2cloud/fx.py`. The backend never reimplements them.

## Security

- **Key handling.** The Gemini key is read only on the server, by `gs.get_api_key()` (environment or `.env`).
  - Request models forbid an `api_key` field.
  - The key never appears in responses or logs. `/api/health` exposes only a boolean.
- **Model allow-list.** Models come only from `GEMINI_MODEL` and `GEMINI_FALLBACK_MODEL` through `gs.get_models()`. The request has no model field, and one is rejected with 422. The core tries the fallback once on 429 or model-unavailable.
- **Input validation.**
  - The body cap is 16,384 bytes. A 4,000-character description is at most about 16,000 bytes of UTF-8, so valid requests always fit.
  - Every request model is strict: `extra="forbid"` and `StrictInt` users.
  - Presets are limited to `PRESET_NAMES`.
  - Usage items get the core validators plus a magnitude cap.
- **Output safety.**
  - Gemini output is already validated with Pydantic, pricing keys are allow-listed and the Mermaid diagram is rebuilt by the core.
  - The API re-runs `validate_mermaid` before returning any diagram.
  - Text fields are returned as JSON strings. Escaping is the frontend's job, documented for Phase 3.
- **Error safety.** Only fixed or core-sanitised messages are returned. 422 details omit input values. 500 hides everything. Logs never include bodies, headers or exception messages.
- **CORS.** No CORS headers by default. `S2C_CORS_ORIGINS` enables exact origins only, with no `*`, methods `GET, POST`, header `Content-Type`, and no credentials.
- **Not included:** authentication, a database, cookies and sessions.

### In-memory rate limiter: is it enough?

It is sufficient for the Phase 2 MVP: a single Uvicorn process serving a hackathon demo, where the main risk is someone burning the Gemini quota. Its limitations:

1. **Single process.** Each Uvicorn worker, container or replica has its own counters. With N workers the effective limit is N times the setting, so run one worker (the default).
2. **Reset on restart.** Counters are lost when the process restarts or reloads, for example `--reload` during development.
3. **Client identity.** By default the key is the TCP peer address. Behind a reverse proxy or load balancer every user shares the proxy's address and is throttled together. Enabling `S2C_TRUST_PROXY` uses `X-Forwarded-For`, which clients can forge unless the proxy overwrites it. Only enable it behind a trusted proxy.
4. **Abuse resistance.** It is not a defence against distributed abuse: many IPs, IPv6 rotation or botnets. Gemini's own per-project quota remains the hard ceiling, and the core's quota message explains that.
5. **Memory bound.** Memory is capped by `max_keys` (10,000 entries). An entry is one (bucket, client) pair, not one client: each client can hold two entries (general and Gemini), so the cap tracks 5,000 to 10,000 clients. When it is full, expired entries are pruned first, then the least recently used entry is evicted, which can let an evicted client make extra requests in that bucket.
6. **Accuracy.** Windows are rolling per process. Clock source is `time.monotonic`, so wall-clock changes do not affect it.

A shared store such as Redis, or a gateway limit, is listed as a future improvement and is not part of Phase 2.

## Dependencies

| Package | Range | Why | Status |
|---|---|---|---|
| `google-genai` | `>=1.0` | core dependency (Gemini SDK), same range as `requirements.txt` | installed (3.0.0) |
| `requests` | `>=2.31` | core dependency (FX), same range as `requirements.txt` | installed (2.34.2) |
| `fastapi` | `>=0.165,<0.166` | API framework. 0.x minors can break, so pin the minor that was checked. | not installed; added to `requirements-backend.txt` |
| `uvicorn` | `>=0.54,<0.56` | ASGI server. The range accepts the installed 0.54.0 and the current 0.55.0. Plain `uvicorn`, not `uvicorn[standard]`: the extras (`uvloop`, `httptools`, `watchfiles`, `websockets`, `python-dotenv`, `pyyaml`) are not needed. | already installed (0.54.0) |
| `starlette` | via FastAPI | needs `>=1.6.0` | already installed (1.8.0), no change expected |
| `pydantic` | `>=2.14,<3` in `requirements-backend.txt` (`requirements.txt` keeps `>=2.0`) | core dependency. FastAPI needs `>=2.9.0`; the user chose `>=2.14`, which the installed 2.14.1 satisfies, with `<3` against a future major | installed 2.14.1 |
| `httpx` | `>=0.28,<1`, in `requirements-backend-dev.txt` only | used by `fastapi.testclient.TestClient`; not needed to run the API | installed 0.28.1, but only because the unrelated `groq` package requires it; this project now declares it for tests |

- **`requirements-backend.txt`** is standalone: it does not include `requirements.txt`, so a backend-only install never pulls in Streamlit and its stack (pandas, pyarrow, altair, numpy and others):

```
# Backend-only install for the FastAPI API (Phase 2). Does not install Streamlit.
# Core runtime dependencies: keep in step with requirements.txt.
google-genai>=1.0
pydantic>=2.14,<3
requests>=2.31
# API layer
fastapi>=0.165,<0.166
uvicorn>=0.54,<0.56
```

- **Why these three core packages.** An AST scan of `gemini_service.py` and `spec2cloud/*.py` found these third-party imports, and no others:
  - `google` (google-genai), in `gemini.py` and the façade;
  - `pydantic`, in `schemas.py`, `fx.py`, `gemini.py` and the façade;
  - `requests`, in `fx.py`, imported lazily.

  Importing `gemini_service` does not load `streamlit`.
- **`requirements-backend-dev.txt`** (tests only):

```
# Test dependencies for the FastAPI backend. Not needed to run the API.
# httpx is required by FastAPI's TestClient (fastapi.testclient).
-r requirements-backend.txt
httpx>=0.28,<1
```

- **Reproducibility.** The lower bounds match what is installed, so an install into this environment adds packages and upgrades none (task 3 dry-run). A fresh install resolves the newest versions inside the ranges, because the project has no lockfile; a lockfile stays a future improvement.
- **Install commands:**
  - Backend only: `python -m pip install -r requirements-backend.txt`.
  - Streamlit only: `python -m pip install -r requirements.txt`, unchanged.
  - Both, for development and tests: `python -m pip install -r requirements.txt -r requirements-backend-dev.txt`. pip combines the ranges, and the `pydantic>=2.14,<3` bound is compatible with Streamlit's install.
- **Drift protection.** The core dependencies are now declared in two files, so `tests/test_backend_guards.py` parses both files. The test fails in any of these cases:
  - the backend file lists `streamlit` or contains a `-r` include;
  - a non-Streamlit package from `requirements.txt` is missing from the backend file;
  - the backend file's minimum version for a shared package is lower than the one in `requirements.txt`.
- **Resolution check.** Task 3 runs `pip install --dry-run --ignore-installed --report <file> -r requirements-backend.txt`, which installs nothing, and confirms `streamlit` is not in the resolved set.

- **Reused, nothing new:**
  - `pydantic`: request and response models.
  - `requests`: through the core FX code.
  - `google-genai`: through the core.
  - The standard library: settings, the cache and the limiter. No `pydantic-settings`, `slowapi` or `python-dotenv`.
- **Upgrade risk:** installing FastAPI could upgrade `starlette`. The pins should prevent it, because the installed version already satisfies FastAPI's range. Streamlit is checked after the install by the full suite and an import check.

## Error Handling

See the two tables under `backend/errors.py`. Every error response uses the Error_Body shape and `Content-Type: application/json`. Status and kind are stable, so the frontend can branch on `kind`. The core's messages are shown to the user, because they are already written for beginners and are secret-free.

## Correctness Properties

1. **Costs equal the core.** For any valid `CostRequest`, `response.summary == gs.calculate_costs(usage, users, rate).model_dump()`, with the same `RateInfo` that the response reports.
2. **Golden equivalence.** For every preset and user count in {100, 5,000, 20,000, 100,000} at rate 278.0, the costs `summary` from `/api/costs` and from a preset `/api/audits` equals the golden fixture's `summary`.
3. **No client totals.** Any request containing a field outside the request schema is rejected with 422, and the core is not called.
4. **Unknown stays unknown.** For lines whose price is `null` in `pricing.json`, `gross_cost_usd` is null and status is never `paid`.
5. **No Gemini without need.** Preset audits, costs, health and presets never construct a Gemini client. Gemini audits rejected by validation or rate limits never construct one either.
6. **Secret safety.** With a sentinel key and sentinel text in fake upstream errors, no response body or header and no captured log record contains the sentinel.

Properties 1 and 4 are tested with deterministic, seeded, parametrized inputs (Hypothesis is not installed), following Phase 1's style.

## Testing Strategy

- **Test client.** Every test builds a fresh app with `create_app(Settings(...), clock=fake_clock)`, so limiter and rate-cache state never leak between tests.
- **Shared fixtures** in `tests/api_support.py`:
  - patch `gemini_service.ENV_PATH` to a missing temp file;
  - clear `GEMINI_*` variables, reusing the restore pattern from `tests/compat_support.env_guard` (read-only use, not modified);
  - patch `gemini_service.get_usd_pkr_rate` to return `gs.fallback_rate()`, so no network is used;
  - provide fake Gemini clients reused from `tests/compat_support` (`FakeClient`, `api_error`).
- **Gemini paths**, with a dummy key written to the temp `.env` and `gs.genai.Client` patched to a factory returning `FakeClient`:
  - success;
  - 429 then success (fallback used, notice present, `model_used` is the fallback);
  - 429 twice (429 `quota`, core message);
  - 401 (502 `invalid_key`);
  - network error (502 `network`);
  - unparsed output (502 `bad_output`);
  - missing key (503 `missing_key`, client factory never called).
- **Validation:** both or neither of `preset` and `description`; unknown preset; `users` of 99, 100,001, `true`, `"5000"` and `5000.0`; extra fields `model`, `api_key`, `net_cost_usd`; 0 or 16 usage items; NaN or negative or 1e13 quantity; bad period; description of 14 characters or 4,001 characters (422 `input` from the core).
- **Limits:** a body of 16,385 bytes gives 413, with and without `Content-Length` (streamed). The 61st general request in a window gives 429 with `Retry-After`, and health stays exempt. The 6th Gemini audit gives 429 while preset audits still pass. The window resets after `fake_clock` advances. Tests also cover limiter memory pruning and eviction.
- **Golden:** reads `tests/golden/*.json` read-only and compares summaries (Property 2).
- **Security:** sentinel tests (Property 6) over every endpoint and error path, including a forced 500 by patching `gs.calculate_costs` to raise `RuntimeError(sentinel)`; 422 bodies without input echoes; no CORS headers by default; exact-origin CORS when configured.
- **Guards** (`tests/test_backend_guards.py`): AST scans show the core imports no `fastapi`, `starlette`, `uvicorn` or `backend`, and the backend imports no `streamlit` or `app`. A subprocess imports `backend.main` and confirms `streamlit` is not loaded.
- **Regression:** the full suite after every task, compared with the Baseline by test name; golden fixture hashes unchanged; protected-file diff empty.

## Steering changes (proposed, not applied, need separate approval)

**`.kiro/steering/structure.md`**, in the tree after the `spec2cloud/` block:

```
  backend/             FastAPI HTTP layer over gemini_service (no business logic)
    main.py            app factory, middleware, routes
    config.py          limits and CORS settings from the environment
    schemas.py         API request and response models
    routes.py          /api/health, /api/presets, /api/audits, /api/costs
    services.py        calls into the core, cached USD to PKR rate
    limits.py          body-size limit and in-memory rate limiter
    errors.py          core errors to HTTP status codes, safe error bodies
  requirements-backend.txt  backend-only dependencies (core packages, FastAPI, Uvicorn; no Streamlit)
```

- **Replace this rule:** "Exactly four application files plus the `spec2cloud/` core package; ask before adding a module outside these."
- **With:** "Exactly four application files plus the `spec2cloud/` core package and the `backend/` API package; ask before adding a module outside these."
- **Add this rule:** "`backend/` reaches the core only through `gemini_service` and never imports `streamlit` or `app`. `spec2cloud/` never imports `fastapi`, `starlette`, `uvicorn` or `backend`. `tests/test_backend_guards.py` enforces this."

**`.kiro/steering/tech-stack.md`**:
- **Under "Stack", add:** "- Backend (Phase 2, `requirements-backend.txt`): FastAPI 0.165.x and Uvicorn 0.54–0.55. Tests use FastAPI's `TestClient`, which needs the already-installed `httpx`."
- **Under "File responsibilities", add:** "- `backend/`: FastAPI HTTP layer: validation, limits, error mapping and JSON only. All pricing, FX and Gemini logic stays in `spec2cloud/`, reached through `gemini_service`."
- **Under "Exchange rate", add:** "The API caches `get_usd_pkr_rate()` for 3,600 s per process in `backend/services.py` (Streamlit keeps `@st.cache_data(ttl=3600)`)."
- **Under "Commands", add:**
  - "- API: `python -m uvicorn backend.main:app --port 8000` (background process only)"
  - "- Install backend only: `python -m pip install -r requirements-backend.txt` (no Streamlit). Both apps: `python -m pip install -r requirements.txt -r requirements-backend.txt`."
  - "- `requirements-backend.txt` repeats the core packages from `requirements.txt` (with `pydantic>=2.9` for FastAPI); change both files together. `tests/test_backend_guards.py` checks they agree."

> **As applied, and a correction pending approval:** the wording above was approved and applied on 2026-11-30, with a Supported/Installed/Latest table replacing the old Stack lines. The user later chose `pydantic>=2.14,<3` and a separate `requirements-backend-dev.txt` for `httpx`. The steering text then still said `>=2.9` and listed no dev file. The user approved a four-part correction, which was applied on 2026-11-30: the Pydantic and httpx table rows, the "Both apps" command and the `pydantic` note in `tech-stack.md`, and a `requirements-backend-dev.txt` line in the `structure.md` tree.

**`.kiro/steering/security.md`**, add:
- "- The API reads `GEMINI_API_KEY` only on the server and never accepts a key, a model ID, a price, a rate or a total from a client."
- "- CORS stays closed unless `S2C_CORS_ORIGINS` lists exact origins; never use `*`."

`product.md`, `workflow.md`, `vibe-rules.md` and `design.md` (steering) need no change.

## Risks

- **Dependency install** could change `starlette` and break Streamlit. Mitigation: pinned ranges that the installed `starlette 1.8.0` already satisfies, plus a full-suite and Streamlit import check right after installing, before writing backend code.
- **Threadpool exhaustion.** Gemini calls block for up to 90 s, and the default threadpool has 40 slots. The Gemini limit of 5 per minute per client keeps this unlikely for a demo.
- **Patch semantics.** The backend calls `gs.<name>` at call time. Patching re-exported names other than the five façade definitions affects only the backend's view, which is the same limitation documented in Phase 1.
- **The 10 known `test_app.py` failures** remain. This phase neither fixes nor worsens them.
- **Spec drift.** `app.py`'s UI wording (hero labels, "Generated by …") stays in Streamlit. Phase 3 must reproduce it in React from `source`, `model_used`, `used_fallback` and `coverage`.

## Out of scope and future improvements

- **Out of scope:** React and TypeScript, authentication, databases, deployment configuration, changes to `pricing.json` or the core, Streamlit removal.
- **Future (optional):**
  - `POST /api/exports` returning `to_markdown()` for the `cloud-audit.md` download;
  - a baseline delta field for the slider;
  - a shared rate limiter (Redis or a gateway);
  - request IDs in error bodies;
  - a lockfile;
  - a CORS origin for the React dev server;
  - a Dockerfile.
