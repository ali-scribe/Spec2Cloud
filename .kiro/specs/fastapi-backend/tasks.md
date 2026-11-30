# Implementation Plan: fastapi-backend

## Overview

Build the `backend/` FastAPI layer in small steps. Each step adds one concern with its tests and leaves Streamlit and the full Phase 1 suite passing. There are two approval gates before any backend code exists: the steering wording (task 2) and the dependency install (task 3).

Commands run from the repo root with the system Python: `python -m pytest`. Ruff and Hypothesis are not installed and must not be installed. The contents of `.env` are never read or printed. Nothing is committed or pushed without explicit approval.

**Baseline:** 1,454 passed, 10 failed, 0 skipped at commit `2209aed`. The 10 known failures are all in `tests/test_app.py`:
- `test_preset_click_shows_full_offline_audit[Campus Carpool FYP]`, `[Lahore Food Rescue]` and `[E-Commerce MVP]`
- `test_severity_tags_use_words`
- `test_exact_model_attribution_with_fallback`
- `test_model_attribution_without_fallback`
- `test_controls_are_rendered_disabled_when_busy`
- `test_failure_marks_previous_result_as_stale`
- `test_stale_flag_clears_after_a_new_success`
- `test_theme_never_touches_session_state_across_interactions`

**Checkpoint criteria (used by every checkpoint):**
- (a) Every Baseline pass still passes, compared by test name.
- (b) The only failures are the 10 known ones.
- (c) Every new `tests/test_api_*.py` and `tests/test_backend_guards.py` test passes, with 0 skipped.
- (d) The golden fixture hashes match the Phase 1 record.
- (e) `git diff --stat 2209aed --` over the Protected_Files is empty. Steering files are the only allowed exception, and only after task 2 is approved.
- (f) `git status --short` shows only the files the tasks so far intended.

If any criterion fails, stop, report, and fix the backend. Never change the core, the tests or the fixtures to make it pass.

## Tasks

- [x] 1. Preflight
  - [x] 1.1 Record the repository state and the Baseline
    - Run `git status --short`, `git log --oneline -1` and the full suite with `--junitxml`, and save pass/fail names to a scratch file outside the repo. Hash `tests/golden/*`.
    - Acceptance: HEAD is `2209aed` or a descendant with only spec files changed. The suite shows 1,454 passed and the 10 known failures. If unrelated changes exist, stop and ask.
    - _Requirements: 1.6, 10.4, 10.5_

- [x] 2. Steering approval gate (no code)
  - [x] 2.1 Present the proposed steering wording from design.md and wait for approval
    - The wording covers `structure.md`, `tech-stack.md` and `security.md`.
    - When approved, apply exactly the approved wording, then show the diff.
    - Acceptance: the user approved it explicitly. The steering diff matches the approved text, and no other file changed. If the user does not approve, stop: `backend/` cannot be created under the current `structure.md` rule.
    - _Requirements: 11.1, 11.2_

- [x] 3. Dependencies (approval gate for installing)
  - [x] 3.1 Create the standalone `requirements-backend.txt`
    - Use the contents in design.md: the comment header, `google-genai>=1.0`, `pydantic>=2.14,<3`, `requests>=2.31`, `fastapi>=0.165,<0.166` and `uvicorn>=0.54,<0.56`. It has no `-r` include and no Streamlit.
    - Also create `requirements-backend-dev.txt`: `-r requirements-backend.txt` and `httpx>=0.28,<1`.
    - Acceptance: the backend file lists exactly these five packages, the dev file adds only `httpx`, and `requirements.txt` is unchanged.
    - _Requirements: 9.1, 9.2_
  - [x] 3.2 Ask for approval, then check resolution and install
    - First run three dry-runs, which install nothing. Resolve `requirements-backend.txt` and `requirements-backend-dev.txt` from scratch (`--ignore-installed`), and resolve `requirements-backend-dev.txt` against the current environment. Report every resolved package and confirm `streamlit` is absent and that the current-environment run upgrades nothing.
    - Then, only after explicit approval, install into the current development environment, which already has Streamlit, with `python -m pip install -r requirements-backend-dev.txt`.
    - Report the installed versions of `fastapi`, `starlette`, `uvicorn`, `pydantic`, `httpx`, `google-genai`, `requests` and `streamlit`.
    - Acceptance:
      - The dry run resolves without `streamlit`.
      - FastAPI 0.165.x is installed.
      - `starlette` still satisfies `>=1.6.0`, and if its version changed, the change is reported.
      - The Streamlit version is unchanged.
      - `python -c "import fastapi, uvicorn, streamlit"` succeeds.
    - _Requirements: 9.2b, 9.3_
  - [x] 3.3 Checkpoint: the suite still matches the Baseline after the install
    - Run the full suite and apply criteria (a), (b), (d), (e) and (f). No backend code exists yet.
    - _Requirements: 9.4, 1.7, 10.4_

