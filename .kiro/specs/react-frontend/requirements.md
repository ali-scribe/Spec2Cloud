# Requirements Document

## Introduction

Phase 3 adds a React + TypeScript single-page app in `frontend/` that talks to the existing FastAPI backend (Phase 2, commit `fa5f85d`). It gives Pakistani students and budget-limited builders a polished way to:

- describe an app or pick an offline preset;
- see the architecture, the estimated monthly bill in PKR, the free-tier path and the hidden cost traps;
- reprice for a different number of users without calling Gemini again.

The browser is a presentation layer only. Every price, total, exchange rate, preset, diagram check and Gemini call comes from the backend. The backend, the core, `pricing.json` and the Streamlit app stay unchanged and keep working.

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

## Requirements

### Requirement 1: Separate frontend project, unchanged backend

**User Story:** As a maintainer, I want the frontend isolated in its own folder, so that the backend, the core and Streamlit keep working exactly as before.

#### Acceptance Criteria

1. THE App SHALL live in `frontend/` with its own `package.json`, and SHALL NOT add files outside `frontend/` except those this spec lists explicitly (steering, `.gitignore`, pytest collection config and the README section, each after approval).
2. WHILE Phase 3 is implemented, THE Protected_Files SHALL remain unchanged, verified with `git diff --stat fa5f85d`.
3. WHEN the Python suite runs after any task, THE results SHALL equal the Python_Baseline by test name.
4. THE App SHALL use only the four existing endpoints with their existing request and response shapes. It SHALL NOT require a backend change.
5. IF a feature needs data the API does not provide, THEN THE design SHALL document the gap and THE App SHALL NOT invent the data.

### Requirement 2: Landing page

**User Story:** As a student visiting for the first time, I want to understand what Spec2Cloud does in a few seconds, so that I trust it and start planning.

#### Acceptance Criteria

1. THE landing page SHALL show the product name, the value proposition ("Describe your app. See your cloud architecture, estimated monthly bill in PKR, free deployment path, and hidden cost traps before spending a single rupee."), and a primary "Start planning" action that opens the planner.
2. THE landing page SHALL show the three presets from `GET /api/presets` as one-click examples, labelled with `sample_label`.
3. THE landing page SHALL NOT display any price, quota, rate or statistic that did not come from the API in the current session.
4. IF `GET /api/presets` fails, THEN THE landing page SHALL still render its static content and SHALL show a short, non-blocking notice that samples are unavailable.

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

### Requirement 5: Architecture diagram

**User Story:** As a student, I want to see my architecture as a diagram, so that I understand how the pieces connect.

#### Acceptance Criteria

1. THE App SHALL render only `diagram.mermaid` from the Audit_Result, which the core has already rebuilt and sanitised. It SHALL NOT render `audit.mermaid_diagram` from any other source.
2. THE diagram renderer SHALL use Mermaid (approved, D1) with `securityLevel: "strict"`, `startOnLoad: false` and HTML labels off. No other security level SHALL be configurable.
3. THE App SHALL always offer the plain-text alternative from `diagram.text`, and SHALL use it as the image's accessible description.
4. WHEN `diagram.valid` is false, THE App SHALL show "Diagram simplified for safety."
5. IF the diagram fails to render in the browser, THEN THE App SHALL show the text alternative and a short notice instead of crashing.
6. THE Mermaid library SHALL be loaded only when a diagram is first shown, so the landing page does not download it.

### Requirement 6: Repricing without Gemini

**User Story:** As a student, I want to move the users control and see the new bill quickly, so that I can plan for growth without spending Gemini quota.

#### Acceptance Criteria

