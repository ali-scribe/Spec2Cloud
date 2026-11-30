# Requirements Document

## Introduction

Phase 2 adds a FastAPI backend in `backend/` that exposes the existing Spec2Cloud core through a small REST API, so a later React + TypeScript frontend can use it. The backend is an HTTP layer only. Every price, total, exchange rate, preset, diagram check and Gemini call comes from the existing core through the `gemini_service` façade. No business logic is rewritten and no pricing calculation changes. The Streamlit app keeps working unchanged. React, authentication and databases are out of scope.

Decisions taken before this spec (user, Phase 2 planning):
- `POST /api/audits` accepts exactly one of `preset` or `description`, plus `users`.
- `POST /api/costs` reprices client-submitted usage without another Gemini call.
- The server alone chooses the Gemini models. The API has an in-memory rate limiter (5 Gemini audits and 60 other requests per client per minute) and a 16 KB request-body cap.
- Backend dependencies go in a separate `requirements-backend.txt`.

## Glossary

- **API**: the FastAPI application in `backend/`.
- **Core**: the `spec2cloud/` package, reached through the `gemini_service` façade.
- **Gemini_Audit**: a `POST /api/audits` request that carries `description` and therefore calls Gemini.
- **Preset_Audit**: a `POST /api/audits` request that carries `preset`; it never calls Gemini.
- **Usage_Item**: one usage line, validated with the core's `UsageItem` model.
- **Cost_Result**: the priced result: the core's `CostSummary`, the `RateInfo` used, and service coverage.
- **Error_Body**: the JSON body of every error response: `{"error": {"kind": str, "message": str, "details": list}}`.
- **Client_IP**: the address in `request.client.host`. Proxy headers are not trusted by default.
- **Baseline**: 1,454 passed, 10 failed, 0 skipped. The 10 failures are the known `tests/test_app.py` failures, recorded by test name in Phase 1.
- **Protected_Files**: `app.py`, `gemini_service.py`, every file in `spec2cloud/`, `pricing.json`, `requirements.txt`, `.streamlit/`, all existing files in `tests/` (including `tests/golden/` and `tests/reference/`), and `.kiro/steering/`.

## Requirements

### Requirement 1: Backend package and isolation

**User Story:** As a maintainer, I want the API in its own package with strict import boundaries, so that the core stays reusable and Streamlit keeps working.

#### Acceptance Criteria

1. THE API SHALL live in a `backend/` package at the repo root and SHALL be importable as `backend.main:app`.
2. THE Core SHALL contain no import of `fastapi`, `starlette`, `uvicorn` or `backend` in any module.
3. THE API SHALL contain no import of `streamlit` or `app`.
4. THE API SHALL reach Core functionality through attributes of the `gemini_service` module, looked up at call time, so that monkeypatching `gemini_service` in tests applies to the API.
5. THE API SHALL contain no pricing arithmetic, currency conversion, preset data, prompt text or Gemini SDK calls of its own.
6. WHILE Phase 2 is implemented, THE Protected_Files SHALL remain unchanged, verified with `git diff --stat` against the Phase 1 commit `2209aed`.
7. THE Streamlit app SHALL still start with `streamlit run app.py` and its tests SHALL keep the Baseline results.

### Requirement 2: Health endpoint

**User Story:** As a frontend or operator, I want a cheap health check, so that I can tell whether the API is up and whether Gemini is configured.

#### Acceptance Criteria

1. WHEN a client sends `GET /api/health`, THE API SHALL respond 200 with `{"status": "ok", "gemini_configured": bool, "pricing_last_verified": str | null}`.
2. THE `gemini_configured` field SHALL be `true` only when `gemini_service.get_api_key()` returns a key, and THE response SHALL NOT contain the key, any part of it, or any model ID.
3. THE health endpoint SHALL NOT call Gemini or the exchange-rate service and SHALL be exempt from rate limiting.

### Requirement 3: Presets endpoint

