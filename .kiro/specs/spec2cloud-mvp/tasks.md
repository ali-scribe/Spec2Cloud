# Spec2Cloud MVP: Tasks (v2, awaiting approval)

Budget: 90 min of build; the other 60 of the 150 are planning (spent), polish and demo prep. Scope: `requirements.txt`, `pricing.json`, `gemini_service.py`, `app.py`, `.streamlit/config.toml`, `tests/`. No auth, database or extra pages. The app runs after every task.
Per file: `python -m py_compile`, an import check, and (for `app.py`) a `streamlit.testing.v1.AppTest` smoke run. The Pydantic schema smoke test runs as soon as `CloudAuditResponse` exists (task 2), not before.

- [x] 1. Foundation check (5 min)
  - Load `pricing.json`, confirm keys. Models come from `.env.example`: `gemini-4-hydrogen` primary, `gemini-3.5-flash-lite` fallback, both on the official models page. If a key exists, confirm with `client.models.get`; if not, say "docs-verified only".

- [x] 2. `gemini_service.py` schema and pricing logic (20 min) — done: 26 tests pass, py_compile, import, ruff check and format clean; SDK accepts `CloudAuditResponse` as `response_schema` (converts to an OBJECT schema)
  - `from google import genai`; `from google.genai import types`. Never `google.generativeai`.
  - Define `CloudAuditResponse` (project name, summary, `mermaid_diagram`, components, usage items with `pricing_key`, free-tier path, exactly 3 risks, assumptions). Then run the schema smoke test: `model_json_schema()` and one valid and one invalid instance.
  - `strip_mermaid_fences()`, `validate_mermaid()` (`graph TD`, max 15 nodes, safe fallback), `calculate_costs(usage, users, rate)` (baseline usage is for 5,000 users and scales linearly, labelled as an assumption; daily to monthly; free allowance once; `null` = unknown), `to_markdown()`.
  - Tests (`tests/test_gemini_service.py`): pricing, daily vs monthly, unknown price, fence stripping, node cap.

- [x] 3. Presets and Gemini call (15 min) — done: 68 tests pass; live generate_content verified on gemini-4-hydrogen and via real 503 fallback to gemini-3.5-flash-lite. Schema bounds moved to Python validators (Gemini rejected the bounded schema with 400 "too many states").
  - Three local presets as `CloudAuditResponse` data: Campus Carpool FYP, Lahore Food Rescue, E-Commerce MVP. Smoke test: each validates and prices.
  - `generate_audit()` with `types.GenerateContentConfig(response_mime_type="application/json", response_schema=CloudAuditResponse)`, read `response.parsed`. On 429 or model-unavailable, one retry on the fallback; then a friendly error that states the per-project quota limit. Mapped messages for missing key, invalid key, bad output, network.
  - Mocked-client tests: 429 then success, 429 twice, missing key, unparseable output.

- [ ] 4. `.streamlit/config.toml` and `app.py` offline UI (30 min)
  - Theme from design.md (verify each config key against Streamlit 1.67 docs). Left panel, 4 KPIs, "Monthly users" slider with PKR, Mermaid card (`st.mermaid_chart` after stripping), cost chart with "unknown" rows, 3 traps, `st.download_button("cloud-audit.md")`, banner and footer.
  - Exchange rate: `@st.cache_data(ttl=3600)`, validated `rates.PKR`, fallback 278.0 labelled "fallback, not live".
  - Checks: py_compile, `AppTest` loads and each preset renders, then start the app in the background and look at it.

- [ ] 5. Wire Gemini into `app.py` (8 min)
  - Spinner, `st.error` with the friendly message, "Load offline sample" button on any failure. Model select shows only the two configured IDs.
  - Checks: no key, fake key, and a real call if a key exists.

- [ ] 6. Review and rehearsal (12 min)
  - Run the reviewer agent; fix FAIL items only. Run `impeccable critique` once and fix only P0 items. Fill the README demo script. Run pytest and the 45-second flow offline.

Total 90 min. Cut order if late: impeccable critique, extra tests, README polish. Never cut task 4.
