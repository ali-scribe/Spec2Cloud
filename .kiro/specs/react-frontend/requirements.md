# Requirements Document

## Introduction

Phase 3 adds a React + TypeScript single-page app in `frontend/` that talks to the existing FastAPI backend (Phase 2, commit `fa5f85d`). It gives Pakistani students and budget-limited builders a polished way to:

- describe an app or pick an offline preset;
- see the architecture, the estimated monthly bill in PKR, the free-tier path and the hidden cost traps;
- explore the architecture and the cost lines interactively;
- reprice for a different number of users without calling Gemini again.

The browser is a presentation layer only. Every price, total, exchange rate, preset, diagram check and Gemini call comes from the backend. The backend, the core, `pricing.json` and the Streamlit app stay unchanged and keep working.

This document was updated to match the approved design system in `docs/design/DESIGN-SYSTEM.md` (Precision Engineering plus Interactive Cloud Intelligence). Requirements 13 to 19 are new; Requirements 1 to 12 keep their numbers and were amended in place where the design system changes them. See "Alignment notes" at the end.

## Glossary

- **App**: the React single-page application in `frontend/`.
- **API**: the Phase 2 FastAPI backend (`/api/health`, `/api/presets`, `/api/audits`, `/api/costs`).
- **Audit_Result**: the `AuditResponse` JSON returned by `POST /api/audits`.
- **Cost_Result**: the `CostResult` JSON returned by `POST /api/costs`, and inside `Audit_Result.costs`.
- **Error_Body**: the API error shape `{"error": {"kind": string, "message": string, "details": [{"loc": (string|number)[], "msg": string}]}}`.
- **Sample_Result**: an Audit_Result with `source` `"sample"` (an offline preset).
- **Gemini_Result**: an Audit_Result with `source` `"gemini"`.
- **Python_Baseline**: the Phase 2 suite result: 1,790 passed, 10 failed (the known `tests/test_app.py` failures), 0 skipped, 94 golden tests passing, 25 golden fixture hashes unchanged.
- **Protected_Files**: `app.py`, `gemini_service.py`, `spec2cloud/`, `backend/`, `pricing.json`, `requirements*.txt`, `.streamlit/`, every existing file in `tests/`, and `.kiro/steering/` (until steering changes are approved).
- **Design_System**: the approved specification in `docs/design/DESIGN-SYSTEM.md`.
- **Sample_Preview**: the labelled miniature of the results workspace on the landing page, built from a Sample_Result.
- **Title_Block**: the ruled strip at the top of a result that shows project, source, users, rate, price-list date and revision.
- **Sheet**: one numbered result section: S-01 Summary, S-02 Line items, S-03 Architecture, S-04 Free path, S-05 Watch out for, S-06 Easy to miss.
- **Revision**: the count of Cost_Results shown for the current Audit_Result, starting at 1 for the Audit_Result's own costs and increasing by 1 for each completed reprice response.
- **Evidence_Level**: the classification of a displayed value: known cost, within free allowance, price not verified, allowance cannot be applied, estimate, fallback rate or sample.
- **Cost_Line**: one entry of `costs.summary.lines`.
- **Composition_Bar**: the horizontal bar in S-01 that draws Cost_Lines.
- **Selection**: the single item (a line, a service, a component or a diagram node) currently selected in a result.
- **Explorer**: the clickable architecture renderer that draws `diagram.mermaid` as React-rendered SVG.
- **Diagram_Grammar**: the output grammar of `spec2cloud/mermaid.py`: the header `graph TD`, node lines `ID["label"]`, and edge lines `A --> B` or `A -->|label| B`, with at most 15 nodes and 30 edges.
- **Tokens**: the `--s2c-*` CSS custom properties defined in `frontend/src/styles/index.css`.
- **Reduced_Motion**: the state in which the browser reports `prefers-reduced-motion: reduce`.

## Requirements

### Requirement 1: Separate frontend project, unchanged backend

**User Story:** As a maintainer, I want the frontend isolated in its own folder, so that the backend, the core and Streamlit keep working exactly as before.

#### Acceptance Criteria

1. THE App SHALL live in `frontend/` with its own `package.json`, and SHALL NOT add files outside `frontend/` except those this spec lists explicitly (steering, `.gitignore`, pytest collection config and the README section, each after approval).
2. WHILE Phase 3 is implemented, THE Protected_Files SHALL remain unchanged, verified with `git diff --stat fa5f85d`.
3. WHEN the Python suite runs after any task, THE results SHALL equal the Python_Baseline by test name.
4. THE App SHALL use only the four existing endpoints with their existing request and response shapes. It SHALL NOT require a backend change.
5. IF a feature needs data the API does not provide, THEN THE design SHALL document the gap and THE App SHALL NOT invent the data.
6. THE App SHALL add no npm dependency beyond those already listed in `frontend/package.json`.
7. THE App SHALL NOT use per-service subtotals, shares or donut charts, because the API does not provide per-service totals and the backend proposals for them (C1 and C3 in the Design_System) are deferred.

### Requirement 2: Landing page

**User Story:** As a student visiting for the first time, I want to understand what Spec2Cloud does in a few seconds, so that I trust it and start planning.

#### Acceptance Criteria