- [x] 4. Package skeleton, configuration and guards
  - [x] 4.1 Create `backend/__init__.py` and `backend/config.py`
    - `__init__.py` holds a docstring only.
    - `config.py` defines `Settings` and `settings_from_env()` with the defaults in design.md. Invalid values raise `ValueError` naming only the variable.
    - Acceptance: `python -c "import backend.config"` works. The defaults are 16,384 bytes, 60 requests, 5 audits, a 60 s window, no proxy trust, no CORS and a 3,600 s FX cache.
    - _Requirements: 1.1, 7.5_
  - [x] 4.2 Create `backend/main.py` with `create_app()` and `app`, and `backend/routes.py` with `GET /api/health` only
    - Acceptance: `python -c "import backend.main"` loads no `streamlit`, which a subprocess check confirms.
    - _Requirements: 1.1, 2.1, 2.2, 2.3_
  - [x] 4.3 Write `tests/api_support.py` and `tests/test_backend_guards.py`
    - `api_support.py` holds the app factory fixture, env and `.env` isolation, the fake rate and re-exported fake Gemini helpers.
    - The guards check that the core does not import `fastapi`, `starlette`, `uvicorn` or `backend`; that the backend does not import `streamlit` or `app`; and that importing `backend.main` in a subprocess does not load `streamlit`.
    - A requirements-drift guard parses `requirements.txt` and `requirements-backend.txt`. It fails if the backend file lists `streamlit` or has a `-r` include. It also fails if it omits a non-Streamlit package from `requirements.txt` or sets a lower minimum version for one.
    - Acceptance: the guard tests pass. A temporary violating file makes them fail, and it is removed afterwards. The drift guard is shown to fail on a temporary edited copy of the backend file, never on the real files.
    - _Requirements: 1.2, 1.3, 9.2a, 10.1, 10.3_
  - [x] 4.4 Write `tests/test_api_health.py`
    - Check: 200 and the exact shape. `gemini_configured` is false with no key, and true with a dummy key in a temp `.env`, where the key text appears nowhere in the body. No Gemini client and no FX call are made, which spies confirm.
    - Acceptance: all health tests pass.
    - _Requirements: 2.1, 2.2, 2.3, 8.3_
  - [x] 4.5 Checkpoint: apply criteria (a) to (f)
    - _Requirements: 10.4_

- [x] 5. Error handling and schemas
  - [x] 5.1 Create `backend/errors.py`
    - It holds the `AuditError`-kind-to-status table, the `AuditError` handler, the validation handler (no input echo), the 404 and 405 handlers and the generic 500 handler. Register them in `create_app`.
    - Acceptance: a unit test covers every row of both error tables, by status and kind. The 500 body is the fixed message, and the log record holds only the exception type and path.
    - _Requirements: 4.9, 8.4, 8.5_
  - [x] 5.2 Create `backend/schemas.py`
    - It holds `AuditRequest`, `UsageIn` (a subclass of the core `UsageItem`), `CostRequest` and the response models from design.md.
    - Acceptance: model-level unit tests cover the exactly-one rule, the preset allow-list, strict `users` bounds (99, 100, 100,000, 100,001, `true`, `"5000"`, `5000.0`), rejection of extra fields at every level, 0 and 16 usage items, and quantity NaN, -1 and 1e13. `UsageIn` keeps the core's trimming behavior, which is checked against `gs.UsageItem` for the same input.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 5.1, 5.2, 5.3_
  - [x] 5.3 Checkpoint: apply criteria (a) to (f)
    - _Requirements: 10.4_

