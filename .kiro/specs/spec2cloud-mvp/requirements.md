# Spec2Cloud MVP: Requirements

## Goal
A Streamlit app that turns an app description into a cloud architecture, a USD/PKR monthly estimate, a free-tier path and three risks. Planning only; nothing is deployed.

## User stories
1. As a student, I describe my project and get a cloud architecture diagram I can understand.
2. As a student on a tight budget, I see the estimated monthly cost in USD and PKR, before and after free allowances, and can change the number of monthly users.
3. As a student, I see a free-tier path with its conditions, regions and limits, and the three biggest risks with fixes.
4. As a presenter, I click one of three presets and get a full result with no key and no internet.
5. As a student, I download the result as `cloud-audit.md`.

## Functional requirements
- FR1: Text input (capped length), 3 preset buttons ("Campus Carpool FYP", "Lahore Food Rescue", "E-Commerce MVP"), model select, Generate button. Optional `.md`/`.txt` upload only if time remains.
- FR2: Gemini (`google-genai`) returns a Pydantic `CloudAuditResponse` via `response_schema`; read `response.parsed`.
- FR3: Mermaid `graph TD` has backticks and a leading `mermaid` word stripped, is validated (node cap, sanitised labels) and rendered with `st.mermaid_chart`; invalid means fallback diagram.
- FR4: Gemini outputs services and usage quantities only. Python looks up `pricing.json`, normalises units (daily to monthly), applies free allowances, sums totals. Unknown pricing keys are dropped and listed.
- FR5: A price of `null` shows "unknown" and the total shows "at least X, some prices unknown". Never zero. Every dashboard number comes from Python and `pricing.json`; Stitch sample values are illustrative only.
- FR6: USD and PKR via open.er-api.com, cached 3600 s; fallback 278.0 labelled "fallback, not live".
- FR7: "Monthly users" slider (100 to 100,000, step 500) rescales usage and recalculates.
- FR8: Free-tier path states eligibility, regions, quotas, charges beyond limits; never "permanently free".
- FR9: Exactly three warnings with severity and mitigation.
- FR10: Four KPIs: estimated monthly USD, monthly PKR, cost after free allowances, risk count.
- FR11: Models come from `GEMINI_MODEL` and `GEMINI_FALLBACK_MODEL`. On 429 or model-unavailable, try the fallback once. The error explains that limits are per project: a model-specific limit may clear, a project-wide one will not. Other errors (missing or invalid key, bad output, network) show a clear message and a "Load offline sample" button.
- FR12: The three presets exist as local data, work with no key or network, and are labelled "illustrative sample, not Gemini output".
- FR13: `st.download_button` exports the current result as `cloud-audit.md`.

## Non-functional
- Only `app.py`, `gemini_service.py`, `pricing.json`, `requirements.txt`, plus `.streamlit/config.toml` and `tests/`; no extra packages. Phase 1 added the `spec2cloud/` core package behind `gemini_service.py`; the modularization introduced no new third-party dependency.
- No secrets in code or logs. Offline demo loads in under 5 seconds.
- Every figure is labelled verified, illustrative, assumption or unavailable.

## Acceptance criteria
1. `streamlit run app.py` starts; each preset works with no `.env` and no internet.
2. With a valid key, a custom description yields a rendered diagram, costs and three warnings.
3. Cost tests pass: free allowance applied once, daily-to-monthly conversion correct, null price shown as unknown.
4. Simulated 429 triggers one fallback attempt, then the offline option.
5. Missing key shows a friendly message, not a stack trace.
6. `cloud-audit.md` downloads and matches the screen.
7. No dependency beyond `requirements.txt`.
