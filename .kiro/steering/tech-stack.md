---
inclusion: always
---
# Tech stack

## Stack
"Supported" is what the requirements files allow. "Installed" is what the development machine had on 2026-11-30 (system Python; there is no `.venv`). "Latest" is the newest release on PyPI on 2026-11-30. Code must work across the supported range, not only on the installed version.

| Package | Supported | Installed | Latest |
|---|---|---|---|
| Python | 3.11+ | 3.12.10 | |
| Streamlit (`requirements.txt`) | `>=1.59` (needed for `st.mermaid_chart`) | 1.66.0 | 1.67.0 |
| `google-genai` | `>=1.0` | 3.0.0 | 3.6.1 |
| Pydantic | `>=2.0`; backend `>=2.14,<3` | 2.14.1 | 2.14.4 |
| Requests | `>=2.31` | 2.34.2 | 2.34.2 |
| FastAPI (`requirements-backend.txt`) | `>=0.165,<0.166` | not installed | 0.165.0 |
| Uvicorn (`requirements-backend.txt`) | `>=0.54,<0.56` | 0.54.0 (pulled in by Streamlit) | 0.55.0 |
| pytest (dev only) | | 9.1.1 | 9.2.0 |
| httpx (dev only, for FastAPI's `TestClient`) | `>=0.28,<1` (`requirements-backend-dev.txt`) | 0.28.1 (pulled in by `groq`, an unrelated package; not declared by this project) | 0.29.0 |
| ruff (dev only) | | not installed | |

- Use `from google import genai`. Never `google.generativeai`: it is deprecated.
- Backend (Phase 2, `requirements-backend.txt`): FastAPI 0.165.x and Uvicorn 0.54–0.55. Tests use FastAPI's `TestClient`, which needs the already-installed `httpx`.
- Frontend (Phase 3, `frontend/package.json`): React 19.3, React Router 8.5, Vite 8.4, Tailwind CSS 4.3, TypeScript 6.0 (not 7: typescript-eslint supports <6.1), Mermaid 12.4 (lazy-loaded). Tests: Vitest 5, React Testing Library 16, Playwright 1.65 with axe. Node 24.15+ (jsdom needs ^24.15).
- Do not add other packages without asking. Reason: a 2.5-hour solo build cannot absorb dependency problems.

## File responsibilities
- `app.py`: Streamlit UI, presets, KPIs, diagram, cost view, risks. No pricing math here.
- `gemini_service.py`: compatibility façade over `spec2cloud/`. It re-exports the core package API and keeps the monkeypatch-sensitive settings and generation entry points (`ENV_PATH`, `load_env_file`, `get_models`, `get_api_key`, `generate_audit`) as real definitions. No UI code, no business logic of its own.
- `spec2cloud/`: core logic (Pydantic models, prompt, Gemini call, fallback, validation, presets, export). No UI code.
- `pricing.json`: only source of prices and free allowances. `null` = unverified = show "unknown", never 0.
- Pricing math lives in plain Python functions in `spec2cloud/pricing.py` so tests can import them.
- `backend/`: FastAPI HTTP layer: validation, limits, error mapping and JSON only. All pricing, FX and Gemini logic stays in `spec2cloud/`, reached through `gemini_service`.
- `frontend/`: presentation only. Renders API JSON, formats numbers, applies the Streamlit wording rules; never calculates prices or conversions.

## Gemini rules
- `client.models.generate_content(...)` with `response_mime_type="application/json"` and `response_schema=<Pydantic model>`; read `response.parsed`. No regex JSON extraction.
- Models come from env (`GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`). Never invent model IDs. Listed on the official models page (checked 2026-11-29): `gemini-4-hydrogen` (primary), `gemini-3.5-flash-lite` (fallback, Stable). Not yet called live; task 1 checks with the API key if one exists.
- Fall back to the second model once, only on 429 or model-unavailable. Limits are per project and vary by model, so a model-specific limit may clear on the fallback, but a project-wide limit (spend limit, outage, bad key) hits both. Say so in the error message.
- Gemini picks services and usage amounts. Python looks up prices and does all arithmetic. Unknown pricing keys are dropped and listed.

## Mermaid
- Render with `st.mermaid_chart()` only. Gemini output is limited to simple `graph TD`, max 15 nodes, labels stripped of quotes and brackets. Invalid diagram means show the safe fallback diagram.
- In React, render only `diagram.mermaid` from `/api/audits` with `securityLevel: "strict"`, lazy-loaded, with `diagram.text` as the accessible alternative, or with the strict-grammar SVG explorer parsing the same string; never as HTML.

## Exchange rate
- `https://open.er-api.com/v6/latest/USD`, `@st.cache_data(ttl=3600)`, use `rates.PKR` only if the result is "success" and positive. Else 278.0, labelled "fallback, not live".
- The API caches `get_usd_pkr_rate()` for 3,600 s per process in `backend/services.py` (Streamlit keeps `@st.cache_data(ttl=3600)`).

## Commands (venv at `.venv`)
- Run: `.\.venv\Scripts\streamlit run app.py`
- Test: `.\.venv\Scripts\python -m pytest -q`
- Lint and format: `.\.venv\Scripts\ruff check --fix . ; .\.venv\Scripts\ruff format .`
- Build: none. Streamlit runs from source.
- API: `python -m uvicorn backend.main:app --port 8000` (background process only).
- Install backend only: `python -m pip install -r requirements-backend.txt` (no Streamlit). Both apps: `python -m pip install -r requirements.txt -r requirements-backend-dev.txt`.
- `requirements-backend.txt` repeats the core packages from `requirements.txt` (with `pydantic>=2.14,<3`); change both files together. `tests/test_backend_guards.py` checks they agree.
- Web app: `cd frontend; npm ci; npm run dev` (background only); checks: `npm run check`; e2e: `npm run test:e2e`.
