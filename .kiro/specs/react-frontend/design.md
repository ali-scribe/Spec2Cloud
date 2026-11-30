# Design Document

## Overview

Phase 3 adds `frontend/`, a React 19 + TypeScript single-page app built with Vite. It has two routes:
- **`/`**: a landing page.
- **`/plan`**: a planner workspace, holding the input panel and the results dashboard.

The app calls the four Phase 2 endpoints and renders their JSON. It does no pricing, conversion or validation that the backend does not already own, apart from client-side hints that mirror backend limits. The backend, the core, `pricing.json` and Streamlit stay untouched.

### Facts checked before this design (2026-11-30)

- **Git:** `main` at `fa5f85d` ("add FastAPI backend for Spec2Cloud"), level with `origin/main`. The working tree was clean. The Phase 2 commit contains `backend/`, both backend requirements files, 12 API test files and the Phase 2 spec.
- **No frontend exists.** There is no `frontend/`, `package.json`, `vite.config.*` or `tsconfig*.json`.
- **Toolchain:** Node 24.15.0 and npm 11.12.1. These satisfy every engine range below, including `jsdom ^24.15.0`.
- **Contracts:** taken from `backend/schemas.py`, `backend/routes.py`, `backend/errors.py`, `backend/limits.py`, `spec2cloud/schemas.py`, `spec2cloud/fx.py` and the Phase 2 tests (`tests/test_api_*.py`), not assumed.
- **Root configuration risks:**
  - `.gitignore` does not ignore `node_modules/` or `dist/`.
  - The repo had no pytest configuration, so `python -m pytest` collected from the repo root (decision D7). **Correction, verified in task 2.3:** pytest's default `norecursedirs` already skips `node_modules` and `dist`. The new `pytest.ini` (`testpaths = tests`) still limits collection to `tests/`, which also covers any other folder in `frontend/`.
- **Streamlit wording rules** (summary label, the Rs. 0 caption, the partial-estimate notice, model attribution, the delta against the 5,000-user baseline, status words) were read from `app.py` lines 99–105, 239–308, 316–350 and 384–405. The React app reproduces them as presentation logic.

## Actual API contracts

All endpoints are under `/api`. Requests must send `Content-Type: application/json`; a missing or non-JSON content type returns 422. All error responses use Error_Body.

### TypeScript types (`src/api/types.ts`)

```ts
export type Severity = "High" | "Medium" | "Low";
export type ComponentCategory = "compute" | "database" | "storage" | "networking" | "security" | "other";
export type Period = "day" | "month";
export type LineStatus = "paid" | "within_free_allowance" | "unknown_price" | "unknown_allowance";

export interface HealthResponse { status: "ok"; gemini_configured: boolean; pricing_last_verified: string | null }

export interface PresetInfo { name: string; description: string }
export interface PresetsResponse { presets: PresetInfo[]; sample_label: string }

export interface Component { name: string; purpose: string; cloud_service: string; category: ComponentCategory }
export interface UsageItem {
  service_name: string; pricing_key: string; baseline_quantity: number;
  period: Period; usage_unit: string; assumption: string;
}
export interface FreeTierStep {
  service_name: string; alternative: string; eligibility_notes: string;
  region_notes: string; limits_and_overage: string;
}
export interface Risk { severity: Severity; title: string; explanation: string; mitigation: string }
export interface CloudAudit {
  project_name: string; project_summary: string; mermaid_diagram: string;
  components: Component[]; usage: UsageItem[]; free_tier_path: FreeTierStep[];
  risks: Risk[];            // exactly 3
  assumptions: string[];
}

export interface LineCost {
  service_name: string; pricing_key: string; item_label: string; usage_unit: string;
  quantity_monthly: number;
  free_allowance_monthly: number | null; paid_quantity_monthly: number | null;
  gross_cost_usd: number | null;   // null = unknown, never 0
  net_cost_usd: number | null;     // null = unknown, never 0
  status: LineStatus;
}
export interface CostSummary {
  users: number; rate_pkr: number; lines: LineCost[]; dropped_keys: string[];
  gross_known_usd: number; net_known_usd: number; unknown_line_count: number;
  net_known_pkr: number; gross_known_pkr: number; has_unknown: boolean; notes: string[];
}
export interface RateInfo { rate: number; live: boolean; label: string }
export interface Coverage { priced_services: number; total_services: number; unknown_services: string[] }
export interface CostResult { summary: CostSummary; rate: RateInfo; coverage: Coverage }

export interface Diagram { mermaid: string; valid: boolean; text: string[] }
export interface AuditResponse {
  source: "sample" | "gemini"; sample_label: string | null;
  model_used: string | null; used_fallback: boolean; notices: string[];
  audit: CloudAudit; diagram: Diagram; highest_severity: Severity; costs: CostResult;
}

// Requests: exactly these fields; the backend rejects any other field with 422.
export type AuditRequest =
  | { preset: string; users?: number }
  | { description: string; users?: number };
export interface CostRequest { usage: UsageItem[]; users: number }

export interface ErrorDetail { loc: (string | number)[]; msg: string }
export interface ErrorBody { error: { kind: string; message: string; details: ErrorDetail[] } }
```