1. THE landing page SHALL show the product name, the value proposition ("Describe your app. See your cloud architecture, estimated monthly bill in PKR, free deployment path, and hidden cost traps before spending a single rupee."), and a primary "Start planning" action that opens the planner.
2. THE landing page SHALL show the three presets from `GET /api/presets` as one-click examples, labelled with `sample_label`.
3. THE landing page SHALL NOT display any price, quota, rate or statistic that did not come from the API in the current session, and SHALL display API-derived numbers only inside the Sample_Preview.
4. IF `GET /api/presets` fails, THEN THE landing page SHALL still render its static content and SHALL show a short, non-blocking notice that samples are unavailable.
5. THE landing page SHALL contain these sections in order: hero, Sample_Preview, "how it is made" (describe, propose, price), and "what you get and the honest limits".
6. WHEN the Sample_Preview first scrolls into view or receives keyboard focus, THE App SHALL request `GET /api/presets` if not already loaded and `POST /api/audits` with `{"preset": name}` for the selected preset, and SHALL NOT make those requests at page load.
7. THE Sample_Preview SHALL show the attribution "Illustrative sample, not Gemini output" in its Title_Block, and SHALL show only values taken from the API response.
8. THE Sample_Preview SHALL offer three preset tabs and three view tabs (Architecture, Cost, Risks), and SHALL provide an "Open this sample in the planner" action that opens `/plan?preset=<name>`.
9. THE Sample_Preview Architecture view SHALL show `audit.components` and `diagram.text`, and THE landing page SHALL NOT load Mermaid.
10. THE App SHALL NOT present Sample_Preview figures as the visitor's own assessment.
11. IF the API is unreachable or returns an error while the Sample_Preview loads, THEN THE App SHALL show the hero illustration, the sentence "The live sample needs the Spec2Cloud server. Start it, or open the planner." and the "Start planning" action, and SHALL show no monetary value.
12. WHILE the Sample_Preview loads, THE App SHALL show a skeleton at the final size of the preview so that the page layout does not shift.
13. THE landing page footer SHALL state "Estimates only, not a quote", the price-list date from `GET /api/health` when available, and "Free tier is not guaranteed".
14. THE landing page hero illustration SHALL be a hand-authored inline SVG that contains no number and no service name beyond generic words, and SHALL be hidden from assistive technology.

### Requirement 3: Planner input

**User Story:** As a student, I want to describe my app or pick a preset and choose the number of users, so that I get a plan that fits my project.

#### Acceptance Criteria

1. THE planner SHALL offer a description text area with a live character count. It SHALL enable Generate only when the trimmed description has 15 to 4,000 characters (`MIN_DESCRIPTION_CHARS`, `MAX_DESCRIPTION_CHARS`).
2. THE planner SHALL offer the three presets as selectable cards. Selecting a preset SHALL request `POST /api/audits` with `{"preset": name, "users": users}` and SHALL NOT call Gemini.
3. THE planner SHALL offer a "Monthly users" control from 100 to 100,000 in steps of 100, defaulting to 5,000, that sends a whole number.
4. WHEN Generate is used, THE App SHALL send `{"description": text, "users": users}` with exactly those fields and `Content-Type: application/json`.
5. WHILE a request is in progress, THE App SHALL show a loading state, SHALL disable the inputs and actions that would start another request, and SHALL announce the state to assistive technology.
6. WHEN `GET /api/health` reports `gemini_configured` false, THE planner SHALL disable Generate. It SHALL explain that Gemini is not configured on the server and that the presets still work.
7. THE App SHALL NOT send a model, fallback model, API key, price, rate or total in any request.
8. WHEN the planner opens with the query `?preset=<name>` and `<name>` is one of the presets from `GET /api/presets`, THE App SHALL request that preset as in 3.2.
9. WHILE no result exists, THE planner SHALL show the empty frame of the Title_Block with dashes in place of values and the sentence "Pick an offline sample or describe your app, then Generate.", and SHALL show no number.

### Requirement 4: Results dashboard

**User Story:** As a student, I want one clear page with my architecture, my monthly bill in PKR and the risks, so that I can make a decision before deploying.

#### Acceptance Criteria

1. THE results header SHALL show `audit.project_name` and an attribution badge:
   - "Illustrative sample, not Gemini output" (`sample_label`) for a Sample_Result;
   - "Generated by <model_used>" for a Gemini_Result, plus " (fallback model)" when `used_fallback` is true.

   The model name SHALL never be blank.
2. WHEN `notices` is not empty, THE results SHALL show each notice as a warning (for example the fallback notice and the replaced-diagram notice).
3. THE cost summary SHALL show `costs.summary.net_known_pkr` as the primary figure, formatted as "Rs. 12,345", with the USD figure `net_known_usd` as secondary text and the rate label.
4. THE cost summary label SHALL follow the Streamlit rules (from `app.py`):
   - Use "Estimated monthly bill" only when `has_unknown` is false.
   - Otherwise use "Known monthly cost (priced services only)" with "The real total may be higher".
   - When `has_unknown` is true and `net_known_pkr` is below 0.5, use "Rs. 0 is the known part only. This does not mean the deployment is free."
   - When nothing is unknown and `net_known_usd` is 0, add "Within verified free allowances. Allowances can change."
5. THE results SHALL show four key figures:
   - the PKR monthly figure;
   - "Priced services" as "`priced_services` of `total_services`";
   - "Known cost (USD)";
   - "Highest risk" from `highest_severity`.
6. WHEN `coverage.unknown_services` is not empty, THE results SHALL show a "Partial estimate" notice naming those services.
7. THE cost breakdown SHALL list every line in `summary.lines` with service and item, monthly usage, cost before and after free allowance, and a status. The status SHALL be shown in words:
   - `within_free_allowance`: "$0.00 (within verified free allowance)"
   - `unknown_price`: "unknown (billable usage, price not verified)"
   - `unknown_allowance`: "unknown (free allowance cannot be applied)"
   - `paid`: the USD amount