**User Story:** As a frontend, I want the list of offline presets, so that I can show them as one-click samples.

#### Acceptance Criteria

1. WHEN a client sends `GET /api/presets`, THE API SHALL respond 200 with `{"presets": [{"name": str, "description": str}], "sample_label": str}`.
2. THE presets SHALL be listed in the order of `gemini_service.PRESET_NAMES`, with descriptions from `gemini_service.PRESET_DESCRIPTIONS` and `sample_label` equal to `gemini_service.SAMPLE_LABEL`.
3. THE presets endpoint SHALL NOT call Gemini or any network service.

### Requirement 4: Audits endpoint

**User Story:** As a frontend, I want one endpoint that returns a full plan for a preset or a custom description, so that I can render architecture, costs, free path and risks.

#### Acceptance Criteria

1. THE request body SHALL be a JSON object with exactly one of `preset` (string) or `description` (string), plus optional `users` (integer). IF both or neither of `preset` and `description` are present, THEN THE API SHALL respond 422 with kind `validation_error`.
2. THE request body SHALL reject unknown fields, including `model`, `fallback_model`, `api_key` and any cost or total field, with 422 and kind `validation_error`.
3. THE `users` field SHALL be a strict integer from `MIN_USERS` (100) to `MAX_USERS` (100,000) inclusive, defaulting to `BASELINE_USERS` (5,000). IF `users` is outside that range, a boolean, a float or a string, THEN THE API SHALL respond 422.
4. IF `preset` is not one of `PRESET_NAMES`, THEN THE API SHALL respond 422 with kind `validation_error`. THE message SHALL list the allowed names.
5. WHEN a Preset_Audit is valid, THE API SHALL build the result from `gemini_service.get_preset(name)` without calling Gemini, and SHALL respond 200 with `source` `"sample"`, `sample_label` equal to `SAMPLE_LABEL`, `model_used` null and `used_fallback` false.
6. WHEN a Gemini_Audit is valid, THE API SHALL call `gemini_service.generate_audit(description)` with no client-supplied model, fallback model or API key. Models and key come only from the server environment.
7. WHEN a Gemini_Audit succeeds, THE API SHALL respond 200 with `source` `"gemini"`, the exact `model_used`, `used_fallback` and `notices` returned by the Core, and `sample_label` null.
8. THE success response SHALL contain:
   - `audit`: the `CloudAuditResponse`, with `mermaid_diagram` replaced by the output of `gemini_service.validate_mermaid`;
   - `diagram`: `{"mermaid": str, "valid": bool, "text": list[str]}` from `validate_mermaid` and `diagram_as_text`;
   - `highest_severity` from `gemini_service.highest_severity`;
   - `costs`: a Cost_Result computed server-side for `users` (Requirement 5.6).
9. WHEN the Core raises `AuditError`, THE API SHALL respond with the status in the design's error table and an Error_Body whose `kind` and `message` equal the `AuditError`'s `kind` and `message`.
10. WHILE a Gemini_Audit is rejected by validation or rate limiting, THE API SHALL NOT call Gemini.

### Requirement 5: Costs endpoint

**User Story:** As a frontend, I want to reprice a plan for a new number of users without calling Gemini again, so that the monthly users slider stays fast and free.

#### Acceptance Criteria