- [x] 6. Request limits
  - [x] 6.1 Create `backend/limits.py` with `BodySizeLimitMiddleware`, `RateLimiter` (injectable clock, lock, pruning, `max_keys` eviction) and `client_key()`
    - Wire the body limit and the general rate-limit middleware into `create_app`. `/api/health` is exempt from rate limiting.
    - Acceptance: `python -c "import backend.main"` works, and the guard tests still pass.
    - _Requirements: 7.1, 7.2, 7.5_
  - [x] 6.2 Write `tests/test_api_limits.py`
    - Body cap:
      - 16,384 bytes is accepted and 16,385 bytes gives 413, both with `Content-Length` and streamed without it.
      - A 413 never reaches the route, which a spy confirms.
    - General limit:
      - The 61st request in a window gives 429 `rate_limited` with an integer `Retry-After` header.
      - Health requests are never limited.
      - Advancing the fake clock past the window allows requests again.
    - The limiter unit tests cover pruning and eviction beyond `max_keys`.
    - Custom limits set through `Settings` are respected.
    - With proxy trust off, `X-Forwarded-For` is ignored; with it on, the header is used.
    - Acceptance: all limit tests pass.
    - _Requirements: 7.1, 7.2, 7.4, 7.5_
  - [x] 6.3 Checkpoint A: apply criteria (a) to (f)
    - _Requirements: 10.4_

- [x] 7. Cached exchange rate and the costs builder
  - [x] 7.1 Add `RateCache` and `build_costs()` to `backend/services.py`
    - Acceptance: unit tests with a fake clock and a spy on `gs.get_usd_pkr_rate` show:
      - one call per 3,600 s;
      - a refresh after expiry;
      - the cached fallback keeps `live` false and its label;
      - concurrent `get()` calls from threads trigger one fetch;
      - `build_costs` equals `gs.calculate_costs(usage, users, rate.rate)` plus `gs.service_coverage` for the same input.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 5.4, 5.6_
  - [x] 7.2 Checkpoint: apply criteria (a) to (f)
    - _Requirements: 10.4_

- [x] 8. Presets endpoint
  - [x] 8.1 Add `GET /api/presets`
    - Write `tests/test_api_presets.py`. It checks the exact names, order, descriptions and `sample_label` against `gs`. No Gemini client or FX call is made. The general rate limit applies.
    - Acceptance: all presets tests pass.
    - _Requirements: 3.1, 3.2, 3.3_

- [x] 9. Costs endpoint
  - [x] 9.1 Add `POST /api/costs`
    - Acceptance: a valid request returns the `CostResult` shape.
    - _Requirements: 5.1, 5.4, 5.6, 5.7_
  - [x] 9.2 Write `tests/test_api_costs.py`
    - Validation: every 422 case from 5.2 through the HTTP layer, with no `calculate_costs` call (spy). Client totals are rejected (`net_cost_usd`, `lines`, `rate_pkr`, `gross_known_usd`).
    - Unknown pricing keys are dropped and listed.
    - Unknown prices are null, never 0.
    - Golden equivalence: for 3 presets × 4 user counts at rate 278.0, the summary equals `tests/golden/*.json` `summary`.
    - Seeded equivalence: 100 seeds of random valid usage give a response summary equal to `gs.calculate_costs`.
    - No Gemini client is constructed.
    - Acceptance: all costs tests pass.
    - _Requirements: 5.2, 5.3, 5.4, 5.5, 5.7, 5.8, 5.9, 10.2_
  - [x] 9.3 Checkpoint B: apply criteria (a) to (f)
    - _Requirements: 10.4_