8. IF a line's cost is null, THEN THE App SHALL show "unknown" with its reason and SHALL NEVER show 0 for it.
9. THE results SHALL show the free-tier path from `audit.free_tier_path`: each step's service, alternative, eligibility, region and limits. They SHALL also state that free allowances are not guaranteed zero-cost hosting.
10. THE results SHALL show the three risks from `audit.risks` with severity in words (HIGH, MEDIUM, LOW, not colour alone), title, explanation and a "Fix:" line.
11. THE results SHALL show a "Hidden cost traps" section, built only from API data:
    - lines with unknown cost;
    - `summary.dropped_keys`;
    - `summary.notes`;
    - `audit.assumptions`;
    - a fallback-rate warning when `rate.live` is false.
12. THE results SHALL show the components from `audit.components` (name, cloud service, purpose).
13. THE results SHALL follow the order Title_Block, S-01 Summary, S-02 Line items, S-03 Architecture, S-04 Free path, S-05 Watch out for, S-06 Easy to miss, with the content of 4.3 to 4.6 in S-01, 4.7 and 4.8 in S-02, 4.12 and Requirement 5 in S-03, 4.9 in S-04, 4.10 in S-05 and 4.11 in S-06.
14. WHEN a user chooses "Sort by severity" in S-05, THE App SHALL list the risks ordered by severity using the existing `sortRisksBySeverity` helper, and SHALL otherwise keep the API order.

### Requirement 5: Architecture diagram

**User Story:** As a student, I want to see my architecture as a diagram, so that I understand how the pieces connect.

#### Acceptance Criteria

1. THE App SHALL render only `diagram.mermaid` from the Audit_Result, which the core has already rebuilt and sanitised. It SHALL NOT render `audit.mermaid_diagram` from any other source. THE App SHALL render `diagram.mermaid` either with Mermaid (5.2) or with the Explorer (Requirement 17), and never as HTML.
2. THE diagram renderer SHALL use Mermaid (approved, D1) with `securityLevel: "strict"`, `startOnLoad: false` and HTML labels off. No other security level SHALL be configurable.
3. THE App SHALL always offer the plain-text alternative from `diagram.text`, and SHALL use it as the image's accessible description.
4. WHEN `diagram.valid` is false, THE App SHALL show "Diagram simplified for safety."
5. IF the diagram fails to render in the browser, THEN THE App SHALL show the text alternative and a short notice instead of crashing.
6. THE Mermaid library SHALL be loaded only when a diagram is first shown, so the landing page does not download it.
7. THE Mermaid theme SHALL use the Tokens of Requirement 13 through `themeVariables`.
8. THE App SHALL show `diagram.text` as a numbered connection list beside the diagram, open by default on a first visit to a result.
9. IF the Mermaid render or the Explorer fails, THEN THE App SHALL show "The diagram could not be drawn here. Its connections are listed below." with the connection list visible.

### Requirement 6: Repricing without Gemini

**User Story:** As a student, I want to move the users control and see the new bill quickly, so that I can plan for growth without spending Gemini quota.

#### Acceptance Criteria

1. WHEN the users value changes on the results page, THE App SHALL request `POST /api/costs` with `{"usage": audit.usage, "users": users}`. The `usage` items SHALL be sent exactly as received in the Audit_Result.
2. THE App SHALL NOT call `POST /api/audits` or Gemini when repricing.
3. THE App SHALL wait 400 ms after the last change before requesting (debounce), and SHALL cancel any superseded request, so that only the latest value updates the page.
4. THE App SHALL replace the displayed Cost_Result only with the API response. It SHALL NOT compute prices, allowances, totals or PKR conversions in the browser.
5. WHILE a reprice is in progress, THE previous figures SHALL stay visible, be dimmed and be marked as updating.
6. WHEN users differs from 5,000, THE App SHALL show the change against the 5,000-user baseline as "+Rs. N vs 5,000-user baseline" or "−Rs. N …". N is the difference between two API-provided `net_known_pkr` values; the baseline comes from the Audit_Result when it was requested at 5,000, otherwise from one extra `POST /api/costs` at 5,000. An increase SHALL never be shown in green. *(Approved, D3: the baseline comes only from `POST /api/costs` or the Audit_Result; the browser never prices.)*
7. IF a reprice fails, THEN THE App SHALL keep the last good figures, mark them as not matching the selected users value, and show the error per Requirement 7.
8. WHILE the user drags the users slider or types a users value that differs from the value of the shown result, THE App SHALL show the pending message "Showing N users. Will recalculate for M." where N is the users value of the shown result and M is the selected value, and SHALL keep the displayed figures unchanged and dimmed.
9. WHEN the user releases the slider or presses Enter in the users number field, THE App SHALL start the reprice without waiting for the 400 ms debounce.
10. WHILE a reprice request is running, THE App SHALL show "Recalculating for M users..." with an indeterminate progress indicator and SHALL set `aria-busy` on S-01 and S-02.
11. WHEN a reprice response is received, THE App SHALL replace the figures, increase the Revision by 1, update the Title_Block, and announce "Updated for M users" once in the live region.
12. IF a reprice fails, THEN THE App SHALL show an inline note "Still showing N users. The recalculation failed: <message>." and a "Try again" action, and SHALL return the figures to full opacity.
13. WHEN the users value returns to 5,000, THE App SHALL show the Audit_Result's own `costs` without a request.
14. THE App SHALL NOT change any displayed monetary figure unless a completed API response, or the Audit_Result's own costs per 6.13, supplies it.
15. THE users number field SHALL accept only whole numbers from 100 to 100,000 that pass `isValidUsers()`, SHALL show an inline error for any other value, and SHALL send no request for an invalid value.
16. THE users slider SHALL show tick labels at 100, 5,000, 50,000 and 100,000, expose `aria-valuetext` such as "20,000 users", and step by 100 with arrow keys and by 5,000 with Page Up and Page Down.