1. THE request body SHALL be `{"usage": [Usage_Item, ...], "users": int}`, with 1 to 15 usage items and `users` validated as in Requirement 4.3.
2. EACH usage item SHALL be validated with the Core's `UsageItem` rules (finite, non-negative `baseline_quantity`, `period` of `day` or `month`, trimmed text). It SHALL also have a `baseline_quantity` no greater than 1e12 and no unknown fields.
3. IF any usage item is invalid or the body contains unknown fields (for example `net_cost_usd`, `gross_known_usd`, `lines` or `rate_pkr`), THEN THE API SHALL respond 422 with kind `validation_error` and SHALL NOT price anything.
4. THE API SHALL NOT accept a client-supplied exchange rate, price, free allowance or total. Every Cost_Result value SHALL be calculated by `gemini_service.calculate_costs` from `pricing.json`.
5. WHEN a usage item has a pricing key that is not in `pricing.json`, THE API SHALL keep the Core behavior: the line is dropped and listed in `dropped_keys` and in the notes.
6. THE Cost_Result SHALL be `{"summary": CostSummary, "rate": RateInfo, "coverage": {"priced_services": int, "total_services": int, "unknown_services": list[str]}}`. `summary` comes from `calculate_costs(usage, users=users, rate_pkr=rate.rate)` and `coverage` from `service_coverage(summary)`.
7. THE costs endpoint SHALL NOT call Gemini.
8. FOR each preset and each user count in {100, 5,000, 20,000, 100,000} at a rate of 278.0, THE `summary` returned by `POST /api/costs` and by a Preset_Audit SHALL equal the `summary` in the matching golden fixture in `tests/golden/`.
9. IF a price is unknown, THEN THE `summary` SHALL report that line's cost as null, never as 0, as the Core does today.

### Requirement 6: Exchange rate

**User Story:** As a maintainer, I want the API to reuse the existing exchange-rate logic and its one-hour caching, so that the PKR figures match the Streamlit app.

#### Acceptance Criteria

1. THE API SHALL obtain the rate only from `gemini_service.get_usd_pkr_rate()`, which already returns the labelled 278.0 fallback on any failure.
2. THE API SHALL cache the returned `RateInfo` for 3,600 seconds per process, matching `app.py`'s `@st.cache_data(ttl=3600)` and `pricing.json`'s `exchange_rate.cache_seconds`. The cache SHALL be safe under concurrent requests.
3. THE `rate` in every Cost_Result SHALL be the cached `RateInfo` used for that calculation, so a fallback rate is always labelled "not live".
4. THE automated tests SHALL never call the real exchange-rate service.

### Requirement 7: Request limits and rate limiting

**User Story:** As a maintainer, I want request size and rate limits, so that a public demo cannot exhaust the Gemini quota or the server.

#### Acceptance Criteria

1. IF a request body is larger than 16,384 bytes, by its `Content-Length` or as streamed, THEN THE API SHALL respond 413 with kind `payload_too_large` without parsing the body.
2. THE API SHALL limit each Client_IP to 60 requests per rolling 60 seconds across all `/api/` endpoints except `/api/health`.
3. THE API SHALL additionally limit each Client_IP to 5 Gemini_Audits per rolling 60 seconds. Preset_Audits SHALL NOT count toward this limit.
4. WHEN a limit is exceeded, THE API SHALL respond 429 with kind `rate_limited`, a `Retry-After` header in whole seconds, and no Gemini call.
5. THE limits, the body cap and the proxy-trust setting SHALL be configurable through environment variables, with the defaults above.
6. THE design document SHALL document the in-memory limiter's limitations (single process, reset on restart, not shared between workers, Client_IP behind proxies).

### Requirement 8: Security and secret protection

**User Story:** As a maintainer, I want the API to keep the Gemini key server-side and never leak secrets or internals, so that a public deployment is safe.

#### Acceptance Criteria

1. THE API SHALL read the Gemini key only through `gemini_service.get_api_key()` on the server. It SHALL NOT accept a key from a request and SHALL NOT log it.
2. THE API SHALL use only the server-configured models from `gemini_service.get_models()`.
3. FOR every endpoint and every error path, THE response body and headers SHALL NOT contain the API key, the contents of `.env`, raw upstream error text, stack traces or file paths. This SHALL be verified with a sentinel value placed in a temporary key and in fake upstream errors.
4. WHEN an unexpected exception occurs, THE API SHALL respond 500 with kind `internal_error` and a fixed message. It SHALL log only the exception type and request path.
5. THE 422 Error_Body SHALL list field locations and messages and SHALL NOT echo submitted input values.
6. THE API SHALL send no CORS headers unless origins are listed in `S2C_CORS_ORIGINS`. WHEN origins are listed, only those exact origins and the `GET` and `POST` methods SHALL be allowed.
7. THE API SHALL NOT add authentication or a database.