### Endpoint contracts

| Endpoint | Request | 200 | Errors (status → backend kind) |
|---|---|---|---|
| `GET /api/health` | none | `HealthResponse` | 500 `internal_error`. Exempt from rate limits. |
| `GET /api/presets` | none | `PresetsResponse`, names in fixed order: Campus Carpool FYP, Lahore Food Rescue, E-Commerce MVP | 429 `rate_limited`, 500 |
| `POST /api/audits` | `AuditRequest`: exactly one of `preset` or `description`; `users` is a strict integer from 100 to 100,000, default 5,000 | `AuditResponse` | 413 `payload_too_large`; 422 `validation_error` or `input` (description not 15–4,000 characters after trimming); 429 `rate_limited` or `quota`; 502 `invalid_key`, `network`, `bad_output`, `api_error`; 503 `missing_key`, `model_unavailable`; 500 `internal_error` or `unknown` |
| `POST /api/costs` | `CostRequest`: 1–15 usage items, each a core `UsageItem` with `baseline_quantity` from 0 to 1e12; `users` required, 100–100,000 | `CostResult` | 413, 422 `validation_error`, 429 `rate_limited`, 500 |

Other API behaviour the frontend must respect:
- **Error kinds in the table are backend kinds.** FastAPI sends them in the Error_Body `error.kind` field. Routing errors add `not_found` (404) and `method_not_allowed` (405). The frontend adds its own classifications only when no Error_Body exists (see "API client rules"); FastAPI never sends those.
- **Rate limits:** per client IP, 60 requests per 60 s on every `/api/` path except health. Description audits also count against 5 per 60 s, even when the core rejects the description length. A 429 `rate_limited` carries a `Retry-After` header in whole seconds.
- **Gemini quota:** a `quota` 429 means Gemini itself is rate-limited. It has no `Retry-After`, and its message explains the per-project limits.
- **Body limit:** 16,384 bytes. A 4,000-character description always fits.
- **Validation details:** `details[].loc` starts with `"body"` (for example `["body", "users"]`). Messages never echo submitted values.
- **Unknown pricing keys** are dropped by the core and listed in `summary.dropped_keys` and `summary.notes`. These strings can come from the client or from Gemini, so they are untrusted text.
- **CORS** is off by default. During development the Vite proxy makes requests same-origin, so no backend setting is needed.

### API gaps (documented, not invented)

| Wanted feature | Gap | Phase 3 handling |
|---|---|---|
| `cloud-audit.md` download (Streamlit has it) | No export endpoint. `to_markdown` lives only in the core. | Not offered in Phase 3. Optional future backend endpoint (`POST /api/exports`) needs separate approval (D4). |
| PKR per cost line | The API gives USD per line and PKR totals only. | Lines are shown in USD, as Streamlit does. Only the totals are shown in PKR. |
| Delta against 5,000 users | No delta field. | The Audit_Result already holds the 5,000-user figure when it was requested at 5,000. Otherwise one extra `POST /api/costs` at 5,000 is needed, and the two server totals are subtracted (D3). |
| Description length limits | Not in OpenAPI. The core enforces 15–4,000. | Client hint mirrors 15–4,000. The server's 422 `input` stays authoritative. |
| Model choice | Server-controlled by design. | No model picker. Attribution comes from `model_used`. |
| Persistence or shareable links | None. | Results live in memory. A reload returns to the planner (D5). |

## Architecture

### Project structure