### Requirement 7: Errors and empty states

**User Story:** As a student, I want clear, friendly messages when something goes wrong, so that I know what to do next.

#### Acceptance Criteria

1. THE API client SHALL parse every non-2xx response as an Error_Body and, IF it is a valid Error_Body, SHALL keep the backend-provided `kind` and `message`. IF the body is not a valid Error_Body, THEN THE client SHALL use a frontend classification that FastAPI never sends: `backend_unavailable` for HTTP 502, 503 and 504, and otherwise `{"kind": "unexpected", "message": "Something went wrong. Please try again."}`. THE client SHALL also classify a `fetch` failure as `client_network` (Requirement 7.6), a 2xx response that is not the expected JSON shape as `invalid_response`, and a caller cancellation as `aborted`, which is never shown.
2. THE App SHALL show the API's `message` for these kinds, because the core writes them for beginners and they contain no secrets: `input`, `missing_key`, `invalid_key`, `quota`, `model_unavailable`, `network`, `bad_output`, `api_error`, `rate_limited` and `payload_too_large`.
3. FOR `validation_error`, THE App SHALL show a summary and, where a `loc` matches a field (`description`, `preset`, `users`, `usage`), mark that field.
4. FOR `rate_limited`, THE App SHALL show the `Retry-After` seconds and SHALL re-enable the action only after that time.
5. FOR `missing_key`, `invalid_key`, `quota` and `model_unavailable`, THE App SHALL offer "Load an offline sample" as a recovery action.
6. IF `fetch` fails (offline, DNS or CORS), THEN THE App SHALL show "Cannot reach the Spec2Cloud server. Check your connection or try again." with kind `client_network`, distinct from the API kind `network`.
7. FOR `internal_error` and unknown kinds, THE App SHALL show a generic message and SHALL NOT display any stack trace or raw response text.
8. WHEN a new audit fails while a previous result is shown, THE App SHALL keep the previous result, mark it "Previous result: the latest request failed", and offer "Clear previous result" and "Load an offline sample".
9. THE App SHALL show a useful empty state when no result exists yet, with no placeholder numbers.
10. WHEN an error replaces content the user was reading, THE App SHALL move focus to the error heading and SHALL keep the error visible until its cause changes.
11. WHEN a new audit fails while no previous result exists, THE App SHALL show the error note in the position of S-01.

### Requirement 8: Responsive layout

**User Story:** As a student on a phone or laptop, I want the app to work on my screen, so that I can plan anywhere.

#### Acceptance Criteria

1. THE App SHALL be usable at 360 px, 768 px, 1280 px and 1920 px widths with no horizontal page scroll. The cost table and the diagram MAY scroll inside their own containers.
2. AT widths of 1024 px and above, THE planner SHALL show the input panel (360 px, sticky) beside the results (maximum 880 px), within a content width of at most 1440 px, and THE results SHALL show the cost before and after columns without hiding them. At smaller widths THE input panel SHALL stack above the results.
3. Touch targets SHALL be at least 44 × 44 CSS pixels on small screens.
4. AT widths of 1440 px and above, THE results SHALL show a sheet index rail that lists S-01 to S-06 with a status word for each and marks the current sheet with `aria-current`.
5. AT widths of 768 px to 1023 px, WHEN a result exists, THE input panel SHALL collapse to a one-line summary row with an "Edit" action.
6. AT widths below 768 px, THE App SHALL show the cost table as stacked line cards that each contain all five values of the table row, SHALL make "By line" the default Composition_Bar view, and SHALL show the component list before the diagram in S-03.
7. AT widths below 768 px, THE component detail SHALL open in a drawer.
8. THE App SHALL remain usable at 320 px width and at 200 % zoom, with the diagram frame scrolling inside itself and the page not scrolling sideways.
9. AT widths below 768 px, THE landing page SHALL order the headline, the sentence, the actions and the Sample_Preview, and SHALL place the hero illustration below the actions.

### Requirement 9: Accessibility

**User Story:** As a user with a screen reader or keyboard only, I want to use every feature, so that the tool is inclusive.

#### Acceptance Criteria

1. THE App SHALL meet WCAG 2.2 AA:
   - text and control contrast of at least 4.5:1, and 3:1 for large text and UI boundaries, in both themes;
   - visible focus;
   - full keyboard operation.
2. Meaning SHALL never be conveyed by colour alone. Severity, status and the delta direction SHALL use words or signs.
3. Loading, success and error changes SHALL be announced through an `aria-live` region.
4. THE users control SHALL expose its current value and range, and SHALL accept typed input as an alternative to the slider.
5. THE App SHALL respect `prefers-reduced-motion` and `prefers-color-scheme`.
6. Automated axe checks SHALL report no serious or critical violations on the landing, planner and results pages, in both themes.
7. THE App SHALL provide a keyboard equivalent for every pointer interaction: Tab between regions, arrow keys within charts, lists, tabs and the Explorer, Enter or Space to select, and Esc to clear a Selection or close a popover.
8. THE App SHALL NOT place information only in a hover state; every tooltip SHALL be reachable by keyboard focus, dismissible with Esc, and its content SHALL also be available as text in the reading order.
9. THE App SHALL give every interactive target a size of at least 24 × 24 CSS pixels.
10. THE App SHALL use one polite live region for loading, updated results and Selection announcements, and `role="alert"` only for errors that appear after a user action.
11. THE App SHALL provide a skip link to the results, landmarks (`header`, `nav`, `main`, `footer`), one `h1` per page and one `h2` per Sheet.
12. THE App SHALL keep sticky elements from hiding the focused element by using a scroll padding at least as tall as the sticky header.
13. THE App SHALL provide a table or list equivalent for each chart, reachable through a visible "Show as table" control, and a summary sentence referenced by `aria-describedby`.

