# API fixtures

Captured responses from the Spec2Cloud FastAPI backend (Phase 2, commit fa5f85d), captured on 2026-11-30. `src/api/contract.test.ts` uses them as contract tests, and the Playwright tests use them as route fixtures. None of them were written by hand. `manifest.json` lists every file with its status and error kind.

Each file has this shape: `{capture: {method, note}, request: {method, path, body}, response: {status, headers, body}}`. Only the `content-type`, `retry-after` and `allow` headers are kept. In the two 413 fixtures, `request.body` is `null` and `request.body_note` describes the oversized body that was sent.

## `deterministic/`
These were captured with FastAPI's `TestClient` on `backend.main.create_app()`, inside one Python process. The core was isolated the same way `tests/api_support.py` isolates it:

- `gemini_service.ENV_PATH` pointed at a missing temp file, or at a temp `.env` holding a dummy key. The project `.env` was never read.
- `GEMINI_*` variables were cleared.
- The exchange rate was `gemini_service.fallback_rate()`: 278.0, labelled "fallback, not live".

Preset audits and repricing are real core output. At capture time, their `costs.summary` values were checked against `tests/golden/*.json` and matched: all three presets at 5,000 and 20,000 users, and Campus Carpool repricing at 100 and 100,000.

Gemini paths use `tests/compat_support.FakeClient`. Every Gemini fixture says this in its note:

- `audit-gemini-success`, `audit-gemini-fallback`: the fake client returned the Campus Carpool preset audit. The model names are the core defaults. **This is not real Gemini output.**
- `audit-gemini-invalid-diagram` (captured 2026-12-04 for task 13.1): the fake client returned the same audit with a `mermaid_diagram` that uses a dotted arrow, so the core replaced it with `FALLBACK_DIAGRAM` and added a notice. `diagram.valid` is `true`, because the service re-validates the replacement (`backend/services.py`); the replacement shows only in `notices`. **This is not real Gemini output.**
- `error-429-quota`, `error-503-model-unavailable`, `error-502-*`, `error-500-unknown`: the fake client raised the error named in the file. The status, kind and message come from the real backend error mapping.
- `error-500-internal-error`: `gemini_service.calculate_costs` was forced to raise, as in `tests/test_api_security.py`.
- `error-429-rate-limited`: the audit limit was set to 1 per minute. This fixture is the second Gemini audit.

## `live/`
These were captured from a real server started with `python -m uvicorn backend.main:app --port 8000`. The server was stopped afterwards.

Only requests that cannot reach Gemini were sent: health, presets, a preset audit, repricing, validation errors, a too-short description, an oversized body and an unknown path. No description of 15 characters or more was sent.

The exchange rate in `live/` is whatever `open.er-api.com` returned at capture time. The contract tests compare `live/` with `deterministic/` after removing the rate-dependent fields.

## Sanitising
At capture time, and again in the contract tests, every file was checked for API key patterns (`AIza`, `GEMINI_API_KEY=`, the dummy keys), file-system paths and stack traces. None were found.

The `missing_key` and `invalid_key` messages name the `GEMINI_API_KEY` variable. These are the backend's fixed messages and contain no key value.

## Refreshing
Refresh these files only together with a reviewed backend contract change. Re-export `src/api/openapi.snapshot.json` from `create_app().openapi()` (JSON, sorted keys, indent 2), recapture both folders with the method above, then run `npm run test`.