```
frontend/
  index.html
  package.json                package-lock.json
  tsconfig.json               (strict; app)    tsconfig.node.json (vite/playwright config files)
  vite.config.ts              (react plugin, tailwind plugin, /api dev proxy, vitest config)
  eslint.config.js            playwright.config.ts
  public/favicon.svg
  src/
    main.tsx                  (createRoot, BrowserRouter)
    App.tsx                   (routes: "/", "/plan", "*")
    api/
      types.ts                (contracts above)
      client.ts               (request<T>(), ApiError, error parsing, Retry-After)
      endpoints.ts            (getHealth, getPresets, createAudit, calculateCosts)
      openapi.snapshot.json   (exported from the backend, read-only, for the contract test)
    hooks/
      useHealth.ts  usePresets.ts  usePlanner.ts  useReprice.ts  useDebouncedValue.ts  useTheme.ts
    lib/
      format.ts               (formatPkr, formatUsd, formatQuantity: formatting only)
      labels.ts               (summary label rules, line status words, attribution text)
      errors.ts               (kind → title, recovery actions)
      limits.ts               (MIN/MAX users, step, description limits: client hints)
    pages/
      LandingPage.tsx  PlannerPage.tsx  NotFoundPage.tsx
    components/
      layout/   AppShell  Header  Footer  ThemeToggle  LiveRegion
      ui/       Button  Card  Badge  Alert  Spinner  Stat  Field
      planner/  PlannerForm  DescriptionField  PresetPicker  UsersControl
      results/  ResultsView  ResultHeader  CostSummary  CostTable  ArchitecturePanel
                DiagramView  ComponentList  FreeTierPath  RiskList  HiddenCostTraps
                ErrorPanel  EmptyState
    styles/index.css          (Tailwind import + @theme tokens + base styles)
    test/setup.ts             (jest-dom, fetch mock helpers)
  tests/e2e/
    fixtures/                 (real API responses captured from the backend; see Testing)
    landing.spec.ts  planner.spec.ts  results.spec.ts  errors.spec.ts  a11y.spec.ts
```

Unit and component tests sit next to their files (`*.test.ts(x)`). The folders separate pages, components, the API client, types, hooks, state (inside the hooks), utilities (`lib/`), styles and tests. There are no stores, no context except the theme, and no service layer beyond `api/`.

### Routing

React Router (declarative mode) has three routes:
- **`/`**: `LandingPage`.
- **`/plan`**: `PlannerPage`. It accepts an optional `?preset=<name>` query param from the landing page and validates it against the preset list before using it.
- **`*`**: `NotFoundPage`.

Results are not a separate route, because they cannot be reloaded without persistence (D5). A static host must serve `index.html` for `/plan` (SPA fallback).

### State

The app uses React state only (D10):
- **`useHealth` and `usePresets`:** one `GET` each per app load, with an `AbortController`. No retry loops.
- **`usePlanner`:** a `useReducer` state machine, `idle → loading → success | error`. It holds `result: AuditResponse | null`, `error: ApiError | null`, `stale: boolean`, `users: number` and `lastRequest`.
  - A failure while a result exists sets `stale` (Requirement 7.8).
- **`useReprice(audit.usage, users)`:** debounces 400 ms, aborts the previous request, and calls `POST /api/costs`. It returns `{ costs, baseline, updating, error, matchesUsers }`.
  - The baseline is fetched once per result when `summary.users` is not 5,000 (D3).

### Request flow

```mermaid
sequenceDiagram
  participant U as User
  participant P as PlannerPage
  participant C as api/client
  participant B as FastAPI /api
  U->>P: pick preset or Generate
  P->>C: createAudit({preset|description, users})
  C->>B: POST /api/audits (JSON)
  B-->>C: AuditResponse | Error_Body
  C-->>P: result or ApiError(kind, message, retryAfter)
  U->>P: move Monthly users
  P->>C: calculateCosts({usage: audit.usage, users}) after 400 ms
  C->>B: POST /api/costs
  B-->>P: CostResult (replaces costs only)
```

### API client rules (`src/api/client.ts`)

- The base URL is `import.meta.env.VITE_API_BASE_URL ?? ""`, which means the same origin by default.
- Requests use `credentials: "omit"`, send `Accept` and `Content-Type: application/json`, and accept an `AbortSignal`.
- **Two sources of error kinds.** `ApiError.kind` holds either a backend kind or a frontend classification. `ApiError.fromBackend` tells them apart.
  - **Backend kinds** come from FastAPI in the Error_Body `error.kind` field (see "Endpoint contracts"). The client keeps the kind and message exactly as sent and sets `fromBackend: true`.
  - **Frontend classifications** are produced in `src/api/client.ts` when no valid Error_Body is available. FastAPI never sends them. Each has a fixed message from `CLIENT_ERROR_MESSAGES`, `fromBackend: false`, and never includes raw response text:
    - `backend_unavailable`: a 502, 503 or 504 without an Error_Body, for example from the Vite proxy when the API server is not running;
    - `unexpected`: any other non-2xx response without an Error_Body, or a request body that cannot be serialised;
    - `invalid_response`: a 2xx response that is not JSON or fails the runtime shape check in `src/api/guards.ts`;
    - `client_network`: `fetch` rejected (offline, DNS, refused connection or CORS), with `status` null;
    - `aborted`: the caller cancelled the request. It is never shown to the user.