### Requirement 10: Security

**User Story:** As a maintainer, I want the frontend to keep secrets and untrusted content safe, so that a public deployment is not a risk.

#### Acceptance Criteria

1. THE App SHALL NOT contain, read or send the Gemini API key. No environment variable with `KEY`, `SECRET` or `TOKEN` in its name SHALL be exposed to the build (`VITE_*`).
2. THE App SHALL render all API text (names, descriptions, notes, assumptions, dropped keys, risks, messages) as text nodes only. `dangerouslySetInnerHTML` SHALL NOT be used anywhere except the Mermaid SVG insertion in the diagram component.
3. THE App SHALL NOT turn API text into links or HTML.
4. THE App SHALL NOT compute or adjust prices, totals or conversions. Only formatting, the single delta subtraction in 6.6, and the drawing scale in 15.5 and 19.2 are allowed, and the drawing scale SHALL NOT be printed as a number.
5. THE App SHALL send requests only to its own origin (`/api/...`) or a configured `VITE_API_BASE_URL`, and SHALL send no credentials or cookies.
6. THE production build SHALL be compatible with a Content-Security-Policy of `default-src 'self'`, with `connect-src` set to the API origin. Any extra directive Mermaid needs SHALL be verified and documented.
7. THE App SHALL NOT store audit results, descriptions or keys in `localStorage`, `sessionStorage` or cookies. Theme preference is the only persisted value. *(Approved, D5.)* The Selection identifier in the URL hash (18.4) is navigation state, not stored data.
8. THE Explorer SHALL render labels as escaped React text nodes and SHALL NOT use `innerHTML`, `dangerouslySetInnerHTML`, Mermaid `click` directives, or `securityLevel` values other than `"strict"`.

### Requirement 11: Quality, testing and tooling

**User Story:** As a maintainer, I want automated checks for the frontend, so that I can trust changes.

#### Acceptance Criteria

1. THE App SHALL type-check with `tsc --noEmit` in strict mode, lint with ESLint (with no errors), and build with `vite build`.
2. THE unit and component tests (Vitest + React Testing Library) SHALL cover:
   - the API client and error parsing;
   - the formatting helpers;
   - the summary-label rules from 4.4;
   - the line status words from 4.7;
   - the debounce and cancellation from 6.3;
   - each error kind in 7.2 to 7.8;
   - the planner validation;
   - text-only rendering of hostile strings.
3. THE end-to-end tests (Playwright, Chromium) SHALL run against the Vite dev server with mocked API routes. They SHALL make no Gemini call and use no real key, and SHALL cover:
   - preset flow;
   - description flow (mocked);
   - repricing;
   - rate limiting;
   - missing key;
   - mobile width;
   - axe checks.
4. ONE optional end-to-end smoke test MAY run against a real local backend using presets and costs only.
5. THE new frontend tests SHALL NOT be collected by pytest, and the Python suite SHALL keep the Python_Baseline.
6. THE unit and component tests SHALL also cover:
   - the pending, recalculating, failure and baseline-reuse states of 6.8 to 6.14;
   - the Diagram_Grammar parser, including a round trip from parsed graph to the same node and edge sets, rejection of every line outside the grammar, and the limits of 15 nodes and 30 edges;
   - the exact-match join of 17.5 and the "No priced lines for this service" case;
   - the Composition_Bar views, with unknown lines drawn as dashed outlines and never as zero;
   - the line-items filter, sort and expand behaviour;
   - the `compareToBaseline` states in Requirement 19;
   - Selection sharing, Esc clearing and URL hash parsing of the Selection, including a hostile hash value;
   - the keyboard operation of the Explorer, tabs, segmented controls and popovers.
7. THE end-to-end tests SHALL additionally cover a keyboard-only run of the demo flow, both themes, widths of 360 px and 1280 px, the Sample_Preview with the API available and unavailable, and a check that the landing page does not download Mermaid.
8. THE test suite SHALL include a Reduced_Motion test for every motion in Requirement 14 with `matchMedia` mocked.

### Requirement 12: Documentation, steering and delivery

**User Story:** As a maintainer, I want the frontend documented and the project rules updated with my approval, so that the repository stays consistent.

#### Acceptance Criteria

1. THE design document SHALL give exact proposed wording for `.kiro/steering/structure.md` and `.kiro/steering/tech-stack.md`, the narrow `workflow.md` change and the new `.kiro/steering/frontend-design.md` (approved, D8), plus any other steering conflict found, including the changes to the 150 ms transition cap, the "no decorative motion" rule, the "no numbers on the landing page" rule, the "Mermaid only" renderer rule and the palette. Steering SHALL NOT be edited until the wording is approved.
2. THE implementation SHALL install npm packages only after approval of the dependency list and versions, and SHALL commit a `package-lock.json`.
3. THE README SHALL gain exactly two narrowly scoped changes: a short "Run the web app" section, and a minimal `frontend/` entry in the existing project-structure section. No other README text SHALL change.
4. THE implementation SHALL NOT commit or push without explicit approval.

### Requirement 13: Design tokens and visual identity

**User Story:** As a student, I want a consistent, readable interface in light and dark themes, so that figures and states are easy to read.

#### Acceptance Criteria

