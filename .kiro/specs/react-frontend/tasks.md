# Implementation Plan: react-frontend

## Overview

Build `frontend/` in small, reviewable steps. Each step ends with a frontend check and a Python regression check. Approval gates come first: steering and root configuration (task 2), then dependency installation (task 3). Nothing in `backend/`, `spec2cloud/`, `gemini_service.py`, `app.py`, `pricing.json`, `requirements*.txt` or the existing `tests/` changes in any task.

Commands run from the repo root unless they say `frontend/`. Long-running servers (Uvicorn, Vite, Playwright's web server) run only as background processes. The contents of `.env` are never read or printed. Nothing is committed or pushed without explicit approval.

**Python_Baseline (Phase 2, commit `fa5f85d`):** 1,790 passed, 10 failed, 0 skipped. The 10 failures are the known `tests/test_app.py` ones. All 94 golden tests pass, and the 25 golden fixture hashes are unchanged.

**Frontend check (F):** run in `frontend/`. `npm run typecheck`, `npm run lint`, `npm run test` and `npm run build` all succeed with 0 errors. From task 9.4 on, `npm run test:e2e` also succeeds.

**Python check (P):**
- The full suite equals the Python_Baseline by test name.
- The golden hashes are unchanged.
- `git diff --stat fa5f85d -- app.py gemini_service.py spec2cloud backend pricing.json requirements.txt requirements-backend.txt requirements-backend-dev.txt .streamlit <tracked tests>` is empty.
- `git status --short` shows only the intended files.

If a check fails, stop, report, and fix the frontend. Never change the backend, the core, tests or fixtures to make it pass.

**Checkpoint shorthand "run F and P":** run these separately and report each result.
- F: in `frontend/`, `npm run typecheck`, `npm run lint`, `npm run test` and `npm run build`, each as its own command, all with 0 errors (plus `npm run test:e2e` from task 9.4 on).
- P: from the repo root, the Python baseline. 1,800 collected test IDs (equal to the task 1 list), 1,790 passed, the same 10 known `tests/test_app.py` failures, 0 skipped, 94 golden tests passing, 25 golden hashes unchanged, and the protected files unchanged (`git diff --stat fa5f85d` over them is empty).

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

- [x] 7. Steering alignment, design tokens and motion tokens
  - Replaces the earlier Tasks 7 to 13 (2026-12-01). Tasks 1 to 6 are unchanged. Steering edits need the exact wording approved first (Requirement 12.1); design.md "Steering and rule updates required" is the source.
  - [x] 7.1 Present the exact steering wording, then apply only the approved wording
    - Files: `.kiro/steering/frontend-design.md` (palette table, radius and grid line, 150 ms cap, "no decorative motion", landing "No numbers", Diagram line), `.kiro/steering/tech-stack.md` (React Mermaid line), `.kiro/steering/security.md` (diagram line). `.kiro/steering/design.md` (Streamlit) is not touched.
    - Acceptance:
      - `git diff --stat` lists only those three steering files;
      - `git diff --check` is clean;
      - every other line of the three files is byte-identical;
      - the diagram wording allows only Mermaid strict or the strict-grammar Explorer, both from `diagram.mermaid`, never HTML.
    - _Requirements: 12.1, 13.10_
  - [x] 7.2 Replace the colour, type, spacing, radius, elevation and focus tokens, and rewrite `tokens.test.ts`
    - Files: `frontend/src/styles/index.css` (`--s2c-*` light and dark values from DESIGN-SYSTEM.md section 10, `@theme inline` mapping, Tailwind default palette and shadows still cleared, `shadow-float` only), the class names used by `src/App.tsx` and the three placeholder pages, `frontend/src/styles/tokens.test.ts`.
    - First record the current number of test cases in `tokens.test.ts` and the pairs it checks.
    - Acceptance:
      - the table-driven test checks every Design_System section 10.1 text and background pair at 4.5:1 or more, and every control boundary, chart marker and focus ring pair at 3:1 or more, in light and dark;
      - the six category tokens are checked on their grounds, and `selected` is asserted to be below 3:1 against `surface` (so it must be paired with a 2 px ink rule);
      - no existing pair is removed and no threshold is lowered, and the number of test cases is not lower than the recorded count;
      - a check that `--s2c-radius-control` is 2 px, `--s2c-radius-panel` is 4 px, and that the CSS contains no gradient, `backdrop-filter` or web-font `@font-face`;
      - `npm run build` succeeds and the existing App smoke test passes.
    - _Requirements: 13.1–13.9, 13.11_
  - [x] 7.3 Add motion tokens, `src/lib/motion.ts` and the reduced-motion base rule
    - Files: `frontend/src/styles/index.css` (`--s2c-dur-instant`, `-fast` 120 ms, `-base` 180 ms, `-slow` 260 ms, `-travel` and `-draw` at 400 ms, easing tokens, `--s2c-stagger` 40 ms, and a `@media (prefers-reduced-motion: reduce)` block that sets every duration to 0 ms and stops animations), `frontend/src/lib/motion.ts` (typed constants and `prefersReducedMotion()`), `frontend/src/lib/motion.test.ts`.
    - Acceptance:
      - table-driven test: micro tokens are 100–180 ms, functional 180–300 ms, expressive tokens 300–500 ms;
      - `prefersReducedMotion()` returns the mocked `matchMedia` value for both states;
      - the CSS contains the reduced-motion block, and no `transition-all` and no transition or animation on `width`, `height`, `top` or `left`.
    - _Requirements: 14.1–14.4, 14.7_
  - [x] 7.4 Checkpoint: run F and P
    - _Requirements: 1.2, 1.3_

- [x] 8. Icon set and base UI primitives
  - [x] 8.1 Add the inline SVG `Icon` set and the marker components
    - Files: `frontend/src/components/ui/Icon.tsx`, `CategoryMarker.tsx`, `SeverityMarker.tsx`, `EvidenceMarker.tsx`, each with a `*.test.tsx`.
    - Acceptance (Testing Library):
      - icons use `currentColor`, are `aria-hidden` unless labelled, and no icon library is imported;
      - category shapes: square, cylinder, stacked bars, diamond, shield, circle, and each is followed by its word (Requirement 17.12);
      - severity: filled triangle for HIGH, filled circle for MEDIUM, open triangle for LOW, each followed by its word (Requirement 15.12);
      - evidence: solid square, ring, dashed ring, dashed ring with slash, with the words of Requirement 15.7, for the four `LineStatus` values (table-driven).
    - _Requirements: 13.11, 15.7, 15.12, 17.12, 9.2_
  - [x] 8.2 Add the form and navigation primitives
    - Files: `components/ui/Button.tsx`, `TextButton.tsx`, `Field.tsx` (input and textarea with label, hint, error, character count), `Slider.tsx` (with the number input as a pair), `Select.tsx` (styled native select), `SegmentedControl.tsx`, `Tabs.tsx`, with tests.
    - Acceptance:
      - Field: error text is linked with `aria-describedby`, the count updates;
      - Slider: arrow keys step 100, Page Up and Page Down step 5,000, `aria-valuetext` reads "20,000 users", tick labels at 100, 5,000, 50,000 and 100,000, release fires a commit callback, and the typed field fires commit on Enter;
      - SegmentedControl and Tabs: arrow-key roving focus, `aria-selected` or `aria-checked`, Home and End;
      - every interactive target is at least 24 × 24 px (class assertion) and focus uses the focus token.
    - _Requirements: 6.15, 6.16, 9.1, 9.4, 9.7, 9.9_
  - [x] 8.3 Add the disclosure, overlay and feedback primitives
    - Files: `components/ui/Disclosure.tsx`, `Badge.tsx` (outlined tag), `Tooltip.tsx`, `Popover.tsx`, `Drawer.tsx`, `Dialog.tsx`, `Skeleton.tsx`, `EmptyState.tsx`, `ErrorNote.tsx`, `components/layout/LiveRegion.tsx`, with tests.
    - Acceptance:
      - Disclosure toggles with Enter and Space and sets `aria-expanded`;
      - Tooltip opens on focus and hover, closes with Esc, and its text is also in the reading order (Requirement 9.8);
      - Popover and Drawer close with Esc, return focus to the opener and trap no keyboard;
      - Skeleton keeps its given size; EmptyState shows no digits;
      - ErrorNote uses `role="alert"` only when told it follows a user action, with a 2 px danger rule and a heading that can take focus;
      - LiveRegion is a single polite region that announces a message once.
    - _Requirements: 7.9, 9.3, 9.7, 9.8, 9.10, 14.9_
  - [x] 8.4 Checkpoint: run F and P
    - _Requirements: 1.3_

- [x] 9. App shell, theme and API status
  - [x] 9.1 Add `useTheme` and `ThemeToggle`
    - Files: `frontend/src/hooks/useTheme.ts`, `components/layout/ThemeToggle.tsx`, tests.
    - Acceptance:
      - first load follows mocked `prefers-color-scheme` (light and dark);
      - the toggle sets `data-theme` and writes only the theme choice to storage (a storage spy sees one key, nothing else);
      - no audit, description or key is ever written (Requirement 10.7).
    - _Requirements: 9.5, 10.7, 13.12_
  - [x] 9.2 Add `useHealth`, `AppShell`, `Header`, `Footer` and the skip link
    - Files: `hooks/useHealth.ts`, `components/layout/AppShell.tsx`, `Header.tsx`, `Footer.tsx`, `src/App.tsx`, tests.
    - Acceptance (fetch mock using the captured health shape):
      - landmarks `header`, `nav`, `main`, `footer` exist and the skip link moves focus to `main`;
      - the header shows API status words for ok, Gemini not configured, and unreachable, one `GET /api/health` per app load with an abort on unmount;
      - the footer shows "Estimates only, not a quote", the price-list date when `pricing_last_verified` is present, and "Free tier is not guaranteed";
      - each page has one `h1`.
    - _Requirements: 2.13, 9.1, 9.11, 3.6_
  - [x] 9.3 Add the Playwright configuration and the shell end-to-end test
    - Files: `frontend/playwright.config.ts` (Chromium, Vite web server started and stopped by Playwright, projects for 360 px and 1280 px), `frontend/tests/e2e/shell.spec.ts`, `frontend/tests/e2e/support/routes.ts` (route helper that serves captured fixtures from `tests/e2e/fixtures/`). A health fixture is captured read-only from the real backend the same way as task 5.3 if none exists.
    - Acceptance:
      - `npm run test:e2e` passes in Chromium with no real API or Gemini call;
      - skip link, theme toggle and header status work at both widths;
      - no page-level horizontal scroll at 360 px.
    - _Requirements: 8.1, 11.3_
  - [x] 9.4 Checkpoint: run F (including `npm run test:e2e`) and P
    - _Requirements: 1.3, 11.5_

- [x] 10. Planner input and hooks
  - [x] 10.1 Add `usePresets` and `usePlanner`
    - Files: `hooks/usePresets.ts`, `hooks/usePlanner.ts`, tests.
    - Acceptance (fetch mock, fake timers):
      - reducer states `idle → loading → success | error`;
      - a failure with a previous result sets `stale` and keeps the result;
      - a new `AuditResponse` resets the Revision to 1 and signals a Selection clear;
      - `aborted` is never exposed as an error;
      - request bodies are exactly `{preset, users}` or `{description, users}`.
    - _Requirements: 3.2, 3.4, 3.7, 7.8, 15.3, 18.9_
  - [x] 10.2 Add `PlannerForm`, `PresetPicker`, `DescriptionField` and `UsersControl`
    - Files: `components/planner/*.tsx`, tests.
    - Acceptance (component tests):
      - Generate is enabled only for 15–4,000 trimmed characters, with a live count (`descriptionStatus`);
      - users accepts whole numbers 100–100,000 from `isValidUsers`, an invalid value shows an inline error and sends no request;
      - a preset card sends `{preset, users}` and never calls Gemini;
      - while loading, inputs are disabled, the button reads "Generating..." with `aria-busy`, and "Generating your plan" is announced once;
      - when `gemini_configured` is false, Generate is disabled with the explanation that presets still work.
    - _Requirements: 3.1–3.6, 6.15, 9.4_
  - [x] 10.3 Add `PlannerPage` layout, the `?preset=` deep link and the empty frame
    - Files: `pages/PlannerPage.tsx`, `components/results/TitleBlock.tsx` (empty-frame form only, extended in 11.1), tests.
    - Acceptance:
      - `?preset=<name>` that is in the preset list requests that preset once; an unknown or hostile value is ignored;
      - with no result, the empty Title_Block shows dashes, the sentence "Pick an offline sample or describe your app, then Generate.", and no digit other than inside field names;
      - at 1024 px and above the input panel is 360 px and sticky, below it stacks, and at 768–1023 px it collapses to a one-line summary with "Edit" once a result exists (class and DOM assertions).
    - _Requirements: 3.8, 3.9, 8.2, 8.5_
  - [x] 10.4 Checkpoint: run F and P
    - _Requirements: 1.3_

- [x] 11. Results workspace: title block and sheets S-01, S-04, S-05, S-06
  - [x] 11.1 Add the full `TitleBlock` with revision wording and signature
    - Files: `components/results/TitleBlock.tsx`, `lib/revision.ts` (wording only, no money), tests.
    - Acceptance (table-driven over the three preset fixtures at 5,000 and 20,000 users):
      - 5,000 shows "At 5,000 users (baseline)"; other values show "At 20,000 users · Revision N" with the real numbers;
      - Revision starts at 1 and a new Audit_Result resets it;
      - signature line is "Gemini proposed the architecture. Python priced it." for `source: "gemini"` and "Illustrative sample, not Gemini output. Python priced it." for `source: "sample"`;
      - attribution comes from `attribution()` and a blank `model_used` never renders blank;
      - the price-list date and rate label are shown, and `rate.live` false shows the fallback-rate warning;
      - the words "verified cost", "verified total" and "exact bill" appear nowhere.
    - _Requirements: 4.1, 15.1–15.3, 15.6, 15.8, 15.9_
  - [x] 11.2 Add `ResultsWorkspace` and `SheetSummary` (S-01) with `InfoPopover`
    - Files: `components/results/ResultsWorkspace.tsx`, `SheetSummary.tsx`, `InfoPopover.tsx`, tests.
    - Acceptance (real fixtures, all three presets, Gemini-shaped fixtures):
      - notices render as warnings;
      - the PKR figure, USD secondary text and rate label come from `formatPkr`, `formatUsd`, `formatRate`, character-for-character (table-driven, at least 100 field combinations from fixtures and null cases);
      - every `summaryLabel` branch shows its exact Streamlit text, and the partial-estimate notice names `coverage.unknown_services` (Lahore Food Rescue);
      - the key-figure row has four figures, not equal-weight cards, and each `(i)` popover names the API field and the assumption, closes on Esc and returns focus;
      - a null cost never renders `$0.00` or `Rs. 0` as a value;
      - each sheet has one `h2` with its `S-0N` identifier, in the order of 4.13.
    - _Requirements: 4.1–4.6, 4.13, 15.4, 15.7, 15.10, 15.11_
  - [x] 11.3 Add `SheetFreePath` (S-04), `SheetRisks` (S-05) and `SheetHiddenCosts` (S-06)
    - Files: `components/results/SheetFreePath.tsx`, `SheetRisks.tsx`, `SheetHiddenCosts.tsx`, tests.
    - Acceptance:
      - S-04 shows Alternative, Eligibility, Region and Limits rows per step and ends with "Free allowances are not guaranteed zero-cost hosting. Usage beyond them is billed.";
      - S-05 shows exactly three risks with marker and word, title, explanation and a monospace "Fix:" line, API order by default and `sortRisksBySeverity` after "Sort by severity";
      - S-06 groups unknown lines, dropped keys, notes, assumptions and the fallback-rate warning in Disclosures with counts, built only from API fields;
      - hostile strings (`<img onerror>`, `javascript:`, Markdown) in notes, dropped keys, assumptions and risks render literally and create no element or link.
    - _Requirements: 4.9–4.11, 4.14, 10.2, 10.3, 15.12–15.14_
  - [x] 11.4 Add error, stale and empty states in the planner
    - Files: `components/results/ErrorState.tsx`, `PlannerPage.tsx`, tests.
    - Acceptance (one table-driven case per kind in `errorView`):
      - `input`, `missing_key`, `invalid_key`, `quota`, `model_unavailable`, `network`, `bad_output`, `api_error`, `rate_limited`, `payload_too_large` show the backend message; `client_network`, `backend_unavailable`, `invalid_response` and `unexpected` show the fixed client text;
      - `validation_error` marks the field named by `loc`;
      - `rate_limited` shows `Retry-After` and re-enables the action only after it elapses (fake timers);
      - `missing_key`, `invalid_key`, `quota`, `model_unavailable` offer "Load an offline sample";
      - with no previous result the ErrorNote sits where S-01 would be; with one, the previous result stays, the Title_Block shows "Previous result: the latest request failed", and "Clear previous result" and "Load an offline sample" are offered;
      - focus moves to the error heading, and no stack trace or raw response text is ever shown.
    - _Requirements: 7.1–7.11_
  - [x] 11.5 Add the `SheetIndexRail`
    - Files: `components/layout/SheetIndexRail.tsx`, tests.
    - Acceptance: at 1440 px and above it lists S-01 to S-06 with a status word each and marks the current sheet with `aria-current` (IntersectionObserver mocked); below 1440 px it is not rendered; `scroll-padding-top` is at least the sticky header height.
    - _Requirements: 8.4, 9.12_
  - [x] 11.6 Checkpoint: run F and P
    - _Requirements: 1.3_

- [x] 12. Cost intelligence: composition bar, line items, repricing, baseline
  - [x] 12.1 Add the pure composition model and `CompositionBar`
    - Files: `lib/composition.ts` (drawing ratios from API `net_cost_usd`, grouping, no printed derived numbers), `components/results/CompositionBar.tsx`, tests.
    - Acceptance:
      - table-driven property-style test with a hand-written deterministic generator (at least 100 cases, no new library): widths are monotone in `net_cost_usd`, null lines are always the fixed dashed outline and never a length;
      - three views "Composition", "By line" and "Free vs paid" via SegmentedControl, with the group counts of 16.4;
      - no `%`, no share and no computed subtotal is printed (text scan);
      - all-free case shows only rings plus the 4.4 sentence; it is not a donut or pie;
      - tooltip shows service, item, API amount and status words on hover and focus; Enter or Space selects the line;
      - "Show as table" control and an `aria-describedby` summary sentence are present.
    - _Requirements: 15.5, 16.1–16.9, 9.13, 10.4_
  - [x] 12.2 Add `SheetLineItems` (S-02)
    - Files: `components/results/SheetLineItems.tsx`, tests.
    - Acceptance:
      - native table with the five columns, right-aligned figures, the status words of 4.7, and "unknown" for null costs;
      - filter "All", "Paid", "Within free allowance", "Not priced" with counts; sort by After free tier and by service name with `aria-sort`;
      - row expand shows monthly quantity, allowance, paid quantity, item label and the `audit.usage` assumptions whose `pricing_key` matches;
      - the price-not-verified explanation and the dropped keys sit below the table;
      - below 768 px rows become stacked cards that show all five values;
      - S-06 unknown-line entries link to their S-02 row anchors.
    - _Requirements: 4.7, 4.8, 8.6, 15.14, 16.10–16.15_
  - [x] 12.3 Add `useReprice` and wire the results users control
    - Files: `hooks/useDebouncedValue.ts`, `hooks/useReprice.ts`, `components/planner/UsersControl.tsx` (results wiring), tests.
    - Acceptance (fake timers, fetch mock):
      - states `idle`, `pending`, `recalculating`, `updated`, `failed`;
      - one `POST /api/costs` 400 ms after the last change, immediately on slider release or Enter, superseded requests aborted, latest wins;
      - body is exactly `{usage: audit.usage, users}` and `/api/audits` is never called;
      - pending shows "Showing N users. Will recalculate for M." with dimmed figures; recalculating shows "Recalculating for M users..." and `aria-busy` on S-01 and S-02;
      - on response the figures replace, Revision increases by 1, and "Updated for M users" is announced once;
      - on failure the old figures return to full opacity with "Still showing N users. The recalculation failed: <message>." and "Try again";
      - returning to 5,000 reuses `audit.costs` with no request;
      - no monetary figure changes without a completed response, and an invalid value sends nothing.
    - _Requirements: 6.1–6.5, 6.7–6.16, 15.2_
  - [x] 12.4 Add `useBaseline` and `BulletGraph`
    - Files: `hooks/useBaseline.ts`, `components/results/BulletGraph.tsx`, tests.
    - Acceptance:
      - table-driven over `compareToBaseline()` results: `compared` shows the bar, the 2 px baseline tick, both API values and the delta text below the graph, with `partialNote` when partial; the direction words, `data-direction` and the delta all come from `compareToBaseline()` (the half-even rounded difference), so they always agree;
      - no percentage is calculated or shown: `compareToBaseline()` has no percentage, share or ratio field, and no `%` is rendered;
      - `at_baseline` shows "This is the 5,000-user baseline" and no graph;
      - `missing_baseline` shows "Fetching the 5,000-user baseline..." while one extra `POST /api/costs` at 5,000 runs, at most once per result and never for a 5,000-user result;
      - `rate_mismatch` shows the exact "exchange rate changed" sentence;
      - an increase is neutral ink with a plus sign, never green, and a decrease has a minus sign.
    - _Requirements: 6.6, 19.1–19.7_
  - [x] 12.5 Add `MoneyFigure` with the crossfade
    - Files: `components/results/MoneyFigure.tsx`, tests.
    - Acceptance:
      - on a new API value the DOM holds only the old and the new string during a 180 ms crossfade, never an intermediate value (observed with fake timers and a mutation observer);
      - reduced motion (mocked) swaps instantly;
      - a screen reader gets the new value once through the live region.
    - _Requirements: 6.14, 14.8_
  - [x] 12.6 Checkpoint: run F and P
    - _Requirements: 1.3_

- [x] 13. Architecture explorer
  - [x] 13.1 Add `parseSafeDiagram` with fail-closed tests
    - Files: `lib/diagramGrammar.ts`, `lib/diagramGrammar.test.ts`, and the exported `FALLBACK_DIAGRAM` string copied from a captured fixture (not hand-typed).
    - Acceptance (table-driven, deterministic generator, at least 100 generated valid diagrams):
      - every `diagram.mermaid` in the captured fixtures and the safe fallback diagram parse, and the parsed node and edge sets equal those encoded (round trip);
      - these fail closed with `{ok: false}` and never a partial graph: missing header, extra statements, a label with characters outside `[A-Za-z0-9 ./&+:,_()-]`, 16 nodes, 31 edges, malformed arrows, duplicate or reserved ids (the reserved list is read from `spec2cloud/mermaid.py` first, read-only), and injection-like input (`<script>`, `javascript:`, `click A callback`, `%%{init}`, `A["x"]:::cls`, `A["x"]-->B["y"]` on one line).
    - _Requirements: 17.1, 17.3, 11.6_
  - [x] 13.2 Add `layoutDiagram`
    - Files: `lib/diagramGrammar.ts`, tests.
    - Acceptance: table-driven (at least 100 cases including cycles and isolated nodes): two runs give identical layer, order, x and y; every node appears exactly once; layers follow the longest path from a source; a cycle terminates by first appearance.
    - _Requirements: 17.2_
  - [x] 13.3 Add `DiagramView` (Mermaid, tier A) and `ConnectionList`
    - Files: `components/results/DiagramView.tsx` (the only file allowed to hold the Mermaid SVG insertion, matching the existing ESLint exception and so no config change), `components/architecture/ConnectionList.tsx`, tests. Before wiring `themeVariables`, read the installed `mermaid@12.4.0` typings and use only keys that exist.
    - Acceptance (dynamic import mocked):
      - `initialize` is called with `securityLevel: "strict"`, `startOnLoad: false`, `htmlLabels: false` and nothing else for security;
      - Mermaid is imported only when a diagram is first shown;
      - the input is `diagram.mermaid`, never `audit.mermaid_diagram`;
      - `diagram.valid` false shows "Diagram simplified for safety."; a render error shows "The diagram could not be drawn here. Its connections are listed below." and the list stays visible;
      - `ConnectionList` numbers `diagram.text`, is open by default on first visit and is the `aria-describedby` target;
      - a lint test confirms `dangerouslySetInnerHTML` appears only in `DiagramView.tsx`.
    - _Requirements: 5.1–5.9, 10.2, 10.8_
  - [x] 13.4 Add `DiagramExplorer` (tier B1) rendering and selection
    - Files: `components/architecture/DiagramExplorer.tsx`, tests.
    - Acceptance:
      - nodes are `<g role="button" tabIndex>` with escaped React text labels and `aria-label` of the label plus incoming and outgoing counts; edges are paths;
      - arrow keys move focus in layout order; click, Enter or Space selects, highlights the node and neighbours and dims others to 40%; Esc or activating empty frame clears;
      - the detail shows "Receives from" and "Sends to" with edge labels and the sentence "Diagram labels come from the proposal; see Components for services and costs.";
      - the detail never shows a service, category or cost for a node;
      - hover and focus show a tooltip with the label and connection count.
    - _Requirements: 17.2, 17.4, 17.7, 17.8, 17.10, 17.13, 9.7_
  - [x] 13.5 Add zoom, fallback and the `SheetArchitecture` (S-03) shell
    - Files: `components/architecture/ZoomControls.tsx`, `components/results/SheetArchitecture.tsx`, tests.
    - Acceptance:
      - "+", "−" and "Fit" buttons and keys `+`, `-`, `0` work, and nothing needs drag or pinch;
      - a parse failure, or more than 15 nodes or 30 edges, renders tier A plus `ConnectionList` and the notice, never a partial graph;
      - a skeleton frame of the final aspect ratio shows while loading;
      - at 1024 px and above the frame and component list sit side by side with the connection list in a Disclosure; below 768 px the component list comes first.
    - _Requirements: 17.3, 17.14–17.16, 8.6, 5.8_
  - [x] 13.6 Add `ComponentList`, `ComponentDetailPanel` and the exact-match cost join
    - Files: `lib/componentCosts.ts`, `components/results/ComponentList.tsx`, `ComponentDetailPanel.tsx`, tests.
    - Acceptance:
      - table-driven (at least 100 pairs): a line is attributed to a component only when `line.service_name === component.cloud_service`; case differences, trimmed or padded strings and substrings never match;
      - a component with no matching line shows "No priced lines for this service";
      - each component shows its category word with its marker shape, name, cloud service and purpose;
      - below 768 px the detail opens in a Drawer;
      - "Show cost in Line items" is rendered as a callback prop, wired in 14.2.
    - _Requirements: 4.12, 8.7, 17.5, 17.6, 17.12_
  - [x] 13.7 Checkpoint: run F and P
    - _Requirements: 1.3_

- [x] 14. Shared selection
  - [x] 14.1 Add the selection hash codec and `useSelection`
    - Files: `lib/selection.ts`, `hooks/useSelection.ts`, tests.
    - Acceptance (table-driven, at least 100 cases):
      - encode then parse against the same result returns the same Selection for lines, services, components and nodes, with percent-encoded keys;
      - a hash that does not match `#select=<kind>:<key>`, or names an absent item, or is hostile (`#select=line:<script>`), gives `null` and never throws;
      - updates use `history.replaceState` (a spy confirms `pushState` is never called), and Esc clears the Selection and removes the hash;
      - a new Audit_Result clears it, and a change is announced once ("Selected Cloud Run, 3 lines") with no scrolling.
    - _Requirements: 18.1, 18.4–18.7, 18.9_
  - [x] 14.2 Wire the Selection into the bar, table, component list and explorer
    - Files: `ResultsWorkspace.tsx`, `CompositionBar.tsx`, `SheetLineItems.tsx`, `ComponentList.tsx`, `ComponentDetailPanel.tsx`, `DiagramExplorer.tsx`, tests.
    - Acceptance (matrix test from design.md):
      - a line outlines its segment and highlights its row;
      - a service or component outlines its segments, highlights its rows and opens the component whose `cloud_service` equals it exactly;
      - a node highlights only in the explorer and leaves the cost views unchanged;
      - "Show cost in Line items" and "Show in table" scroll to S-02 and filter or highlight, and nothing else scrolls;
      - sorting the table reorders rows without a layout animation library.
    - _Requirements: 16.8, 17.5, 17.8, 17.11, 18.2, 18.3, 18.8, 16.15_
  - [x] 14.3 Checkpoint: run F and P
    - _Requirements: 1.3_

- [x] 15. Landing page
  - [x] 15.1 Add `HeroIllustration`
    - Files: `components/landing/HeroIllustration.tsx`, tests.
    - Acceptance: an inline SVG with `aria-hidden="true"`, a title-block corner "Illustration, not your app", no digit and no service name; the one-shot line drawing staggers by at most 120 ms and ends in the finished drawing, and with reduced motion (mocked) it starts finished.
    - _Requirements: 2.14, 14.2, 14.3, 14.7_
  - [x] 15.2 Add `useSamplePreview`
    - Files: `hooks/useSamplePreview.ts`, tests.
    - Acceptance (IntersectionObserver and fetch mocked):
      - no request at mount; the first intersection or focus loads `GET /api/presets` if needed and `POST /api/audits {"preset": name}`;
      - results are cached per preset in memory for the visit, and nothing is written to storage;
      - status `idle`, `loading`, `ready`, `error`.
    - _Requirements: 2.6, 10.7_
  - [x] 15.3 Add `SamplePreview`
    - Files: `components/landing/SamplePreview.tsx`, tests.
    - Acceptance:
      - three preset tabs and three view tabs (Architecture, Cost, Risks), reusing `TitleBlock`, `CompositionBar` and `SheetRisks` in their "preview" variant and `ComponentList` plus `ConnectionList` for Architecture;
      - the Title_Block shows "Illustrative sample, not Gemini output" and every value comes from the fixture;
      - "Open this sample in the planner" links to `/plan?preset=<name>`;
      - a skeleton at the final size shows while loading;
      - on API failure it shows the hero, "The live sample needs the Spec2Cloud server. Start it, or open the planner." and "Start planning", with no currency text;
      - the test mocks the `mermaid` module and asserts it is never imported.
    - _Requirements: 2.6–2.12, 5.6_
  - [x] 15.4 Assemble `LandingPage`
    - Files: `pages/LandingPage.tsx`, `components/landing/HowItIsMade.tsx`, `HonestLimits.tsx`, tests.
    - Acceptance:
      - sections in order: hero, Sample_Preview, "how it is made" (Describe, Propose, Price), "what you get and the honest limits";
      - the value proposition text of 2.1 and "Start planning" to `/plan`;
      - a presets failure shows the non-blocking notice and still renders static content;
      - a scan of landing text outside the Sample_Preview finds no price, quota, rate or statistic;
      - navigation to the planner uses the View Transitions API only when present, and a plain navigation otherwise;
      - below 768 px the order is headline, sentence, actions, Sample_Preview, with the hero illustration after the actions.
    - _Requirements: 2.1–2.5, 2.13, 8.9, 14.2_
  - [x] 15.5 Checkpoint: run F and P
    - _Requirements: 1.3_

- [x] 16. Motion pass
  - [x] 16.1 Implement the remaining named motions
    - Files: `components/results/TitleBlock.tsx` (rule drawn once on a new Audit_Result), `components/ui/Skeleton.tsx` and the results reveal (opacity from 0.6, 40 ms stagger, at most 6 rows), bar `scaleX` from a fixed origin in `CompositionBar.tsx` and `BulletGraph.tsx`, the indeterminate progress indicator, the Explorer one-shot edge marker (CSS or Web Animations API), Disclosure, Drawer, Popover and Tooltip transitions, all using the 7.3 tokens.
    - Done (approved decisions 1=B plus Tooltip, 2=A, 3=A), uncommitted:
      - shared Web Animations helpers in `lib/animate.ts` (capability and reduced-motion guards, cancel on unmount); no CSS change;
      - `IndeterminateProgress.tsx` (1,200 ms `scaleX` sweep, only while mounted) replaces both `animate-pulse` bars;
      - the reveal lives where skeletons are replaced (`DiagramView.tsx`, `SamplePreview.tsx`); `Skeleton.tsx` itself is unchanged and no new skeletons were added;
      - `CompositionBar` and `BulletGraph` use FLIP (`translateX` and `scaleX`, `slow`) only when API values change;
      - Disclosure (`base`), Popover (`fast`, exit 100 ms), Drawer (`slow`, 8 px, exit 182 ms) and Tooltip (`fast`, no exit) enter from 0.6 opacity; closing overlays stay mounted and `inert` until the exit ends; `ComponentList` keeps the Drawer mounted for its exit;
      - view transitions are timed at `expressive` (300 ms) on the root pseudo-elements.
    - Acceptance: each motion uses only `opacity`, `transform` or colour, uses a token duration, and ends in a settled state with no looping animation (only the indeterminate progress indicator loops, and only while a request runs). One documented exception: the landing hero draws its connection lines with `stroke-dashoffset` (design.md "Landing page", Requirement 2.14), allowed in `HeroIllustration.tsx` only. The progress cycle (1,200 ms, `PROGRESS_CYCLE_MS` in `lib/motion.ts`) is a special indicator cycle, not an entrance or exit duration.
    - _Requirements: 14.2–14.6, 14.9–14.11_
  - [x] 16.2 Add the motion tests
    - Files: `src/lib/motion.audit.test.ts`, per-component tests.
    - Done, uncommitted: `motion.audit.test.ts` scans every non-test source under `src/` with documented allowlists (hero `stroke-dashoffset`, the one progress loop, the listed opacity fades, expressive-token users) and proves each rule fires on injected violations; reduced-motion tests added for Popover, the Mermaid drawing reveal and Disclosure opening; the CompositionBar strip FLIP is checked against cumulative fake layouts; progress cancellation is tested through TitleBlock `loading` and the ResultsWorkspace reprice states. `PROGRESS_CYCLE_MS` moved to `lib/motion.ts`.
    - Acceptance:
      - a source scan finds no `transition-all` and no animation of `width`, `height`, `top` or `left` in `src/**/*.{css,tsx}`;
      - table-driven: each expressive duration used is 300–500 ms, staggers are at most 120 ms, transforms at most 8 px (entrance and exit shifts; the FLIP bar and tick rescale follow API values and the hero and edge markers follow their paths, so they are checked for `transform` only, not for distance);
      - one reduced-motion test per motion (`matchMedia` mocked): hero drawing, edge marker, Title_Block rule, view transition, money crossfade, bar scale, skeleton fade and stagger, indeterminate progress, Disclosure, Drawer, Popover and Tooltip, each becomes an instant change or static text with all functions still working;
      - content is readable from the first frame (no opacity below 0.6 on content).
    - _Requirements: 11.8, 14.1–14.11_
  - [x] 16.3 Checkpoint: run F and P
    - Done 2026-12-09, uncommitted, each command run alone: typecheck, lint, Vitest 2,368 passed (77 files, motion audit included), build (JS 121.67 kB gzip, CSS 7.29 kB, no unused motion utilities, Mermaid lazy), Playwright 96 passed; Python 1,800 IDs identical, 1,790 passed, the same 10 `tests/test_app.py` failures, 0 skipped, 94 golden, 25 hashes unchanged; protected files unchanged against `fa5f85d`; `git diff --check` clean.
    - _Requirements: 1.3_

- [x] 17. End-to-end, accessibility, security, bundle and final checks
  - [x] 17.1 Add the keyboard-only demo flow
    - Files: `tests/e2e/demo.spec.ts`, using captured fixtures only.
    - Done 2026-12-09, uncommitted. Approved readings: "read S-01 to S-06" means the six sheets are in order and Tab focus reaches every sheet that holds a control with a visible focus indicator (S-04 Free path has no control and is checked as text in order); "preset, Generate" means the preset comes from the landing sample, then Generate runs with a typed description. The landing preview's `{"preset"}` body (Requirement 2.6) is accepted as documented.
    - Acceptance: with the keyboard alone, in light and dark, at 360 px and 1280 px: landing, sample preview, planner, preset, Generate, read S-01 to S-06, move the users control (one `POST /api/costs` per settled value), select a line, Esc to clear. Every request goes to `/api/*` with exactly the documented fields, no request is made to any other origin, and the page has no horizontal scroll.
    - _Requirements: 11.3, 11.7, 8.1, 8.8_
  - [x] 17.2 Add the error, explorer and landing end-to-end tests
    - Files: `tests/e2e/errors.spec.ts`, `explorer.spec.ts`, `landing.spec.ts`. The oversized-diagram fixture is derived by a script from a captured fixture, never typed by hand.
    - Done 2026-12-09, uncommitted:
      - new `errors.spec.ts`: fallback-model success with its notice, missing key (Generate disabled; the server's 503 offers an offline sample), 429 (Generate and Try again stay off until the 60 s Retry-After has elapsed, checked with Playwright's clock), quota with offline recovery, `client_network` with Try again;
      - `explorer.spec.ts`: a 16-node diagram derived in the test from the captured Campus fixture falls back to real Mermaid, which draws an SVG with 16 nodes in Chromium (no new fixture file);
      - `landing.spec.ts`: no Mermaid request in the failure state too (the available state and no-currency checks already existed);
      - `selection.spec.ts`: hash round trip with Back and Forward. Under the approved `replaceState` policy (Task 14), Back leaves the planner in one step and Forward restores the last selection from the hash.
    - The keyboard walkthrough (node to node, select, Esc) was already in `explorer.spec.ts`.
    - Acceptance:
      - Gemini success with fallback notice, missing key (Generate disabled), 429 with countdown, quota with offline recovery, `client_network`;
      - the sample preview with the API available and unavailable (no currency text when unavailable);
      - the landing page makes no request for the Mermaid chunk;
      - the Explorer keyboard walkthrough (node to node, select, Esc) and its fallback to Mermaid when the diagram exceeds the grammar;
      - real Mermaid renders SVG in Chromium;
      - the Selection round-trips through the URL hash and the Back button.
    - _Requirements: 2.11, 5.5, 5.6, 7.1–7.8, 11.3, 11.7, 17.3, 18.4_
  - [x] 17.3 Add the axe checks
    - Files: `tests/e2e/a11y.spec.ts`.
    - Done 2026-12-09, uncommitted: whole-page axe scans of 9 states (landing idle and sample loaded; planner empty, Gemini not configured, and the `client_network`, `rate_limited`, `quota` and `missing_key` alerts; results for the Lahore sample), each in light and dark via `emulateMedia`, at 360 and 1280 px through the two projects (36 runs). Default motion; each scan waits for the state's settled marker and for running animations to end. No rule disabled or excluded. Approved decisions 1=a, 2=a, 3=a.
    - Acceptance: no serious or critical axe violations on landing, planner (empty and error) and results (sample), in both themes.
    - _Requirements: 9.6, 11.3_
  - [x] 17.4 Add the security and bundle checks
    - Files: `src/test/security.test.ts`, `src/test/dist.test.ts` (the dist checks run when `S2C_CHECK_DIST=1` is set and fail with a clear message if `dist/` is missing), `tests/e2e/security.spec.ts`.
    - Done 2026-12-09, uncommitted. Decisions: size reported only (no budget); 81.9 kB labelled an undocumented pre-redesign design-doc reference; no historical rebuild.
      - the entry chunk is read from `dist/index.html`; `/` loads 1 chunk; Mermaid is reached only by dynamic `import()`; dependencies are the four approved packages;
      - bundle (Node zlib gzip, after the reprice fix): entry 120.54 kB (Vite log 121.67 kB), +38.64 kB against 81.9 kB; lazy `mermaid.core` 162.13 kB, `mermaid-parser.core` 129.6 kB; 76 lazy chunks 1,548.83 kB. Run: `npm run build`, then `set S2C_CHECK_DIST=1 && npx vitest run src/test/dist.test.ts --silent=false`;
      - the full E2E runs exposed a reprice race: Enter after a response arrived but before it rendered sent a second `/api/costs` for the same value. Fixed (approved) in `useReprice.ts`: the request entry is kept until the success render. 5 regression tests in `useReprice.test.tsx` (the first failed with 2 requests before the fix); `results.spec.ts` reprice test now installs Playwright's clock before navigation.
    - Acceptance:
      - source scan: `dangerouslySetInnerHTML`, `innerHTML` and `outerHTML` assignments appear only in `DiagramView.tsx`; Mermaid is initialised only with `securityLevel: "strict"`; no `click` directive; the only `VITE_` variable is `VITE_API_BASE_URL`;
      - `dist/` contains none of `GEMINI_API_KEY`, `S2C_` or the pattern `AIza[0-9A-Za-z_-]{35}`; `.env` is never read;
      - the Mermaid code is only in a dynamically imported chunk and not in the chunks the landing page loads;
      - the gzip size of the entry JavaScript is recorded and compared with the 81.9 kB baseline, and the result is reported (no new dependency is allowed to explain an increase);
      - end-to-end: storage holds only the theme key, and every request body matches the documented fields.
    - _Requirements: 1.6, 5.2, 5.6, 10.1–10.8_
  - [x] 17.5 Add the live smoke test and verify the CSP (background processes only)
    - Files: `tests/e2e/live.spec.ts` (tagged `@live`, excluded by default; presets and costs only, no Gemini).
    - Done 2026-12-10, uncommitted. Decisions 1A (CSP added as an HTTP header via `route.fetch()`/`route.fulfill()` on documents), 2A (`playwright.live.config.ts` starts Uvicorn and `vite preview` as Playwright web servers, strict ports, `reuseExistingServer: false`, one worker), 3A (the live audit's diagram is rewritten to 16 nodes to force Mermaid; nothing else is mocked).
      - also changed: `playwright.config.ts` (`testIgnore: "**/live.spec.ts"`; default suite still 156 tests), `tsconfig.e2e.json` (includes the live config);
      - Gemini off without reading `.env`: Uvicorn gets `GEMINI_API_KEY=""` (the loader never overrides a set variable); `/api/health` reports `gemini_configured: false`; no description is sent;
      - test-only override: `S2C_RATE_LIMIT_REQUESTS=600` for the live Uvicorn only, because repeated runs exceeded the default 60/min and got 429 on `GET /api/presets`; backend default and production configuration unchanged;
      - live USD lines and totals from the real server equal the captured fixtures at 5,000 and 100,000 users (PKR not compared: the rate may be live);
      - CSP findings: the strict policy `default-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'` gives 0 violations without Mermaid (landing, sample preview, planner, reprice). With the Mermaid fallback it gives 194, all inline styles: `style-src-elem` 2 (Mermaid's `<style>` element in `mermaid.core`; the same element in the SVG string `DiagramView` inserts, from the entry chunk) and `style-src-attr` 192 (98 from d3 in `mermaid.core`, 94 from the inserted SVG). No script, connect or image violation. Adding `style-src 'self' 'unsafe-inline'` gives 0 violations and the 16-node SVG renders. So Mermaid needs `style-src 'unsafe-inline'`; the Explorer does not;
      - no `unsafe-eval` needed: no eval violation from the app or Mermaid; a deliberate `eval` and `new Function` (run from a page timer, since `page.evaluate` is exempt from CSP) throw `EvalError` and are reported as 2 `script-src` `eval` violations under both policies;
      - verified, each run alone: live suite 6/6, then 18/18 with `--repeat-each=3 --workers=1`; ports 8000 and 4173 free before and after; typecheck and lint pass; default `npm run test:e2e` 156/156 (`live.spec.ts` not collected). An earlier default run was invalid because the machine slept during it.
    - Acceptance: start Uvicorn and `vite preview` in the background, run the `@live` test, serve the build with the candidate CSP (`default-src 'self'`, `connect-src` set to the API origin) and record violations, document whether Mermaid needs `style-src 'unsafe-inline'` and that no `unsafe-eval` is needed, then stop both processes and confirm the ports are free.
    - _Requirements: 1.4, 10.6, 11.4_
  - [x] 17.6 Update the README and `PROGRESS.md`
    - Files: `README.md` (a "Run the web app" section and a minimal `frontend/` entry in the existing project-structure section, nothing else), `PROGRESS.md`.
    - Done 2026-12-10, uncommitted. README: one `frontend/` line in the project-structure block, and a "Run the web app" section between "Run the API" and "Limitations" (Node 24.15+, `npm ci` and `npm run dev` on 5173 with `/api` forwarded to 8000, `npm run check`, `npm run test:e2e` on 5174, the opt-in live suite on 8000 and 4173, `VITE_API_BASE_URL` and `S2C_CORS_ORIGINS` for another origin, and the 17.5 CSP finding). `git diff -U0 README.md` shows exactly two hunks, 25 added lines and 0 removed; CRLF kept; commands and ports checked against `package.json`, `vite.config.ts` and both Playwright configs. Out-of-date README lines outside these two changes (for example "the future React frontend", the tech-stack list) stay as they are under Requirement 12.3. `PROGRESS.md` rewritten in the Stop-hook format.
    - Acceptance: the README diff has only those two changes and `git diff --check` is clean.
    - _Requirements: 12.3_
  - [x] 17.7 Final checkpoint: run F (including end-to-end, with `S2C_CHECK_DIST=1` after a build) and P
    - Report frontend test counts per file, the main and Mermaid chunk sizes, the Python results by test name, the golden hashes and `git status`. Make no commit and no push.
    - Done 2026-12-10, uncommitted, each command run alone (decisions Q1=A JSON reporters, Q2=A one Vitest run with the flag after the build, Q3=A live suite not rerun, Q4=B money-arithmetic scan):
      - F: typecheck, lint and build pass; Vitest with `S2C_CHECK_DIST=1` 79 files, 2,387 passed, 0 skipped; `npm run test:e2e` (JSON reporter) 156 passed in 11 spec files, `live.spec.ts` not collected, no sleep during the run. Per-file counts from `%TEMP%\s2c-vitest.json` and `%TEMP%\s2c-e2e.json`;
      - sizes (gzip): Vite log entry 121.67 kB, `mermaid.core` 165.59 kB, `mermaid-parser.core` 130.56 kB, CSS 7.29 kB; Node zlib entry 120.54 kB (+38.64 kB against the 81.9 kB historical reference, reported only), core 162.13 kB, parser 129.6 kB, 76 lazy chunks 1,548.83 kB; `/` loads 1 chunk;
      - P: 1,800 IDs identical to the task 1 list (no frontend test collected); 1,790 passed, the same 10 `tests/test_app.py` failures, 0 skipped, identical to the baseline by test name, 0 lost passes, 0 new failures, 94 golden; 25 golden hashes, 0 changed; protected-file diff against `fa5f85d` empty;
      - money audit (read-only): the only arithmetic on API money values is the permitted delta `roundHalfEven(now - base)` in `lib/comparison.ts`; bar lengths in `lib/composition.ts`, `CompositionBar.tsx` and `BulletGraph.tsx` are drawing-only ratios; `lib/format.ts` rounds for display only. This is a pattern search, not a proof.
    - _Requirements: 1.2, 1.3, 11.1–11.5, 12.4_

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
    { "id": 18, "tasks": ["7.4"] },
    { "id": 19, "tasks": ["8.1"] },
    { "id": 20, "tasks": ["8.2"] },
    { "id": 21, "tasks": ["8.3"] },
    { "id": 22, "tasks": ["8.4"] },
    { "id": 23, "tasks": ["9.1"] },
    { "id": 24, "tasks": ["9.2"] },
    { "id": 25, "tasks": ["9.3"] },
    { "id": 26, "tasks": ["9.4"] },
    { "id": 27, "tasks": ["10.1"] },
    { "id": 28, "tasks": ["10.2"] },
    { "id": 29, "tasks": ["10.3"] },
    { "id": 30, "tasks": ["10.4"] },
    { "id": 31, "tasks": ["11.1"] },
    { "id": 32, "tasks": ["11.2"] },
    { "id": 33, "tasks": ["11.3"] },
    { "id": 34, "tasks": ["11.4"] },
    { "id": 35, "tasks": ["11.5"] },
    { "id": 36, "tasks": ["11.6"] },
    { "id": 37, "tasks": ["12.1"] },
    { "id": 38, "tasks": ["12.2"] },
    { "id": 39, "tasks": ["12.3"] },
    { "id": 40, "tasks": ["12.4"] },
    { "id": 41, "tasks": ["12.5"] },
    { "id": 42, "tasks": ["12.6"] },
    { "id": 43, "tasks": ["13.1"] },
    { "id": 44, "tasks": ["13.2"] },
    { "id": 45, "tasks": ["13.3"] },
    { "id": 46, "tasks": ["13.4"] },
    { "id": 47, "tasks": ["13.5"] },
    { "id": 48, "tasks": ["13.6"] },
    { "id": 49, "tasks": ["13.7"] },
    { "id": 50, "tasks": ["14.1"] },
    { "id": 51, "tasks": ["14.2"] },
    { "id": 52, "tasks": ["14.3"] },
    { "id": 53, "tasks": ["15.1"] },
    { "id": 54, "tasks": ["15.2"] },
    { "id": 55, "tasks": ["15.3"] },
    { "id": 56, "tasks": ["15.4"] },
    { "id": 57, "tasks": ["15.5"] },
    { "id": 58, "tasks": ["16.1"] },
    { "id": 59, "tasks": ["16.2"] },
    { "id": 60, "tasks": ["16.3"] },
    { "id": 61, "tasks": ["17.1"] },
    { "id": 62, "tasks": ["17.2"] },
    { "id": 63, "tasks": ["17.3"] },
    { "id": 64, "tasks": ["17.4"] },
    { "id": 65, "tasks": ["17.5"] },
    { "id": 66, "tasks": ["17.6"] },
    { "id": 67, "tasks": ["17.7"] }
  ]
}
```

## Notes

- Each implementation task touches one concern and its tests. The number of files per task is larger than three because each component comes with its own test file, and approving this task list approves that.
- Fixture numbers always come from the real backend. No number is typed by hand into a fixture or a component.
- The decisions D1–D10 were approved on 2026-11-30. Each later task still starts only after the user reviews the previous one.

## Plan notes

- **What was replaced (2026-12-01):** the earlier unstarted Tasks 7 to 13 (landing, planner, results, repricing, accessibility, security sweep, integration smoke) and the old Task 14 (documentation and final verification). The reason is alignment with `docs/design/DESIGN-SYSTEM.md` and the approved decisions R1 to R7 (motion bands, purposeful motion, labelled landing preview, the Explorer, tokens, the task split, the pending and recalculating states). Documentation, the CSP check and the final report from the old Tasks 13 and 14 now sit in Tasks 17.5 to 17.7.
- **Unchanged:** the completed Tasks 1 to 6 are unchanged, including checkboxes, deviation notes and dates. Only the F definition line changed from "From task 10 on" to "From task 9.4 on", because the Playwright configuration now arrives in Task 9.3, and the "run F and P" shorthand paragraph was added.
- **Reconciliation, no approval needed:** design.md names the diagram component `DiagramMermaid`, but the existing ESLint exception from Task 4.1 allows raw HTML only in `src/components/results/DiagramView.tsx`. Task 13.3 keeps that file name so the lint config does not change.
- **Stop points:** Task 7.1 applies steering edits only after the exact wording is approved (Requirement 12.1). No new dependency is planned. If a task needs one, it stops and asks.
- **Decisions still requiring user approval:** none. The only gate is the steering wording in Task 7.1, which Requirement 12.1 already requires.
