# Implementation Plan: react-frontend

## Overview

Build `frontend/` in small, reviewable steps. Each step ends with a frontend check and a Python regression check. Approval gates come first: steering and root configuration (task 2), then dependency installation (task 3). Nothing in `backend/`, `spec2cloud/`, `gemini_service.py`, `app.py`, `pricing.json`, `requirements*.txt` or the existing `tests/` changes in any task.

Commands run from the repo root unless they say `frontend/`. Long-running servers (Uvicorn, Vite, Playwright's web server) run only as background processes. The contents of `.env` are never read or printed. Nothing is committed or pushed without explicit approval.

**Python_Baseline (Phase 2, commit `fa5f85d`):** 1,790 passed, 10 failed, 0 skipped. The 10 failures are the known `tests/test_app.py` ones. All 94 golden tests pass, and the 25 golden fixture hashes are unchanged.

**Frontend check (F):** run in `frontend/`. `npm run typecheck`, `npm run lint`, `npm run test` and `npm run build` all succeed with 0 errors. From task 10 on, `npm run test:e2e` also succeeds.

**Python check (P):**
- The full suite equals the Python_Baseline by test name.
- The golden hashes are unchanged.
- `git diff --stat fa5f85d -- app.py gemini_service.py spec2cloud backend pricing.json requirements.txt requirements-backend.txt requirements-backend-dev.txt .streamlit <tracked tests>` is empty.
- `git status --short` shows only the intended files.

If a check fails, stop, report, and fix the frontend. Never change the backend, the core, tests or fixtures to make it pass.

## Tasks

- [x] 1. Preflight
  - [x] 1.1 Record the repository and environment state
    - Record `git log -1`, `git status --short` and the Node/npm versions. Run the full Python suite with `--junitxml` and save the results by test name outside the repo. Hash `tests/golden/*`.
    - Acceptance: HEAD is `fa5f85d` or a descendant with only spec changes. The suite equals the Python_Baseline. No `frontend/` exists.
    - _Requirements: 1.2, 1.3_

- [x] 2. Approval gate: steering and root configuration (no code)
  - [x] 2.1 Present the exact steering wording from design.md, then apply only the approved wording
    - The decisions D1–D10 are already approved (2026-11-30). This task covers the wording for `structure.md`, `tech-stack.md`, the narrow `workflow.md` Tests line (D8) and the new `frontend-design.md` (D8). `vibe-rules.md` stays unchanged (option A: this task list is the plan for each task). The approved `security.md` line is added with the user's wording.
    - Acceptance:
      - every steering edit matches the approved text exactly;
      - the untouched parts of `workflow.md` (Mode, Terminal, Explanations, Time, Stop points) are byte-identical;
      - `git diff --check` is clean;
      - no other file changes.
    - _Requirements: 12.1_
  - [x] 2.2 Apply the approved root configuration (D7)
    - Add `node_modules/`, `frontend/dist/`, `frontend/test-results/` and `frontend/playwright-report/` to `.gitignore`, plus `pytest.ini` with `[pytest]` and `testpaths = tests`, or follow the alternative the user chooses.
    - Acceptance: `python -m pytest -q` collects exactly the same tests as before (compared with the task 1 `--collect-only` list) and equals the Python_Baseline.
    - _Requirements: 1.1, 1.3, 11.5_
  - [x] 2.3 Checkpoint: run P with the new `pytest.ini`
    - Acceptance: the collected test IDs equal the task 1 list, and P passes.
    - _Requirements: 1.3_

- [x] 3. Approval gate: dependencies
  - [x] 3.1 Create `frontend/package.json` with the exact dependency list and `~` ranges from design.md, and the scripts `dev`, `build`, `preview`, `typecheck`, `lint`, `test`, `test:e2e` and `check`, `"private": true`, `"type": "module"` and `"engines": {"node": ">=24.15"}`
    - Acceptance: the file lists only the approved packages, and no install has run yet.
    - _Requirements: 12.2_
  - [x] 3.2 Ask for approval, then run `npm install` in `frontend/` and `npx playwright install chromium` (D9)
    - Report the installed versions, `npm audit --omit=dev` results and the lockfile.
    - Acceptance:
      - the installed versions match the approved ranges;
      - `npm ls` shows no peer-dependency errors;
      - `node_modules/` and the browser cache are git-ignored;
      - `package-lock.json` exists.
    - _Requirements: 12.2_
  - [x] 3.3 Checkpoint: run P
    - Acceptance: pytest collects nothing from `frontend/`, and P passes.
    - _Requirements: 1.3, 11.5_

- [x] 4. Project skeleton and tooling
  - [x] 4.1 Add the Vite, TypeScript, ESLint and Tailwind configuration and the app entry point
    - Files: `index.html`, `vite.config.ts` (the `/api` proxy to `http://127.0.0.1:8000` for both `server` and `preview`, Vitest with jsdom), `tsconfig*.json` (strict), `eslint.config.js` (banning `dangerouslySetInnerHTML` outside `DiagramView`), `src/main.tsx`, `src/App.tsx` with the three routes and placeholder pages, `src/styles/index.css` with the design tokens, and `src/test/setup.ts`.
    - Acceptance: `npm run build` produces `dist/`, `npm run dev` serves `/` (checked in the background, then stopped), and a smoke test renders `App`.
    - _Requirements: 1.1, 11.1_
  - [x] 4.2 Write a design-token contrast test
    - It checks text and control pairs against 4.5:1 and UI boundaries against 3:1, in both themes.
    - Acceptance: the test passes with the token values from design.md.
    - Correction after review (approved): added `border-strong` (dark `#667c78`, light `#75899e`, same hue as `border`) for interactive control boundaries, at least 3:1 on page, surface and surface-2 in both themes. `border` stays decorative. Controls on surface-2 use `border-strong`, because dark primary is only 2.63:1 there. `typecheck` now also checks `tsconfig.node.json`, and `build` runs `npm run typecheck` before `vite build`.
    - _Requirements: 9.1_
  - [x] 4.3 Checkpoint: run F and P
    - _Requirements: 1.2, 1.3_

- [x] 5. API types, client and contract test
  - Done 2026-11-30, uncommitted. Deviations from design.md, all approved in the Task 5 prompt or awaiting review:
    - The reprice function is named `calculateCosts`, not `repriceCosts`.
    - TS type names follow the OpenAPI component names (for example `CloudAuditResponse`, not `CloudAudit`).
    - The extra files `errors.ts`, `guards.ts` and `index.ts` were added.
    - A bare 502, 503 or 504 with no Error_Body becomes the new client kind `backend_unavailable`, not `unexpected`.
    - Gemini fixtures come from the real core run with `tests/compat_support.FakeClient`, so there is still no Gemini call.
    - `live/` fixtures were also captured from uvicorn, for paths that never reach Gemini.
  - [x] 5.1 Add `src/api/types.ts`, `src/api/client.ts` and `src/api/endpoints.ts` as specified in design.md
    - Acceptance: unit tests pass for:
      - Error_Body parsing;
      - a non-JSON error, which becomes `unexpected`;
      - `Retry-After`;
      - abort, which is silent;
      - a `fetch` rejection, which becomes `client_network`;
      - exact request bodies (no extra fields);
      - `Content-Type: application/json` and `credentials: "omit"`.
    - _Requirements: 3.4, 3.7, 7.1, 7.6, 10.5_
  - [x] 5.2 Export `src/api/openapi.snapshot.json` with the read-only Python command in design.md, and add the contract test
    - Acceptance:
      - every TypeScript property exists in the snapshot with the right optionality;
      - users bounds are 100 and 100,000;
      - `extra` fields are forbidden (`additionalProperties: false`) in the request schemas;
      - backend files are unchanged.
    - _Requirements: 1.4_
  - [x] 5.3 Capture real API fixtures into `frontend/tests/e2e/fixtures/`
    - Use the backend in-process through FastAPI's `TestClient`, with `gemini_service.ENV_PATH` pointed at a missing temp file (so `.env` is never read), `GEMINI_*` cleared, the exchange rate patched to the labelled 278 fallback, and no Gemini call. Capture:
      - the three presets at 5,000 and 20,000 users;
      - one `/api/costs` response;
      - error bodies for 422 `validation_error`, 422 `input`, 413, 429 `rate_limited`, 503 `missing_key` and 500.

      Gemini-shaped success and fallback fixtures reuse preset audits with `source`, `model_used`, `used_fallback` and `notices` set as the core would.
    - The script runs from a temporary file and is not added to `tests/`.
    - Acceptance: the fixtures validate against `types.ts` in a Vitest test, and nothing in `backend/` or `tests/` changes.
    - _Requirements: 1.4, 1.5_
  - [x] 5.4 Checkpoint: run F and P
    - _Requirements: 1.2, 1.3_

- [x] 6. Presentation logic
  - Done 2026-11-30, uncommitted. Deviations awaiting review:
    - The `labels.ts` rules are split by topic: `costs.ts` (summary label, line status, partial notice), `model.ts` (attribution) and `comparison.ts` (delta). `severity.ts`, `audit.ts` and `index.ts` were added, as the Task 6 prompt suggested.
    - Money and quantities are rounded half-even on the exact binary value before `Intl` adds grouping, because `Intl` alone rounds 2.675 to 2.68 while Python gives 2.67. The PKR, USD and line texts match Python on all 12 `tests/golden` cases.
    - The delta also carries a percentage (null for a Rs. 0 baseline) and refuses to compare results with different exchange rates or a baseline that is not for 5,000 users.
    - Error titles and recovery actions are new UI copy; Streamlit has no equivalents.
  - [x] 6.1 Add `src/lib/format.ts`, `labels.ts`, `errors.ts` and `limits.ts`
    - Acceptance: unit tests pass for:
      - half-even PKR rounding, compared to the Python `f"{v:,.0f}"` outputs in the fixtures;
      - the `formatUsd` thresholds;
      - every summary-label branch, with the exact Streamlit strings;
      - the four line-status texts;
      - attribution with and without fallback, and a blank model;
      - delta text (increase, decrease, no change);
      - a title and recovery action for each error kind.
    - _Requirements: 4.1, 4.3, 4.4, 4.7, 4.8, 6.6, 7.2–7.7_
  - [x] 6.2 Checkpoint: run F and P
    - _Requirements: 1.3_

- [ ] 7. Layout, theme and landing page
  - [ ] 7.1 Add the AppShell (header, nav, API status, theme toggle, footer with pricing source and disclaimers), the LiveRegion and the UI primitives
    - Acceptance:
      - the theme follows `prefers-color-scheme`, the toggle persists only the theme, and nothing else is written to storage (tested);
      - the skip link and landmarks are present.
    - _Requirements: 9.1, 9.3, 9.5, 10.7_
  - [ ] 7.2 Add the LandingPage (hero with value proposition, Start planning, value props, preset showcase from `/api/presets`, how it works)
    - Acceptance (component tests):
      - the presets render with the sample label;
      - a presets failure shows the non-blocking notice;
      - no number appears that is not in a fixture;
      - "Start planning" goes to `/plan`, and a preset card goes to `/plan?preset=…`.
    - _Requirements: 2.1–2.4_
  - [ ] 7.3 Checkpoint: run F and P
    - _Requirements: 1.3_

- [ ] 8. Planner input
  - [ ] 8.1 Add the PlannerForm (PresetPicker, DescriptionField, UsersControl, Generate) and the `useHealth`, `usePresets` and `usePlanner` hooks
    - Acceptance (component tests):
      - Generate is enabled only for 15–4,000 trimmed characters;
      - a preset sends `{preset, users}` and a description sends `{description, users}`;
      - users is a whole number from 100 to 100,000 in steps of 100, with a typed-input alternative;
      - inputs are disabled while loading, and loading is announced;
      - Generate is disabled with an explanation when `gemini_configured` is false;
      - an invalid `?preset` value is ignored.
    - _Requirements: 3.1–3.7, 9.4_
  - [ ] 8.2 Checkpoint: run F and P
    - _Requirements: 1.3_

- [ ] 9. Results dashboard
  - [ ] 9.1 Add the ResultsView, ResultHeader, CostSummary, CostTable, FreeTierPath, RiskList, HiddenCostTraps and ComponentList
    - Acceptance (component tests using the real fixtures for all three presets and the Gemini-shaped fixtures):
      - attribution and notices;
      - the hero figure and the label rules;
      - the four key figures;
      - the partial-estimate notice for Lahore Food Rescue;
      - every line status in words;
      - null costs shown as "unknown", never 0;
      - the free-tier steps and their disclaimer;
      - three risks with words and a "Fix:" line;
      - hidden traps built only from API fields;
      - hostile strings in notes, dropped keys and risks rendered literally.
    - _Requirements: 4.1–4.12, 10.2, 10.3_
  - [ ] 9.2 Add the ArchitecturePanel and DiagramView with a lazy Mermaid import
    - Mermaid does not render in jsdom, so component tests mock the dynamic import. A real render is verified in the task 10.2 end-to-end tests (Chromium).
    - Acceptance:
      - Mermaid is not in the landing-page chunk (checked in the build output);
      - the config is strict with HTML labels off;
      - the text alternative is always present and linked as the description;
      - "Diagram simplified for safety." is shown when `valid` is false;
      - a render failure (mocked) shows the text and a notice.
    - _Requirements: 5.1–5.6, 9.1_
  - [ ] 9.3 Add the error, empty and stale states (ErrorPanel, EmptyState, the stale banner, and the "Clear previous result" and "Load an offline sample" actions)
    - Acceptance (component tests):
      - each error kind in Requirement 7 shows the right message and actions;
      - `rate_limited` counts down from `Retry-After` and then re-enables the action;
      - stale handling keeps the previous result;
      - the empty state shows no numbers.
    - _Requirements: 7.1–7.9_
  - [ ] 9.4 Checkpoint: run F and P
    - _Requirements: 1.3_

- [ ] 10. Repricing
  - [ ] 10.1 Add `useDebouncedValue` and `useReprice`, and wire the UsersControl on the results page
    - Acceptance (tests with fake timers and a fetch mock):
      - one `/api/costs` call 400 ms after the last change;
      - superseded requests are aborted, and the latest wins;
      - only `{usage, users}` is sent, with `usage` byte-identical to `audit.usage`;
      - `/api/audits` is never called;
      - the previous figures stay visible and are marked updating;
      - on failure, the last good figures are marked as not matching;
      - the baseline delta is fetched at most once per result and never for a 5,000-user result (D3);
      - an increase is not styled as positive.
    - _Requirements: 6.1–6.7_
  - [ ] 10.2 Add the Playwright configuration and the end-to-end tests with mocked `/api/**` routes
    - The tests cover:
      - landing → planner;
      - preset result;
      - repricing (one request per settled value);
      - a Gemini success with fallback notice;
      - missing key;
      - 429 countdown;
      - quota with offline recovery;
      - `client_network`;
      - a 360 px layout with no page-level horizontal scroll;
      - the diagram renders as SVG with real Mermaid in Chromium, and a forced render failure shows the text fallback.
    - Acceptance: `npm run test:e2e` passes in Chromium. The Vite web server is started and stopped by Playwright, and no real API or Gemini call is made.
    - _Requirements: 8.1–8.3, 11.3_
  - [ ] 10.3 Checkpoint: run F (including end-to-end) and P
    - _Requirements: 1.3_

- [ ] 11. Accessibility
  - [ ] 11.1 Add axe checks (`@axe-core/playwright`) for landing, planner (empty and error) and results, plus keyboard-only end-to-end paths (preset flow and repricing by keyboard)
    - Acceptance: no serious or critical violations, every interactive element is reachable and operable by keyboard, focus moves to the error heading on error, and reduced motion disables transitions.
    - _Requirements: 9.1–9.6_
  - [ ] 11.2 Checkpoint: run F and P
    - _Requirements: 1.3_

- [ ] 12. Security sweep
  - [ ] 12.1 Add tests:
    - a lint test that `dangerouslySetInnerHTML` appears only in `DiagramView`;
    - a build scan of `dist/` for the names `GEMINI_API_KEY` and `S2C_` and the Google key pattern `AIza[0-9A-Za-z_-]{35}` (it never reads `.env`);
    - a check that the only `VITE_` variable used is `VITE_API_BASE_URL`;
    - a check that no request contains fields beyond the documented ones (end-to-end request assertions);
    - a check that no storage is written except the theme.
    - Acceptance: all security tests pass.
    - _Requirements: 10.1–10.7_
  - [ ] 12.2 Checkpoint: run F and P
    - _Requirements: 1.3_

- [ ] 13. Integration smoke test and CSP verification (background processes only)
  - [ ] 13.1 Start Uvicorn and `vite preview` (serving the production build with the `/api` proxy) in the background
    - Open landing, then a preset result, then reprice (no Gemini call). Run the optional `@live` Playwright smoke test. Serve the build with the candidate CSP header and record any violations. Stop both processes.
    - Acceptance:
      - the real backend responses render;
      - the minimal working CSP is documented, including whether Mermaid needs `style-src 'unsafe-inline'` (and that no `unsafe-eval` is needed);
      - both processes are stopped and the ports are free.
    - _Requirements: 1.4, 10.6, 11.4_

- [ ] 14. Documentation and final verification
  - [ ] 14.1 Make the two approved README changes: a "Run the web app" section (dev, build, test and deployment notes) and a minimal `frontend/` entry in the existing project-structure section. Update `PROGRESS.md`.
    - Acceptance: the README diff contains only those two changes, and `git diff --check` is clean.
    - _Requirements: 12.3_
  - [ ] 14.2 Final checkpoint: run F (including end-to-end) and P
    - Report the frontend test counts per file, the bundle sizes (main chunk and lazy Mermaid chunk), the Python results by test name, the golden hashes and `git status`.
    - Acceptance: every check passes.
    - _Requirements: 1.2, 1.3, 11.1–11.5_
  - [ ] 14.3 Final report, with no commit
    - _Requirements: 12.4_

## Optional future improvements (not part of Phase 3)

These are listed so the scope is explicit, and need separate approval:
- **`cloud-audit.md` download:** needs a new backend endpoint (D4).
- **Shareable or persisted results:** would need storage (D5).
- **Custom SVG diagram renderer:** an alternative to Mermaid (D1).
- **Deploying to a real host:** Caddy/nginx configuration and a Dockerfile.
- **Internationalisation:** Urdu UI text.
- **Visual regression screenshots.**

## Task Dependency Graph

Sequential: each task starts only after the previous checkpoint passes. Tasks 2 and 3.2 are approval gates.

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2"] },
    { "id": 3, "tasks": ["2.3"] },
    { "id": 4, "tasks": ["3.1"] },
    { "id": 5, "tasks": ["3.2"] },
    { "id": 6, "tasks": ["3.3"] },
    { "id": 7, "tasks": ["4.1"] },
    { "id": 8, "tasks": ["4.2"] },
    { "id": 9, "tasks": ["4.3"] },
    { "id": 10, "tasks": ["5.1"] },
    { "id": 11, "tasks": ["5.2", "5.3"] },
    { "id": 12, "tasks": ["5.4"] },
    { "id": 13, "tasks": ["6.1"] },
    { "id": 14, "tasks": ["6.2"] },
    { "id": 15, "tasks": ["7.1"] },
    { "id": 16, "tasks": ["7.2"] },
    { "id": 17, "tasks": ["7.3"] },
    { "id": 18, "tasks": ["8.1"] },
    { "id": 19, "tasks": ["8.2"] },
    { "id": 20, "tasks": ["9.1"] },
    { "id": 21, "tasks": ["9.2"] },
    { "id": 22, "tasks": ["9.3"] },
    { "id": 23, "tasks": ["9.4"] },
    { "id": 24, "tasks": ["10.1"] },
    { "id": 25, "tasks": ["10.2"] },
    { "id": 26, "tasks": ["10.3"] },
    { "id": 27, "tasks": ["11.1"] },
    { "id": 28, "tasks": ["11.2"] },
    { "id": 29, "tasks": ["12.1"] },
    { "id": 30, "tasks": ["12.2"] },
    { "id": 31, "tasks": ["13.1"] },
    { "id": 32, "tasks": ["14.1"] },
    { "id": 33, "tasks": ["14.2"] },
    { "id": 34, "tasks": ["14.3"] }
  ]
}
```

## Notes

- Each implementation task touches one concern and its tests. The number of files per task is larger than three because each component comes with its own test file, and approving this task list approves that.
- Fixture numbers always come from the real backend. No number is typed by hand into a fixture or a component.
- The decisions D1–D10 were approved on 2026-11-30. Each later task still starts only after the user reviews the previous one.