- **Non-2xx responses:** the client parses the JSON. If it matches Error_Body, it throws `ApiError{status, kind, message, details, retryAfter, fromBackend: true}`, reading `retryAfter` from the `Retry-After` header in whole seconds. Otherwise it throws `backend_unavailable` for 502, 503 and 504, and `unexpected` for any other status.
- **`fetch` rejections:** these become `client_network`. An `AbortError`, or any rejection after the caller aborted, becomes `aborted`.
- **No logging.** The client never logs request bodies or responses.

### Presentation rules (`src/lib/labels.ts`, `src/lib/format.ts`)

- **`formatPkr(v)`:** "Rs. " plus `Intl.NumberFormat("en-US", {maximumFractionDigits: 0, roundingMode: "halfEven"})`. This matches Python's `f"{v:,.0f}"` (banker's rounding).
- **`formatUsd(v)`:** `null` gives "unknown". Values with `0 < v < 0.01` show 4 decimals, otherwise 2 decimals with grouping. This mirrors `fmt_usd`.
- **`formatQuantity(v)`:** whole number with grouping.
- **`summaryLabel(summary, unknownNames)`:** the exact rules from `app.py:239–256`, covered by unit tests with the same strings.
- **`lineStatusText(line)`:** the four strings in Requirement 4.7.
- **`attribution(result)`:** `sample_label`, or "Generated by {model_used || 'an unrecorded Gemini model'}" plus " (fallback model)".
- **`deltaText(current, baseline)`:** rounds the server difference with `halfEven`. It shows "no change vs 5,000-user baseline" or "+Rs. N / −Rs. N vs 5,000-user baseline". It is styled with a sign and words, never green for an increase.

## Component hierarchy

```
App
└─ AppShell (Header · LiveRegion · <Outlet> · Footer)
   ├─ Header: wordmark "Spec2Cloud", nav (Overview, Planner), API status (from /health), ThemeToggle
   ├─ Footer: "Estimates only, not a quote." · pricing source with pricing_last_verified · Free tier is not guaranteed
   ├─ LandingPage
   │  ├─ Hero: value proposition, "Start planning" (→ /plan), secondary "Try a sample"
   │  ├─ ValueProps: Architecture · Monthly bill in PKR · Free path and cost traps
   │  ├─ PresetShowcase: cards from /api/presets → /plan?preset=…
   │  └─ HowItWorks: Describe → Review architecture and bill → Reprice for growth
   ├─ PlannerPage (two-column ≥1024 px: input panel 360 px + results; stacked below)
   │  ├─ PlannerForm
   │  │  ├─ PresetPicker (3 cards, sample label)
   │  │  ├─ DescriptionField (textarea, count, 15–4,000 hint, field error)
   │  │  ├─ UsersControl (range + number input, 100–100,000, step 100)
   │  │  └─ Generate button (disabled with reason when Gemini is not configured)
   │  └─ ResultsView | EmptyState | ErrorPanel (+ stale banner)
   │     ├─ ResultHeader: project name, attribution Badge, notices (Alert), stale banner
   │     ├─ CostSummary: hero PKR Stat + caption, Priced services, Known cost (USD), Highest risk,
   │     │               delta, Partial estimate Alert, rate label (fallback warning if not live),
   │     │               UsersControl (repricing) + "Updating…" state
   │     ├─ CostTable: service/item · monthly usage · before free tier · after free tier · status words
   │     ├─ ArchitecturePanel: DiagramView (lazy Mermaid) · "Diagram as text" · ComponentList
   │     ├─ FreeTierPath: step cards + "not guaranteed zero-cost" note
   │     ├─ RiskList: 3 cards, severity word badge, title, explanation, "Fix:" line (mono)
   │     └─ HiddenCostTraps: unknown lines · dropped keys · notes · assumptions · fallback-rate warning
   └─ NotFoundPage
```

## UI design direction and design system

**Character:** a technical, trustworthy developer tool. It has a dark default with a separate light palette, dense but calm layouts, and numbers and diagrams in focus. There are no stock illustrations or decorative gradients. Motion is limited to state transitions of at most 150 ms, and is off with `prefers-reduced-motion`.

**Tokens:** these reuse the approved and contrast-checked Streamlit palettes from `.kiro/steering/design.md`, so both apps share one identity. They are defined as CSS variables in `@theme` (Tailwind v4).

| Token | Dark | Light |
|---|---|---|
| `--color-page` | `#0f131c` | `#f6f8fa` |
| `--color-surface` (cards) | `#181c24` | `#ffffff` |
| `--color-surface-2` (panels) | `#262a33` | `#eef2f5` |
| `--color-border` (decorative) | `#3c4947` | `#c3ccd5` |
| `--color-border-strong` (controls, added in task 4) | `#667c78` | `#75899e` |
| `--color-text` | `#dfe2ee` | `#1b2330` |
| `--color-primary` (buttons, white text) | `#0f766e` | `#0f766e` |
| `--color-link` | `#4fdbc8` | `#0f766e` |
| `--color-warn` (amber) | `#ffb95f` | `#a14b00` |
| `--color-danger` | `#ffb4ab` | `#b42318` |
| `--color-warn-text` | `#f5c451` | `#6b4700` |