- [x] 10. Audits endpoint, preset path
  - [x] 10.1 Add `POST /api/audits` handling `preset` only (description requests return 501 until task 11)
    - Acceptance: a preset request returns `source` `"sample"`, `sample_label`, `model_used` null and `used_fallback` false. The audit equals `gs.get_preset(name).model_dump()` except `mermaid_diagram`, which is replaced by the safe output of `gs.validate_mermaid`. The response also carries `diagram`, `highest_severity` and `costs`.
    - _Requirements: 4.5, 4.8_
  - [x] 10.2 Write the preset part of `tests/test_api_audits.py`
    - Check:
      - the exactly-one rule, the unknown preset name (422 listing the allowed names) and strict `users`;
      - extra fields (`model`, `api_key`, totals) are rejected;
      - golden equivalence of `costs.summary` for 3 presets × 4 user counts;
      - no Gemini client is constructed;
      - preset audits do not use the Gemini rate bucket.
    - Acceptance: all preset audit tests pass.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 5.8, 7.3_

- [x] 11. Audits endpoint, Gemini path
  - [x] 11.1 Add the description path
    - It checks the Gemini bucket after validation and before the call, then calls `gs.generate_audit(description)` with no other arguments. `AuditError`s go to `errors.py`. Remove the temporary 501.
    - Acceptance: a spy shows `generate_audit` was called with exactly one positional argument.
    - _Requirements: 4.6, 4.7, 4.10, 7.3, 8.1, 8.2_
  - [x] 11.2 Write the Gemini part of `tests/test_api_audits.py`
    - Setup: a dummy key in a temp `.env`, and `gs.genai.Client` patched to return `FakeClient`.
    - Cases:
      - success (200, `source` `"gemini"`, exact `model_used`);
      - 429 then success (`used_fallback` true, the fallback model, the core notice);
      - 429 twice (429 `quota`, core message);
      - 401 (502 `invalid_key`), `ConnectionError` (502 `network`) and unparsed output (502 `bad_output`);
      - a description of 14 or 4,001 characters (422 `input`, no client);
      - missing key (503 `missing_key`, client factory never called);
      - the server models are used (`GEMINI_MODEL` from the temp `.env` is the first model called);
      - the 6th Gemini audit in a window gives 429 `rate_limited` with no client call, while preset audits still pass.
    - Acceptance: all Gemini audit tests pass.
    - _Requirements: 4.6, 4.7, 4.9, 4.10, 7.3, 7.4, 8.1, 8.2, 10.2_
  - [x] 11.3 Checkpoint C: apply criteria (a) to (f)
    - _Requirements: 10.4_

- [x] 12. Security sweep
  - [x] 12.1 Write `tests/test_api_security.py`
    - Use one sentinel string as the dummy key in a temp `.env` and inside every fake upstream error message.
    - Test every endpoint and every error path (422, 413, 429 from both buckets, 500 forced by patching `gs.calculate_costs` to raise `RuntimeError(sentinel)`, and 502/503 from the core).
    - For each, assert that the sentinel, `Traceback`, `.env` contents, and the repo path appear in no response body, header or `caplog` record.
    - Also check:
      - 422 bodies contain no submitted values;
      - there are no CORS headers by default;
      - with `S2C_CORS_ORIGINS` set to one origin, only that origin is allowed, a different origin gets no CORS header, and `*` is never sent.
    - Acceptance: all security tests pass.
    - _Requirements: 8.1, 8.3, 8.4, 8.5, 8.6, 10.2_
  - [x] 12.2 Checkpoint: apply criteria (a) to (f)
    - _Requirements: 10.4_

