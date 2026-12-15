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
- **No library is approved beyond the packages above.** Any addition passes the adoption gate below first.

## Approved assets (separate from package approvals)
| Asset | Kind | Licence | Approved | Scope | Status |
|---|---|---|---|---|---|
| Estimate Serif: renamed subset of Source Serif 4 (Adobe, https://github.com/adobe-fonts/source-serif) | Font | SIL Open Font License 1.1 | 2026-12-11, by the maintainer (redesign-foundations spec), **conditional**; Stage 1 checks done 2026-12-12 except the box measurement (redesign-type-and-brand spec) | PKR figure and chapter titles only; one subsetted WOFF2 with `tnum` and `lnum`, at most 60 kB, self-hosted; rules in `frontend-design.md` | Added 2026-12-12 as `frontend/public/fonts/estimate-serif-600-latin.woff2` (13,004 bytes, release 4.005R, `tnum` and `lnum` in its own GSUB list, build in redesign-type-and-brand design §8). Licence checked 2026-12-12: the subset is a Modified Version, so the family is "Estimate Serif" and never contains "Source"; licence in `/fonts/OFL.txt`, credit in `THIRD_PARTY_NOTICES.md`. `font-variant-numeric: lining-nums tabular-nums` is set on the PKR figure. Pending: the PKR figure box measurement with and without the font (redesign-type-and-brand design §11). |

An asset approval is not a package approval. A new asset gets its own dated row here, and a package never appears in this table.

## Dependency adoption gate (frontend)
A new npm package (runtime **or dev**), copied third-party source, or bundled asset (font, icon set) is added only after all of these are written in the task and approved by the maintainer, with the date:
1. **Need.** The user-visible problem, and why the project's own code and the web platform (WAAPI, View Transitions, Popover API, `<dialog>`, CSS scroll-driven animation, IntersectionObserver) cannot solve it in one time-boxed prototype. **Time-boxed means half a day of work at most.**
2. **Licence.** OSI-approved (MIT, Apache-2.0, BSD, ISC) for code, SIL OFL for fonts, for the package and every transitive package. No Commons Clause, custom or "non-commercial" terms.
3. **Measured cost.** For code shipped to the browser: the gzip size of the entry chunk and the lazy chunks, reported separately, measured in a scratch folder outside the repository with the exact imports we would use. Catalogue or registry figures are a starting point, not the measurement. The entry chunk grows by at most 10 kB gzip per adoption unless the maintainer approves more. Code used only by the report loads lazily with it. Dev-only packages ship nothing to the browser: report their install size instead. Fonts use the font rule's own budget in `frontend-design.md`.
4. **Footprint.** The number of transitive packages; no high or critical advisories in the package's own dependency tree; a release within the last 12 months; and a pinned `~x.y.z` range. To check advisories, install the package in the scratch folder as a regular dependency and run `npm audit --omit=dev`, so its own tree is audited whether we would use it as a runtime or a dev dependency.
5. **Accessibility.** The keyboard model and screen-reader behaviour checked against WAI-ARIA, and no regression in the axe and keyboard end-to-end tests in both themes.
6. **Motion.** Animations:
   - use the motion tokens in `frontend/src/lib/motion.ts` (`DURATION_MS`, `EASING`, which mirror the `--s2c-dur-*` and `--s2c-ease-*` custom properties in `frontend/src/styles/index.css`) and the helpers in `frontend/src/lib/animate.ts`;
   - animate only `opacity` and `transform` (plus documented exceptions);
   - honour `prefers-reduced-motion`;
   - never loop after settling;
   - never animate a money value through values the API did not send.

   `frontend/src/lib/motion.audit.test.ts` is extended in the same task, so the new mechanism is checked, not ignored.
7. **Honesty and security.** API text rendered as text, no `dangerouslySetInnerHTML` outside `DiagramView.tsx`, no network request to another origin, nothing stored, and it works under `default-src 'self'`.
8. **Exit plan.** What would replace it and which files it touches, so it can be removed in one task.
9. **One at a time.** One adoption per task, so it can be reviewed and reverted on its own.

No registry installer (`npx shadcn …`) and no project initialisation for a registry. Copied source keeps its licence header and is listed in `THIRD_PARTY_NOTICES.md`. Requirement 1.6 of the react-frontend spec and `APPROVED_DEPENDENCIES` in `src/test/dist.test.ts` change in the same task as the adoption.

**Motion (MIT) is a conditional fallback, not approved.** It may be brought to the gate only if:
- a time-boxed `useFlipList` prototype, of half a day at most, built on the helpers in `frontend/src/lib/animate.ts`, **fails**. Failure means that, in a manual check of the line-items table after filtering and after sorting, rows visibly jump, flicker or end in the wrong order in Chromium, Firefox or WebKit; or
- a later approved design needs shared-element transitions between views.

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