- **Typography:** system UI sans stack, and a monospace stack for numbers, units, keys and "Fix:" lines. No web-font download, which keeps the offline demo working.
- **Scale and layout:** type sizes 12/14/16/20/24/32/40 px. Radius 8 px, an 8 px spacing grid, borders instead of shadows. The content width is capped at 1280 px.
- **Colour semantics:**
  - amber is used for partial or unknown values and warnings;
  - danger is used for HIGH risk and errors;
  - teal is used for actions and links.

  Every coloured element also carries a word or sign.
- **Hero figure:** `net_known_pkr` at 40 px in mono, the label above it and the captions below. USD is secondary at 14 px.
- **Theme:** follows `prefers-color-scheme`, with a toggle in the header. The toggle choice is the only value stored, in `localStorage` (Requirement 10.7).

## Dependencies

The versions are from the npm registry, checked on 2026-11-30. Each is pinned with `~` to the checked minor, and `package-lock.json` is committed.

| Package | Version | Kind | Why it is needed |
|---|---|---|---|
| `react`, `react-dom` | ~19.3.1 | runtime | UI library |
| `react-router` | ~8.5.3 | runtime | Two real pages and browser back/forward. Needs React ≥ 19.2.7. (D2) |
| `mermaid` | ~12.4.0 | runtime (lazy) | Same renderer family as Streamlit's `st.mermaid_chart`, and the API sends Mermaid text. It is large (about 130 MB unpacked), so it is loaded with dynamic `import()` only on the results page. (D1) |
| `vite` | ~8.4.0 | dev | dev server, proxy, build |
| `@vitejs/plugin-react` | ~6.3.0 | dev | React support for Vite 8 |
| `tailwindcss`, `@tailwindcss/vite` | ~4.3.5 | dev | Design tokens and utility CSS without a component library |
| `typescript` | ~6.0.3 | dev | **Not 7.0.** `typescript-eslint` 8.74 supports `typescript <6.1.0` only. (D6) |
| `eslint`, `@eslint/js`, `globals`, `typescript-eslint`, `eslint-plugin-react-hooks` | eslint ~10.16.0, @eslint/js ~10.0.1, globals ~17.14.0, typescript-eslint ~8.74.0, react-hooks ~7.1.1 | dev | Lint with hooks rules. A `no-restricted-syntax` rule bans `dangerouslySetInnerHTML` outside `DiagramView`. |
| `@types/react`, `@types/react-dom` | ~19.3.x | dev | types |
| `vitest` | ~5.1.2 | dev | unit and component tests (supports Vite 8) |
| `jsdom` | ~31.0.1 | dev | DOM for Vitest. Needs Node ^24.15. |
| `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event`, `@testing-library/jest-dom` | 16.3.x, 10.4.x, 14.6.x, 8.0.x | dev | Component tests. `jest-dom` 8 requires Vitest 5. |
| `@playwright/test` | ~1.65.1 | dev | End-to-end tests. Needs a one-time Chromium download (`npx playwright install chromium`). (D9) |
| `@axe-core/playwright` | ~4.14.1 | dev | Automated accessibility checks |

**Not chosen:**
- **TanStack Query:** four endpoints and no cache invalidation; small hooks are enough (D10).
- **Redux, Zustand or other state libraries.**
- **Component kits (MUI, shadcn):** heavy, or need extra Radix packages; the design system above is small.
- **Icon libraries:** a few inline SVGs.
- **Axios:** `fetch` is enough.
- **openapi-typescript:** an extra tool; a contract snapshot test covers drift instead.
- **MSW:** Playwright route interception and `vi.fn` fetch mocks are enough.
- **Prettier:** optional, not proposed; ESLint plus editor formatting.

## Security

- **No secrets in the browser.** No key, token or secret exists or is sent. The only `VITE_*` variable is `VITE_API_BASE_URL`. A build test checks `dist/` for the variable names `GEMINI_API_KEY` and `S2C_` and for the Google API key pattern `AIza[0-9A-Za-z_-]{35}`. It never reads `.env`.
- **Untrusted text is rendered as text only.** React escapes text by default. `dangerouslySetInnerHTML` is banned by lint everywhere except `DiagramView`. No API string is turned into a link, Markdown or HTML. Hostile strings (`<img onerror>`, `javascript:` and Markdown) are tested in component tests and must appear literally.
- **Mermaid:**
  - Input is `diagram.mermaid` only, already rebuilt by the core to `graph TD`, plain ids and sanitised labels.
  - Config is `securityLevel: "strict"`, `htmlLabels: false`, `startOnLoad: false`.
  - The SVG output is inserted into a dedicated container.
  - On a render error, the text alternative is shown.