- [x] 13. Manual smoke run (background only)
  - [x] 13.1 Start the API as a background process with `python -m uvicorn backend.main:app --port 8000`
    - Request `GET /api/health`, `GET /api/presets`, a preset `POST /api/audits` and `POST /api/costs`. Do not call Gemini or use a real key. Then stop the process.
    - Acceptance: the responses have the documented shapes, and the process is stopped and listed as stopped. Streamlit is optionally started as a background process to confirm it still loads, then stopped.
    - _Requirements: 1.1, 1.7_

- [x] 14. Documentation and final verification
  - [x] 14.1 Add a short "Run the API" section to `README.md`
    - It covers installing `requirements-backend.txt`, the Uvicorn command, the four endpoints, the environment variables and the rate-limit caveat. No other README section changes.
    - Acceptance: `git diff README.md` shows only the new section. `git diff --check` is clean.
    - _Requirements: 11.3_
  - [x] 14.2 Final checkpoint
    - Run the full suite and compare with the Baseline by test name. Report the new test count per file. Check the golden hashes, the protected-file diff (empty apart from the approved steering files) and `git status`.
    - Acceptance: criteria (a) to (f) hold.
    - _Requirements: 1.6, 1.7, 10.4, 10.5_
  - [x] 14.3 Final report, with no commit
    - Report the files created and modified, the API contracts as built, the installed versions, any deviations from design.md, and the open risks. Ask before committing.
    - _Requirements: 11.4_

## Optional future improvements (not part of Phase 2)

These are listed so the scope is explicit. None is started without separate approval.
- `POST /api/exports` returning `gs.to_markdown(...)` for the `cloud-audit.md` download.
- A baseline-delta field so the frontend can show "vs 5,000 users" without a second call.
- A shared rate limiter (Redis or gateway) for multi-worker deployments.
- Request IDs in error bodies and logs.
- A dependency lockfile.
- A CORS origin for the Phase 3 React dev server.
- A Dockerfile.

## Task Dependency Graph

Sequential: each task starts only after the previous checkpoint passes. Tasks 2 and 3.2 are approval gates.

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["3.1"] },
    { "id": 3, "tasks": ["3.2"] },
    { "id": 4, "tasks": ["3.3"] },
    { "id": 5, "tasks": ["4.1"] },
    { "id": 6, "tasks": ["4.2"] },
    { "id": 7, "tasks": ["4.3", "4.4"] },
    { "id": 8, "tasks": ["4.5"] },
    { "id": 9, "tasks": ["5.1", "5.2"] },
    { "id": 10, "tasks": ["5.3"] },
    { "id": 11, "tasks": ["6.1"] },
    { "id": 12, "tasks": ["6.2"] },
    { "id": 13, "tasks": ["6.3"] },
    { "id": 14, "tasks": ["7.1"] },
    { "id": 15, "tasks": ["7.2"] },
    { "id": 16, "tasks": ["8.1"] },
    { "id": 17, "tasks": ["9.1"] },
    { "id": 18, "tasks": ["9.2"] },
    { "id": 19, "tasks": ["9.3"] },
    { "id": 20, "tasks": ["10.1"] },
    { "id": 21, "tasks": ["10.2"] },
    { "id": 22, "tasks": ["11.1"] },
    { "id": 23, "tasks": ["11.2"] },
    { "id": 24, "tasks": ["11.3"] },
    { "id": 25, "tasks": ["12.1"] },
    { "id": 26, "tasks": ["12.2"] },
    { "id": 27, "tasks": ["13.1"] },
    { "id": 28, "tasks": ["14.1"] },
    { "id": 29, "tasks": ["14.2"] },
    { "id": 30, "tasks": ["14.3"] }
  ]
}
```

## Notes

- Each implementation task touches at most three files plus tests, following `vibe-rules.md`.
- The backend never calls `spec2cloud` modules directly. It uses `gemini_service` attributes at call time, so existing monkeypatching works for API tests too.
- No existing file in `tests/`, no fixture, no core module, `app.py`, `gemini_service.py`, `pricing.json` or `requirements.txt` is edited in any task.
- Implementation does not start until the user approves this task list.
