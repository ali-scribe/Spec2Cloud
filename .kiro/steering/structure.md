---
inclusion: always
---
# Structure

```
Spec2Cloud/
  app.py               Streamlit UI
  gemini_service.py    compatibility façade over spec2cloud/ (imported by app.py and tests)
  spec2cloud/          core package, no Streamlit dependency
    schemas.py         Pydantic models and validators
    pricing.py         pricing.json access and cost calculation
    mermaid.py         diagram validation and safe fallback
    export.py          money formatting and cloud-audit.md
    presets.py         the three offline presets
    fx.py              USD to PKR rate and labelled fallback
    settings.py        model IDs, input limits, environment reading
    gemini.py          prompt, Gemini call, fallback, error messages
  backend/             FastAPI HTTP layer over gemini_service (no business logic)
    main.py            app factory, middleware, routes
    config.py          limits and CORS settings from the environment
    schemas.py         API request and response models
    routes.py          /api/health, /api/presets, /api/audits, /api/costs
    services.py        calls into the core, cached USD to PKR rate
    limits.py          body-size limit and in-memory rate limiter
    errors.py          core errors to HTTP status codes, safe error bodies
  pricing.json         prices and free allowances
  requirements.txt     runtime dependencies only
  requirements-backend.txt  backend-only dependencies (core packages, FastAPI, Uvicorn; no Streamlit)
  requirements-backend-dev.txt  test-only dependencies (httpx for FastAPI's TestClient)
  frontend/            React + TypeScript web app (Vite); talks only to /api, no business logic
    src/api/           typed API client and contract types
    src/pages/         Landing, Planner
    src/components/    layout, ui, planner, results
    src/hooks/         data and state hooks
    src/lib/           formatting, labels, error texts (presentation only)
    tests/e2e/         Playwright tests with captured API fixtures
  tests/               pytest tests for pricing math and fallbacks
  .kiro/               steering, specs, hooks, agents
  PROGRESS.md          status, updated by the Stop hook
```

## Rules
- Exactly four application files plus the `spec2cloud/` core package, the `backend/` API package and the `frontend/` web app; ask before adding a module or top-level folder outside these. Reason: small surface, fast reviews.
- `spec2cloud/` never imports `streamlit`, `app` or `gemini_service`. `tests/test_package_guards.py` enforces this.
- `backend/` reaches the core only through `gemini_service` and never imports `streamlit` or `app`. `spec2cloud/` never imports `fastapi`, `starlette`, `uvicorn` or `backend`. `tests/test_backend_guards.py` enforces this.
- `frontend/` calls only `/api/*` and never computes prices, totals or exchange rates; Python code never imports from `frontend/`.
- Tests go in `tests/test_*.py`, named after the function they check.
- Python: `snake_case` functions, `PascalCase` Pydantic models, type hints on public functions.
- Pricing keys in `pricing.json` and Gemini output use `snake_case` (for example `cloud_run_requests`).
- Constants such as the three offline presets sit at the top of the file that uses them.
