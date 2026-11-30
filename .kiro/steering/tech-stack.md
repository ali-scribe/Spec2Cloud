---
inclusion: always
---
# Tech stack

## Stack (installed in .venv, checked 2026-11-29)
- Python 3.12 (3.11+ required), Streamlit 1.67.0 (needs >= 1.59 for `st.mermaid_chart`).
- `google-genai` 3.6.1 (`from google import genai`). Never `google.generativeai`: it is deprecated.
- Pydantic 2.x, Requests. Dev only (not in requirements.txt): ruff, pytest.
- Do not add other packages without asking. Reason: a 2.5-hour solo build cannot absorb dependency problems.

## File responsibilities
- `app.py`: Streamlit UI, presets, KPIs, diagram, cost view, risks. No pricing math here.
- `gemini_service.py`: compatibility façade over `spec2cloud/`. It re-exports the core package API and keeps the monkeypatch-sensitive settings and generation entry points (`ENV_PATH`, `load_env_file`, `get_models`, `get_api_key`, `generate_audit`) as real definitions. No UI code, no business logic of its own.
- `spec2cloud/`: core logic (Pydantic models, prompt, Gemini call, fallback, validation, presets, export). No UI code.
- `pricing.json`: only source of prices and free allowances. `null` = unverified = show "unknown", never 0.
- Pricing math lives in plain Python functions in `spec2cloud/pricing.py` so tests can import them.

## Gemini rules
- `client.models.generate_content(...)` with `response_mime_type="application/json"` and `response_schema=<Pydantic model>`; read `response.parsed`. No regex JSON extraction.
- Models come from env (`GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`). Never invent model IDs. Listed on the official models page (checked 2026-11-29): `gemini-4-hydrogen` (primary), `gemini-3.5-flash-lite` (fallback, Stable). Not yet called live; task 1 checks with the API key if one exists.
- Fall back to the second model once, only on 429 or model-unavailable. Limits are per project and vary by model, so a model-specific limit may clear on the fallback, but a project-wide limit (spend limit, outage, bad key) hits both. Say so in the error message.
- Gemini picks services and usage amounts. Python looks up prices and does all arithmetic. Unknown pricing keys are dropped and listed.

## Mermaid
- Render with `st.mermaid_chart()` only. Gemini output is limited to simple `graph TD`, max 15 nodes, labels stripped of quotes and brackets. Invalid diagram means show the safe fallback diagram.

## Exchange rate
- `https://open.er-api.com/v6/latest/USD`, `@st.cache_data(ttl=3600)`, use `rates.PKR` only if the result is "success" and positive. Else 278.0, labelled "fallback, not live".

## Commands (venv at `.venv`)
- Run: `.\.venv\Scripts\streamlit run app.py`
- Test: `.\.venv\Scripts\python -m pytest -q`
- Lint and format: `.\.venv\Scripts\ruff check --fix . ; .\.venv\Scripts\ruff format .`
- Build: none. Streamlit runs from source.