1. THE App SHALL define the Tokens of Design_System section 10 as CSS custom properties named `--s2c-*`: the light and dark palette (page, surface, surface-2, hover, selected, rule, control, text, text-2, ink, ink-hover, on-ink, danger, warn, free, disabled, focus), the chart tokens (known, free, unknown, baseline), the six category tokens, the type scale, the spacing scale, the radii, the elevation and the focus ring.
2. THE App SHALL map the Tokens into Tailwind through `@theme inline` and SHALL keep the Tailwind default palette and shadows cleared.
3. THE App SHALL use radius 2 px for controls, 4 px for panels, and a fully rounded radius only for severity and evidence markers.
4. THE App SHALL use flat surfaces with one neutral shadow only on floating layers (tooltip, popover, drawer, dialog).
5. THE App SHALL show every figure in monospace tabular numerals, and SHALL use system font stacks only, with no web-font download.
6. THE App SHALL NOT use gradients, glow, glass effects, emoji, uppercase tracked labels (other than the words HIGH, MEDIUM and LOW without tracking), or "AI-powered" badges.
7. THE token tests SHALL verify the contrast of every text and background pair at 4.5:1 or more, and of every control boundary, chart marker and focus ring pair at 3:1 or more, in the light and dark themes, for all pairs listed in Design_System section 10.1 and for the category tokens on their grounds.
8. THE token tests SHALL NOT lower a threshold or remove a pair that the existing token tests cover.
9. WHEN the `selected` surface is used, THE App SHALL add a 2 px `ink` rule or outline, because the `selected` surface alone is below 3:1 against `surface`.
10. THE App SHALL leave the Streamlit appearance (`.streamlit/config.toml`, `app.py`) unchanged.
11. THE App SHALL draw all icons, markers and illustrations as hand-authored inline SVG using `currentColor`, and SHALL NOT use an icon library.
12. THE App SHALL use the theme chosen by `prefers-color-scheme` on first load and SHALL provide a header toggle that stores only the theme choice.

### Requirement 14: Motion

**User Story:** As a student, I want motion that explains what changed, so that the interface feels responsive without distracting me.

#### Acceptance Criteria

1. THE App SHALL define motion duration tokens in three classes: micro-interactions of about 100 ms to 180 ms, functional transitions of about 180 ms to 300 ms, and expressive transitions of about 300 ms to 500 ms.
2. THE App SHALL use expressive transitions only for the landing hero drawing, the one-time edge-direction marker in the Explorer, the Title_Block rule on the first appearance of a new Audit_Result, and the landing-to-planner view transition.
3. THE App SHALL keep each one-shot expressive animation of a single element within about 300 ms to 500 ms, and SHALL separate staggered elements by at most 120 ms.
4. THE App SHALL animate only named properties such as opacity, transform and colour, SHALL NOT use `transition-all`, and SHALL NOT animate `width`, `height`, `top` or `left`.
5. THE App SHALL use motion only to show a state change, a relationship or progress, and SHALL NOT use purposeless motion.
6. WHEN the page settles after a motion, THE App SHALL show no looping motion, except an indeterminate progress indicator while a request is running.
7. WHERE Reduced_Motion is active, THE App SHALL replace every travel, draw, scale, rotation and indeterminate progress animation with an instant change or a static text equivalent, and SHALL keep all functionality available.
8. WHEN a monetary figure changes after an API response, THE App SHALL change it by a crossfade of the old and new API values of 180 ms and SHALL NOT display any intermediate value.
9. WHEN content replaces a skeleton, THE App SHALL fade the content in from an opacity of at least 0.6, with rows staggered by 40 ms for at most 6 rows.
10. THE App SHALL make all content readable from the first frame of any transition, with transforms of at most 8 px.
11. THE App SHALL animate bars only with `transform: scaleX()` from a fixed origin.

### Requirement 15: Results workspace, evidence and signature

**User Story:** As a student, I want every result to show where it came from and how sure each number is, so that I do not mistake an estimate for a quote.

#### Acceptance Criteria

1. THE App SHALL show a Title_Block at the top of every result with the project name, the source, the users value, the exchange rate with its label, the price-list date from `GET /api/health` when available, and the Revision.
2. THE Title_Block SHALL show "At 5,000 users (baseline)" for the baseline and "At 20,000 users · Revision 3" for any other users value, with the actual users value and Revision number in place of the examples.
3. WHEN a new Audit_Result arrives, THE App SHALL reset the Revision to 1.
4. THE App SHALL give each Sheet an identifier in the form `S-01` with its plain name as the heading, in the order of 4.13.
5. THE App SHALL scale bars by the ratio of a Cost_Line's API `net_cost_usd` to the largest `net_cost_usd` in the same view, for drawing only, and SHALL NOT print any computed figure or percentage.
6. THE results Title_Block SHALL show the signature line "Gemini proposed the architecture. Python priced it." for a Gemini_Result and "Illustrative sample, not Gemini output. Python priced it." for a Sample_Result.
7. THE App SHALL show the Evidence_Level of each value as a word and a shape, with colour only as reinforcement, as follows:
   - known cost: the USD amount with a solid square marker;
   - within free allowance: "$0.00 (within verified free allowance)" with a ring marker;
   - price not verified: "unknown (billable usage, price not verified)" with a dashed ring marker;
   - allowance cannot be applied: "unknown (free allowance cannot be applied)" with a dashed ring marker with a slash;
   - estimate: the word "estimate" with a dotted underline on every monthly quantity;
   - fallback rate: the API `rate.label` in an outlined warning tag;
   - sample: "Illustrative sample, not Gemini output" in an outlined tag.