1. WHEN the users value changes on the results page, THE App SHALL request `POST /api/costs` with `{"usage": audit.usage, "users": users}`. The `usage` items SHALL be sent exactly as received in the Audit_Result.
2. THE App SHALL NOT call `POST /api/audits` or Gemini when repricing.
3. THE App SHALL wait 400 ms after the last change before requesting (debounce), and SHALL cancel any superseded request, so that only the latest value updates the page.
4. THE App SHALL replace the displayed Cost_Result only with the API response. It SHALL NOT compute prices, allowances, totals or PKR conversions in the browser.
5. WHILE a reprice is in progress, THE previous figures SHALL stay visible and be marked as updating.
6. WHEN users differs from 5,000, THE App SHALL show the change against the 5,000-user baseline as "+Rs. N vs 5,000-user baseline" or "−Rs. N …". N is the difference between two API-provided `net_known_pkr` values; the baseline comes from the Audit_Result when it was requested at 5,000, otherwise from one extra `POST /api/costs` at 5,000. An increase SHALL never be shown in green. *(Approved, D3: the baseline comes only from `POST /api/costs` or the Audit_Result; the browser never prices.)*
7. IF a reprice fails, THEN THE App SHALL keep the last good figures, mark them as not matching the selected users value, and show the error per Requirement 7.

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

### Requirement 8: Responsive layout

**User Story:** As a student on a phone or laptop, I want the app to work on my screen, so that I can plan anywhere.

#### Acceptance Criteria

1. THE App SHALL be usable at 360 px, 768 px, 1280 px and 1920 px widths with no horizontal page scroll. The cost table and the diagram MAY scroll inside their own containers.
2. AT widths of 1024 px and above, THE results SHALL show the diagram and the cost information side by side or one above the other, without hiding the cost before/after columns. At smaller widths they SHALL stack.
3. Touch targets SHALL be at least 44 × 44 CSS pixels on small screens.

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
6. Automated axe checks SHALL report no serious or critical violations on the landing, planner and results pages.

### Requirement 10: Security

**User Story:** As a maintainer, I want the frontend to keep secrets and untrusted content safe, so that a public deployment is not a risk.

#### Acceptance Criteria

1. THE App SHALL NOT contain, read or send the Gemini API key. No environment variable with `KEY`, `SECRET` or `TOKEN` in its name SHALL be exposed to the build (`VITE_*`).
2. THE App SHALL render all API text (names, descriptions, notes, assumptions, dropped keys, risks, messages) as text nodes only. `dangerouslySetInnerHTML` SHALL NOT be used anywhere except the Mermaid SVG insertion in the diagram component.
3. THE App SHALL NOT turn API text into links or HTML.
4. THE App SHALL NOT compute or adjust prices, totals or conversions. Only formatting and the single delta subtraction in 6.6 are allowed.
5. THE App SHALL send requests only to its own origin (`/api/...`) or a configured `VITE_API_BASE_URL`, and SHALL send no credentials or cookies.
6. THE production build SHALL be compatible with a Content-Security-Policy of `default-src 'self'`, with `connect-src` set to the API origin. Any extra directive Mermaid needs SHALL be verified and documented.
7. THE App SHALL NOT store audit results, descriptions or keys in `localStorage`, `sessionStorage` or cookies. Theme preference is the only persisted value. *(Approved, D5.)*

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

### Requirement 12: Documentation, steering and delivery

**User Story:** As a maintainer, I want the frontend documented and the project rules updated with my approval, so that the repository stays consistent.

#### Acceptance Criteria

1. THE design document SHALL give exact proposed wording for `.kiro/steering/structure.md` and `.kiro/steering/tech-stack.md`, the narrow `workflow.md` change and the new `.kiro/steering/frontend-design.md` (approved, D8), plus any other steering conflict found. Steering SHALL NOT be edited until the wording is approved.
2. THE implementation SHALL install npm packages only after approval of the dependency list and versions, and SHALL commit a `package-lock.json`.
3. THE README SHALL gain exactly two narrowly scoped changes: a short "Run the web app" section, and a minimal `frontend/` entry in the existing project-structure section. No other README text SHALL change.
4. THE implementation SHALL NOT commit or push without explicit approval.