- **No client arithmetic on money.** Prices, totals and PKR values are displayed as received. The only arithmetic is the delta subtraction of two server totals (D3), labelled as such.
- **Requests.** Requests go to the same origin or a configured base URL, with no credentials or cookies. Requests send only the documented fields.
- **CSP for deployment:** `default-src 'self'; connect-src 'self' <api-origin>; img-src 'self' data:; style-src 'self' 'unsafe-inline'`.
  - Mermaid injects inline styles into its SVG, so `style-src` may need `'unsafe-inline'`. Task 13 verifies the exact minimum and documents it.
  - No `unsafe-eval` is expected. This is verified, not assumed.
- **No storage of results or input** (D5).

## Accessibility

WCAG 2.2 AA is the target:
- **Contrast:** token contrast is verified by a unit test that computes contrast ratios for each token pair used for text and controls, ported from `tests/test_app.py`'s method.
- **Keyboard and focus:** visible `:focus-visible` rings, a skip link, and landmark roles (`header`, `nav`, `main`, `footer`). Headings follow the page outline.
- **Users control:** the range input is paired with a number input, `aria-valuetext` reads, for example, "20,000 monthly users", and both are labelled.
- **Diagram:** `role="img"` with an accessible name and a description linked to the `diagram.text` list. The list is always available.
- **Live region:** one polite `aria-live` region announces "Generating plan…", "Plan ready", "Updating costs…", "Costs updated" and errors. Errors also move focus to the error panel heading.
- **No colour-only meaning:** severity, status and delta use words or signs.
- **Reduced motion:** `prefers-reduced-motion` turns off transitions.
- **Automated checks:** axe runs in Playwright on landing, planner (empty and error) and results (sample), and must report no serious or critical violations.

## Testing strategy

- **Unit tests (Vitest):**
  - `format.ts` (including half-even rounding cases);
  - `labels.ts` (every summary-label branch and status word, compared to the Streamlit strings);
  - `errors.ts` (every kind in Requirement 7);
  - `client.ts` (Error_Body parsing, non-JSON errors, `Retry-After`, abort, `client_network`);
  - `useDebouncedValue` and `useReprice` with fake timers (debounce, abort of superseded requests, latest-wins).
- **Component tests (React Testing Library):**
  - planner validation and disabled states;
  - preset selection request body;
  - results rendering with real captured fixtures for all three presets;
  - the null cost shown as "unknown", never 0;
  - partial-estimate notice;
  - stale-result banner;
  - hostile-string rendering;
  - error panels per kind;
  - Mermaid mocked: the render path and the failure path.
- **Contract test:**
  - `openapi.snapshot.json` is exported from the backend with a read-only one-liner: `python -c "import json; from backend.main import create_app; print(json.dumps(create_app().openapi()))"`.
  - The test asserts that every property in the TypeScript types exists in the snapshot schemas with a matching required/optional status, and that the users bounds are 100 and 100,000.
  - Re-export and re-run when the backend changes.
- **Fixtures:** responses captured from the real backend in-process, with the exchange rate patched to the labelled 278 fallback:
  - the three presets at 5,000 and 20,000 users;
  - one costs response;
  - representative error bodies.

  Gemini responses are built from preset data in the same shape. No numbers are invented by hand.
- **End-to-end tests (Playwright, Chromium):** they run against `vite` with `page.route('/api/**')` serving the fixtures. They cover:
  - landing → planner;
  - preset result;
  - repricing (debounced, one request per settled value);
  - a Gemini success with fallback notice;
  - missing key (Generate disabled);
  - 429 with countdown;
  - quota with offline recovery;
  - `client_network`;
  - 360 px mobile layout;
  - axe.

  An optional `@live` smoke test runs against a real local backend (presets and costs only, no Gemini), excluded by default.
- **Python regression:** after every frontend task, the full Python suite must equal the Python_Baseline by test name (D7 keeps `frontend/` out of collection).

## Development, build and verification commands

These are run from `frontend/` unless noted.

| Purpose | Command |
|---|---|
| install (after approval) | `npm ci` (or `npm install` the first time, then commit `package-lock.json`) |
| backend for dev (repo root, background) | `python -m uvicorn backend.main:app --port 8000` |
| dev server (background) | `npm run dev`, which serves on 5173 and proxies `/api` to `http://127.0.0.1:8000` |
| type-check | `npm run typecheck` (`tsc --noEmit -p tsconfig.json`) |
| lint | `npm run lint` (`eslint .`) |
| unit and component tests | `npm run test` (`vitest run`) |
| end-to-end tests | `npm run test:e2e` (`playwright test`) |
| build | `npm run build` (`tsc --noEmit && vite build`) to `frontend/dist/` |
| preview build | `npm run preview` |
| everything | `npm run check` (typecheck, lint, test, build) |