8. THE App SHALL use the words "price checked <date>" and "known cost" and SHALL NOT use "verified cost", "verified total" or "exact bill".
9. WHEN `rate.live` is false, THE App SHALL show the fallback-rate warning in the Title_Block, in S-01 and in S-06.
10. WHEN a user opens the information control `(i)` next to a key figure, THE App SHALL open a popover that names the API field the figure comes from and the assumption behind it, closes with Esc or an outside click, and returns focus to the control.
11. THE App SHALL show the key figures of 4.5 as a compact row and SHALL NOT use equal-weight cards with mini charts.
12. THE S-05 severity marker SHALL be a filled triangle for HIGH, a filled circle for MEDIUM and an open triangle for LOW, each followed by its word.
13. THE S-04 sheet SHALL show, for each step, the rows Alternative, Eligibility, Region and Limits, and SHALL end with "Free allowances are not guaranteed zero-cost hosting. Usage beyond them is billed."
14. THE S-06 sheet SHALL group its content into unknown lines, dropped pricing keys, notes, assumptions and the fallback-rate warning, each group as an expandable section with a count, and SHALL link each unknown line to its row in S-02.

### Requirement 16: Cost exploration

**User Story:** As a student, I want to explore which line items drive my bill, so that I understand where cost comes from.

#### Acceptance Criteria

1. THE S-01 Composition_Bar SHALL offer three views through a segmented control: "Composition", "By line" and "Free vs paid".
2. THE "Composition" view SHALL draw paid lines as solid segments scaled by API `net_cost_usd`, one ring per line within a free allowance, and one dashed block of fixed width labelled with the number of lines whose price is not verified.
3. THE "By line" view SHALL draw one row per Cost_Line sorted by API `net_cost_usd`, with lines of unknown cost last as dashed outlines that show their status text.
4. THE "Free vs paid" view SHALL list three groups: "Paid", "Within free allowance", and "Price not verified or allowance not applied", each with its count of lines and its lines with their API amounts.
5. THE Composition_Bar SHALL draw every Cost_Line whose cost is null as a dashed empty outline with no length claim, and SHALL NEVER draw it as zero.
6. THE Composition_Bar SHALL print only API values and counts of lines, and SHALL NOT print any percentage, share or computed subtotal.
7. THE Composition_Bar SHALL NOT be a donut or pie chart.
8. WHEN a user hovers or focuses a segment, THE App SHALL show a tooltip with the service, the item, the API amount and the status words; WHEN the user clicks it or presses Enter or Space, THE App SHALL select the line.
9. WHEN every line is within a free allowance and nothing is unknown, THE Composition_Bar SHALL show only rings and the sentence from 4.4.
10. THE S-02 line-items table SHALL be a native table with columns "Service and item", "Monthly usage (estimate)", "Before free tier", "After free tier" and "Status", with figures right-aligned.
11. THE S-02 table SHALL offer a filter with the options "All", "Paid", "Within free allowance" and "Not priced", each with its count of lines, and SHALL offer sorting by the "After free tier" API value and by service name, with `aria-sort` on the sorted column.
12. WHEN a user expands a row, THE App SHALL show the monthly quantity, the free allowance, the paid quantity, the item label, and the `audit.usage` assumptions whose `pricing_key` equals the line's key, all from the API.
13. THE S-02 sheet SHALL show the "price not verified" explanation and the dropped keys below the table.
14. THE Composition_Bar and the S-02 table SHALL be drawn without any browser arithmetic on money other than the drawing scale of 15.5.
15. WHERE the S-02 row sorting changes the row order, THE App SHALL reorder the rows without a layout animation library.

### Requirement 17: Architecture explorer

**User Story:** As a student, I want to click through my architecture, so that I can see what each part is and what it connects to.

#### Acceptance Criteria

1. THE Explorer SHALL parse only `diagram.mermaid` with a strict parser of the Diagram_Grammar, and SHALL accept at most 15 nodes and 30 edges.
2. THE Explorer SHALL draw the parsed graph as React-rendered SVG in a layered top-down layout, with labels as escaped text nodes, edges as paths, and nodes as focusable elements with `role="button"` and `tabindex`.
3. IF any line of `diagram.mermaid` falls outside the Diagram_Grammar, or the node or edge limit is exceeded, or parsing fails, THEN THE App SHALL render the Mermaid diagram of Requirement 5 and the `diagram.text` connection list instead of the Explorer.
4. WHEN a user selects a node by click, Enter or Space, THE Explorer SHALL highlight the node and its direct neighbours, dim all other nodes, and show the node label and two lists, "Receives from" and "Sends to", with the edge labels.
5. THE App SHALL list the cost lines of a selected component as those Cost_Lines whose `service_name` exactly equals the component's `cloud_service`, with the API amount and status words of each, and SHALL use no fuzzy or similarity matching.
6. IF no Cost_Line matches a component, THEN THE App SHALL show "No priced lines for this service" in the detail of that component.
7. THE Explorer SHALL NOT link a diagram node to an audit component or to a cost, and the node detail SHALL state "Diagram labels come from the proposal; see Components for services and costs."
8. WHEN a user hovers or focuses a node or a component row, THE App SHALL show a preview highlight and a tooltip with the label and the category or connection count.
9. WHEN a user selects a node, THE Explorer SHALL move a marker once along each outgoing edge.
10. WHEN a user presses Esc or activates an empty area of the diagram frame, THE App SHALL clear the Selection.
11. WHEN a user activates "Show cost in Line items" in a component detail, THE App SHALL scroll to S-02, filter the table to that service and highlight its rows.
12. THE App SHALL show each component with its category as a word and a marker shape: a square for compute, a cylinder for database, stacked bars for storage, a diamond for networking, a shield for security and a circle for other.
13. THE Explorer SHALL announce each node to assistive technology as its label with the counts of incoming and outgoing edges.
14. WHERE the drawing exceeds its frame, THE Explorer SHALL provide "+", "−" and "Fit" buttons and the keys `+`, `-` and `0`, and SHALL NOT require drag or pinch.
15. WHILE the diagram loads, THE App SHALL show a skeleton frame at the final aspect ratio.
16. THE S-03 sheet SHALL show the diagram frame and the component list side by side at widths of 1024 px and above, with the connection list in a disclosure under the diagram.