### Requirement 9: Dependencies

**User Story:** As a maintainer, I want the backend dependencies separate and pinned to tested ranges, so that the Streamlit install is not affected.

#### Acceptance Criteria

1. THE project SHALL add a standalone `requirements-backend.txt` that does not include `requirements.txt` and does not list Streamlit. Its packages SHALL be exactly the core's runtime dependencies (`google-genai>=1.0`, `pydantic>=2.14,<3`, `requests>=2.31`) plus `fastapi>=0.165,<0.166` and `uvicorn>=0.54,<0.56`.
2. THE `requirements.txt` file SHALL remain unchanged.
2a. THE guard tests SHALL fail if `requirements-backend.txt` lists Streamlit or includes another requirements file. They SHALL also fail if it omits a non-Streamlit package from `requirements.txt` or gives it a lower minimum version than `requirements.txt` does.
2b. WHEN the backend dependencies are resolved with `pip install --dry-run --ignore-installed -r requirements-backend.txt`, THE resolved set SHALL NOT contain `streamlit`.
3. THE implementation SHALL install packages only in the dependency task, after user approval, and SHALL report the installed versions of `fastapi`, `starlette`, `uvicorn`, `pydantic` and `httpx`.
4. WHEN the dependencies are installed, THE full test suite SHALL still match the Baseline before any backend code is added.
5. THE tests SHALL use FastAPI's `TestClient`. Its required `httpx` SHALL be declared only in a test file, `requirements-backend-dev.txt` (`-r requirements-backend.txt` plus `httpx>=0.28,<1`), never in `requirements-backend.txt`. No other test dependency SHALL be added.
6. THE dependency ranges SHALL accept the versions installed in the development environment, so that installing the backend adds packages but upgrades none. This SHALL be verified with a pip dry-run against the current environment before installing.

### Requirement 10: Automated tests and regression

**User Story:** As a maintainer, I want the API covered by deterministic tests and the Phase 1 guarantees preserved, so that I can trust the backend.

#### Acceptance Criteria

1. THE new tests SHALL live in new files named `tests/test_api_*.py` and `tests/test_backend_guards.py`. No existing test file, fixture or reference file SHALL change.
2. THE new tests SHALL cover:
   - the health endpoint
   - presets
   - valid Preset_Audits and Gemini_Audits
   - invalid input
   - missing API key
   - Gemini fallback (one model rate-limited, both rate-limited)
   - each error mapping
   - request size limit
   - both rate limits
   - unknown-field rejection
   - golden equivalence
   - secret exposure
   - import guards
3. THE new tests SHALL make no network calls and use no real API key. They SHALL isolate `.env` by patching `gemini_service.ENV_PATH` and drive Gemini with fake clients or by patching `gemini_service.generate_audit`.
4. WHEN the full suite runs after any task, THE Baseline passing tests SHALL all still pass by test name, the only failures SHALL be the 10 known failures, and every new test SHALL pass.
5. THE golden fixtures SHALL remain byte-identical to their Phase 1 hashes.

### Requirement 11: Steering and documentation

**User Story:** As a maintainer, I want the project rules updated for the new backend, but only with my approval, so that steering stays accurate and under my control.

#### Acceptance Criteria

1. THE design document SHALL give the exact proposed wording changes for `.kiro/steering/structure.md`, `.kiro/steering/tech-stack.md` and `.kiro/steering/security.md`.
2. THE implementation SHALL NOT edit any steering file until the user approves that wording separately, and SHALL NOT create `backend/` before that approval, because `structure.md` requires asking before adding a module.
3. WHEN implementation is complete, THE README SHALL gain a short "Run the API" section, and no other README section SHALL change.
4. THE implementation SHALL NOT commit or push without explicit user approval.