## Deployment considerations

- The build output is static (`frontend/dist/`, hashed assets). FastAPI does not serve it, and no backend change is planned.
- **Recommended: same origin.** A reverse proxy (Caddy or nginx) serves `dist/` with an SPA fallback to `index.html`, and proxies `/api/` to one Uvicorn worker. No CORS is needed.
  - Set `S2C_TRUST_PROXY=1` only behind that proxy, and make sure it overwrites `X-Forwarded-For`.
- **Separate origins:** set `VITE_API_BASE_URL` at build time and `S2C_CORS_ORIGINS=<exact frontend origin>` on the backend. Never use `*`.
- **Headers:** `Cache-Control: immutable` for hashed assets and `no-cache` for `index.html`, plus the CSP above, `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`.
- **Single worker:** the in-memory rate limiter is per process, so run one Uvicorn worker (Phase 2 limitation).

## Steering changes (wording for task 2.1; applied only after the wording is approved)

**`.kiro/steering/structure.md`:**
- Add to the tree after `requirements-backend-dev.txt`:
```
  frontend/            React + TypeScript web app (Vite); talks only to /api, no business logic
    src/api/           typed API client and contract types
    src/pages/         Landing, Planner
    src/components/    layout, ui, planner, results
    src/hooks/         data and state hooks
    src/lib/           formatting, labels, error texts (presentation only)
    tests/e2e/         Playwright tests with captured API fixtures
```
- Replace the rule "Exactly four application files plus the `spec2cloud/` core package and the `backend/` API package; ask before adding a module outside these." with: "Exactly four application files plus the `spec2cloud/` core package, the `backend/` API package and the `frontend/` web app; ask before adding a module or top-level folder outside these."
- Add the rule: "`frontend/` calls only `/api/*` and never computes prices, totals or exchange rates; Python code never imports from `frontend/`."

**`.kiro/steering/tech-stack.md`:**
- Under "Stack", add: "- Frontend (Phase 3, `frontend/package.json`): React 19.3, React Router 8.5, Vite 8.4, Tailwind CSS 4.3, TypeScript 6.0 (not 7: typescript-eslint supports <6.1), Mermaid 12.4 (lazy-loaded). Tests: Vitest 5, React Testing Library 16, Playwright 1.65 with axe. Node 24.15+ (jsdom needs ^24.15)."
- Under "File responsibilities", add: "- `frontend/`: presentation only. Renders API JSON, formats numbers, applies the Streamlit wording rules; never calculates prices or conversions."
- Under "Mermaid", add: "- In React, render only `diagram.mermaid` from `/api/audits` with `securityLevel: \"strict\"`, lazy-loaded, with `diagram.text` as the accessible alternative."
- Under "Commands", add: "- Web app: `cd frontend; npm ci; npm run dev` (background only); checks: `npm run check`; e2e: `npm run test:e2e`."

**`.kiro/steering/workflow.md` (D8, narrow):** replace only the Tests line.
- Old: "- **Tests:** logic only. Pricing math, unit normalisation (daily vs monthly), unknown prices, Mermaid validation, model fallback. No UI tests."
- New: "- **Tests:** logic only. Pricing math, unit normalisation (daily vs monthly), unknown prices, Mermaid validation, model fallback. No new Streamlit UI tests. Exception: the React app in `frontend/` has component and end-to-end tests (Vitest, React Testing Library, Playwright)."
- Mode, Terminal, Explanations, Time (the 2.5-hour budget) and Stop points stay word for word.

**New `.kiro/steering/frontend-design.md` (D8):** front matter `inclusion: fileMatch` and `fileMatchPattern: "frontend/**"`. Content:
- the token table and the dark/light rules from this document, which reuse the Streamlit palettes;
- system fonts only;
- 8 px radius and grid, no shadows, gradients or decorative motion;
- the PKR figure first, USD secondary;
- Streamlit wording rules: summary label, Rs. 0 caption, partial estimate, attribution, status words, delta never green for an increase;
- severity and status always in words;
- Mermaid strict and lazy-loaded, with `diagram.text` as the alternative;
- no fake numbers on any page.

### Reconciliation with existing project rules