### Requirement 18: Shared selection

**User Story:** As a student, I want one selection that follows me across the chart, the table and the components, so that I can trace a cost to its source.

#### Acceptance Criteria

1. THE App SHALL keep one Selection per result, of kind line, service, component or node, or no Selection.
2. WHEN the Selection is a line, THE App SHALL outline its segment in the Composition_Bar and highlight its row in S-02.
3. WHEN the Selection is a service or a component, THE App SHALL outline the segments of that service, highlight its rows in S-02, and show the detail of the component whose `cloud_service` equals the service name exactly.
4. THE App SHALL reflect the Selection in the URL hash in the form `#select=<kind>:<key>`, with the key percent-encoded, and SHALL restore the Selection from the hash when the same result is shown.
5. IF the URL hash does not match the form of 18.4 or names an item that does not exist in the shown result, THEN THE App SHALL ignore the hash and show no Selection.
6. WHEN the user presses Esc, THE App SHALL clear the Selection and remove the hash.
7. WHEN the Selection changes, THE App SHALL announce the selected item and its number of cost lines once in the polite live region, and SHALL NOT scroll the page unless the user activates "Show in table".
8. THE App SHALL leave the Explorer and the cost views unchanged when the Selection is a node, because nodes are not linked to costs.
9. THE App SHALL clear the Selection when a new Audit_Result arrives.

### Requirement 19: Baseline comparison

**User Story:** As a student, I want to see my cost next to the 5,000-user baseline, so that I understand how growth affects the bill.

#### Acceptance Criteria

1. WHEN the users value differs from 5,000, THE App SHALL show a bullet graph below the PKR figure with one bar for the current `net_known_pkr` and a 2 px tick for the baseline `net_known_pkr`, each labelled with its API value.
2. THE bullet graph SHALL use a scale from 0 to the larger of the two API values, for drawing only.
3. WHEN `compareToBaseline()` reports `compared`, THE App SHALL show its delta text below the graph ("+Rs. N vs 5,000-user baseline", "−Rs. N vs 5,000-user baseline" or "no change vs 5,000-user baseline", from the single delta subtraction of 6.6), with the direction taken only from `compareToBaseline()`, and `partialNote` when either side is partial. THE App SHALL NOT calculate or display a percentage change, share or ratio against the baseline (Requirement 10.4).
4. WHERE `compareToBaseline()` reports `at_baseline`, THE App SHALL show "This is the 5,000-user baseline" and no graph.
5. WHERE `compareToBaseline()` reports `unavailable` with reason `missing_baseline`, THE App SHALL show "Fetching the 5,000-user baseline..." while the extra request runs and then the graph.
6. WHERE `compareToBaseline()` reports `unavailable` with reason `rate_mismatch`, THE App SHALL show "The exchange rate changed between the two results, so they are not compared. Recalculate to compare."
7. THE App SHALL show an increase in neutral ink with a plus sign, never in green, and a decrease with a minus sign.

## Alignment notes

- **Source:** `docs/design/DESIGN-SYSTEM.md`, status "specification for review (Task 7C)", dated 2026-12-01.
- **Approved decisions applied:**
  - R1: differentiated motion durations (Requirement 14.1 to 14.4).
  - R2: "no purposeless motion", purposeful expressive motion, no looping motion after settling, Reduced_Motion (Requirement 14.5 to 14.7).
  - R3: API-derived numbers on the landing page only inside the labelled Sample_Preview, without Mermaid (Requirement 2.3, 2.6 to 2.12).
  - R4: the Explorer, tier B1, with node reveal limited to label and connections and the exact-match component-to-cost rule (Requirements 5.1, 10.8, 17).
  - R5: React design tokens, Streamlit appearance unchanged, contrast tests not weakened (Requirement 13).
  - R6: a tasks concern, handled in a later step; the features its tasks will build are covered by Requirements 13 to 19.
  - R7: pending and recalculation states while keeping the 400 ms debounce (Requirement 6.8 to 6.16).
  - Revision wording "At 20,000 users · Revision 3" (Requirement 15.2). The Design_System draft wording "rev 3" is replaced.
  - C1 and C3 deferred, so no API change and no per-service subtotals, shares or donuts (Requirements 1.7, 16.7).
  - Streamlit restyling not approved (Requirement 13.10).
- **Motion bands (R1):** Requirement 14 and Design_System section 9.2 use the same approved bands: micro-interactions 100 ms to 180 ms, functional transitions 180 ms to 300 ms, and expressive transitions of about 300 ms to 500 ms per element, one-shot and used selectively, with staggered elements separated by at most 120 ms (Requirement 14.1 to 14.3). There is no remaining deviation.
- **Interpretations to confirm with the next design step:**
  - The Revision starts at 1 for the Audit_Result's own costs and increases by 1 per completed reprice (Glossary, Requirement 6.11).
  - The URL hash that holds the Selection is treated as navigation state and not as stored data (Requirement 10.7).
- **Still needing user approval:** no decision in this document is waiting for approval. The steering files, `design.md` and `tasks.md` still describe the earlier design and are updated in later steps (Requirement 12.1).