| Rule (file) | Conflict | Resolution |
|---|---|---|
| "Exactly four application files plus … `backend/` …" (`structure.md`) | `frontend/` is a new top-level folder | the `structure.md` wording above (approved direction) |
| "Do not add other packages without asking" (`tech-stack.md`) | npm packages | the approved dependency list; install only in task 3.2 |
| "Tests: logic only … No UI tests" (`workflow.md`) | React component and end-to-end tests | the narrow D8 wording above |
| "Before touching more than 3 files in one step, show a short plan and wait. Exception: tasks in an approved spec (`.kiro/specs/spec2cloud-mvp/tasks.md`) need no extra plan." (`vibe-rules.md`) | The exception names only the MVP spec. Most Phase 3 tasks touch more than 3 files (a component plus its test). **Resolved (option A, approved 2026-11-30):** the rule stays unchanged. The approved Phase 3 task list is the plan for each task. Each task still keeps to its stated scope and stop points, and this is not permission for unrelated changes. |
| "Never add a dependency without asking" (`vibe-rules.md`) | none; the list is approved | none |
| `cloud-audit.md` download is a must-have (`product.md`) | D4 defers it in React | **Confirmed by the user:** Streamlit keeps the download, so the product still has it. No `product.md` change. |
| "Wait for approval before the Stitch UI phase" (`workflow.md`) | Phase 3 is the UI phase | already satisfied: Phase 3 runs only with explicit approvals. Stitch is not used unless the user asks. |
| `security.md` covers Streamlit and the API | no frontend rule | **Approved addition (task 2.1):** "- The web app never stores or sends API keys. API text is rendered as text, and diagrams are rendered only from the backend-provided `diagram.mermaid` using Mermaid strict mode." |
| README project structure | Requirement 12.3 allowed only a new section | **Approved:** also add a minimal `frontend/` entry to the existing project-structure section (task 14.1). |
| `design.md` (`fileMatch: app.py`) | Streamlit-specific | unchanged; `frontend-design.md` covers React |

## Decisions (approved 2026-11-30)

All ten decisions were approved by the user on 2026-11-30, with these conditions:

- Mermaid uses strict security mode only.
- Untrusted content is never injected as HTML.
- Only the backend-provided `diagram.mermaid` is rendered, with a fallback when rendering fails.
- Costs stay server-authoritative, and the baseline comparison uses `POST /api/costs`, never browser-side pricing.
- Streamlit and every approved FastAPI contract are preserved.

| # | Decision | Approved choice |
|---|---|---|
| D1 | Diagram renderer | Mermaid 12.4, lazy-loaded, strict. The alternative is a small custom SVG renderer parsing the sanitised `diagram.mermaid` (no dependency, more code, weaker layout). |
| D2 | Router | React Router with `/`, `/plan` and `*`. The alternative is no router, with a single page and state switch. |
| D3 | Baseline delta | Show it. It needs at most one extra `POST /api/costs` per result, plus a subtraction of two server totals. |
| D4 | `cloud-audit.md` download | Omit in Phase 3. A future backend endpoint needs a separate approval. |
| D5 | Persistence | No storage of results. A reload returns to the planner. Only the theme is stored. |
| D6 | TypeScript version | 6.0.x, for lint compatibility. |
| D7 | Root configuration | Add `node_modules/`, `frontend/dist/`, `frontend/test-results/` and `frontend/playwright-report/` to `.gitignore`. Add a root `pytest.ini` with `testpaths = tests`, so pytest never collects `frontend/`. The alternative to the `pytest.ini` is to always run `python -m pytest tests`. Both must keep the Python_Baseline. |
| D8 | Steering beyond the two files | Narrow `workflow.md` change that only permits frontend UI tests; all other workflow and hackathon time-budget guidance stays. New `frontend-design.md` for React-specific design decisions. |
| D9 | Playwright browser download | One-time `npx playwright install chromium`, at the install task. |
| D10 | Data fetching | Custom hooks, no TanStack Query. |

## Risks

- **Bundle size:** Mermaid is heavy. Mitigation: dynamic import and a size check in the build task (the main chunk must stay under 250 KB gzip, excluding the lazy Mermaid chunk).
- **Contract drift:** the snapshot contract test fails when the backend changes.
- **Rounding mismatch with Streamlit:** mitigated with `halfEven` and unit tests that reuse Python's outputs from fixtures.
- **Rate limits during repricing:** debounce plus abort keeps a slider drag to about one request per pause. The 60/min general limit is shown kindly if reached.
- **pytest collecting from `frontend/`:** pytest already skips `node_modules` and `dist` by default (verified). `pytest.ini` limits collection to `tests/` (D7), and the checkpoint after the install task verifies it.
- **Mermaid and CSP:** the inline-style need is verified in task 13 and documented.
- **The 10 known Streamlit failures:** they remain. This phase does not touch Streamlit.

## Out of scope

- Backend or core changes, including an export endpoint, persistence or CORS defaults.
- Authentication, accounts and databases.
- Streamlit changes or removal.
- Deploying to a real host. This phase gives guidance only.
