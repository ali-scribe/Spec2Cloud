# Design Document

## Overview

Phase 3 adds `frontend/`, a React 19 + TypeScript single-page app built with Vite. It has two routes:
- **`/`**: a landing page with a labelled, numbers-bearing live sample preview (Requirement 2).
- **`/plan`**: a planner workspace holding the input panel and the results workspace (sheets S-01 to S-06, Requirements 4, 15 to 19).

The app calls the four Phase 2 endpoints and renders their JSON. It does no pricing, conversion or validation that the backend does not already own, apart from client-side hints that mirror backend limits, the single delta subtraction of two server totals (Requirement 6.6, 19), and the drawing-only scale of a bar width (Requirement 15.5). The backend, the core, `pricing.json` and Streamlit stay untouched.

This revision brings the design in line with the requirements update that adopted `docs/design/DESIGN-SYSTEM.md` (Precision Engineering plus Interactive Cloud Intelligence). It replaces the token table, the motion rules, the component hierarchy and the diagram-rendering rule with the approved design system; it keeps the API contracts, the API client rules, routing, the presentation-logic modules already built in Tasks 5 to 6, the dependency table and the D1–D10 decisions unchanged, because the requirements update did not touch them.

### Facts checked before this design (2026-11-30, re-checked 2026-12-01 for this revision)

- **Git:** `main` at `fa5f85d` ("add FastAPI backend for Spec2Cloud"), level with `origin/main` at the time of the Phase 3 design. The Phase 2 commit contains `backend/`, both backend requirements files, 12 API test files and the Phase 2 spec.
- **Already built (Tasks 1 to 6):** `frontend/` project scaffold, `src/api/types.ts`, `src/api/client.ts`, `src/api/endpoints.ts`, `src/api/errors.ts`, `src/api/guards.ts`, `src/api/openapi.snapshot.json`, and the presentation modules `src/lib/format.ts`, `src/lib/costs.ts`, `src/lib/comparison.ts`, `src/lib/severity.ts`, `src/lib/audit.ts`, `src/lib/model.ts`, `src/lib/errors.ts`, `src/lib/limits.ts`, each re-exported from `src/lib/index.ts`. These modules and their existing tests are reused as-is; this revision does not change their function names or signatures.
- **Toolchain:** Node 24.15.0 and npm 11.12.1. These satisfy every engine range in the dependency table below, including `jsdom ^24.15.0`.
- **Contracts:** taken from `backend/schemas.py`, `backend/routes.py`, `backend/errors.py`, `backend/limits.py`, `spec2cloud/schemas.py`, `spec2cloud/fx.py`, `spec2cloud/mermaid.py` and the Phase 2 tests (`tests/test_api_*.py`), not assumed.
- **Root configuration risks:**
  - `.gitignore` does not ignore `node_modules/` or `dist/`.
  - The repo had no pytest configuration, so `python -m pytest` collected from the repo root (decision D7). **Correction, verified in task 2.3:** pytest's default `norecursedirs` already skips `node_modules` and `dist`. The new `pytest.ini` (`testpaths = tests`) still limits collection to `tests/`, which also covers any other folder in `frontend/`.
- **Streamlit wording rules** (summary label, the Rs. 0 caption, the partial-estimate notice, model attribution, the delta against the 5,000-user baseline, status words) were read from `app.py` lines 99–105, 239–308, 316–350 and 384–405, and are already implemented in `src/lib/costs.ts`, `src/lib/model.ts` and `src/lib/comparison.ts`. This revision reuses them unchanged.
- **Mermaid grammar:** read from `spec2cloud/mermaid.py` (`validate_mermaid`, `strip_mermaid_fences`, `diagram_as_text`). `validate_mermaid` always rebuilds the diagram from parsed nodes and edges before it reaches the API, so the only strings the frontend ever receives already match this grammar: header `graph TD`; node lines `ID["label"]` with `label` restricted to `[A-Za-z0-9 ./&+:,_()-]`; edge lines `A --> B` or `A -->|label| B`; at most 15 nodes and 30 edges (`MAX_MERMAID_NODES`, `MAX_MERMAID_EDGES`). Any other input becomes `FALLBACK_DIAGRAM`, a 5-node, 4-edge diagram the frontend also receives as plain `diagram.mermaid` text and must handle the same way as any other valid diagram.
- **Mermaid version installed:** 12.4.0 (`frontend/node_modules/mermaid/package.json`), confirming the dependency table below is unchanged from the original design.

## Actual API contracts

Unchanged from the original design and from the implemented `src/api/types.ts`. All endpoints are under `/api`. Requests must send `Content-Type: application/json`; a missing or non-JSON content type returns 422. All error responses use Error_Body.

### TypeScript types (`src/api/types.ts`, already implemented)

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

Other API behaviour the frontend must respect (unchanged):
- **Error kinds in the table are backend kinds.** FastAPI sends them in the Error_Body `error.kind` field. Routing errors add `not_found` (404) and `method_not_allowed` (405). The frontend adds its own classifications only when no Error_Body exists (see "API client rules"); FastAPI never sends those.
- **Rate limits:** per client IP, 60 requests per 60 s on every `/api/` path except health. Description audits also count against 5 per 60 s, even when the core rejects the description length. A 429 `rate_limited` carries a `Retry-After` header in whole seconds. Preset audits used by the landing live preview (Requirement 2.6) count against the general 60/60 s limit, not the description limit.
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
| Delta against 5,000 users | No delta field. | The Audit_Result already holds the 5,000-user figure when it was requested at 5,000. Otherwise one extra `POST /api/costs` at 5,000 is needed, and the two server totals are subtracted (D3, `compareToBaseline`). |
| Description length limits | Not in OpenAPI. The core enforces 15–4,000. | Client hint mirrors 15–4,000 (`src/lib/limits.ts`). The server's 422 `input` stays authoritative. |
| Model choice | Server-controlled by design. | No model picker. Attribution comes from `model_used` (`src/lib/model.ts`). |
| Persistence or shareable links | None, except the Selection hash (Requirement 18.4), which is navigation state, not stored data. | Results live in memory. A reload returns to the planner (D5). |
| Per-service subtotal, share or node-to-component link | The API gives per-line USD only; `diagram.mermaid` node ids share no key with `audit.components` (DESIGN-SYSTEM.md section 7.1, C1/C3). | Deferred. No per-service subtotal, share or donut chart (Requirement 1.7, 16.7); a diagram node is never linked to a component or a cost (Requirement 17.7). |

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
    api/                      (unchanged, already implemented: types, client, endpoints, errors, guards)
      types.ts  client.ts  endpoints.ts  errors.ts  guards.ts  index.ts
      openapi.snapshot.json   (exported from the backend, read-only, for the contract test)
    hooks/
      useHealth.ts  usePresets.ts  usePlanner.ts  useReprice.ts  useBaseline.ts
      useDebouncedValue.ts  useTheme.ts  useSelection.ts  useSamplePreview.ts
    lib/                      (unchanged, already implemented: format, costs, comparison, severity, audit, model, errors, limits)
      format.ts  costs.ts  comparison.ts  severity.ts  audit.ts  model.ts  errors.ts  limits.ts  index.ts
      diagramGrammar.ts       (new: parseSafeDiagram, deterministic layered layout)
      motion.ts               (new: duration/easing tokens as typed constants, prefers-reduced-motion helper)
    pages/
      LandingPage.tsx  PlannerPage.tsx  NotFoundPage.tsx
    components/
      layout/   AppShell  Header  Footer  ThemeToggle  LiveRegion  SheetIndexRail
      ui/       Button  TextButton  Field  Slider  SegmentedControl  Tabs  Tooltip
                Popover  Dialog  Drawer  Disclosure  Badge  SeverityMarker  CategoryMarker
                EvidenceMarker  Skeleton  EmptyState  ErrorNote  Icon
      planner/  PlannerForm  DescriptionField  PresetPicker  UsersControl
      results/  TitleBlock  SheetSummary  SheetLineItems  SheetArchitecture  SheetFreePath
                SheetRisks  SheetHiddenCosts  CompositionBar  BulletGraph  InfoPopover
                ComponentDetailPanel
      architecture/  DiagramMermaid  DiagramExplorer  ConnectionList  ComponentList  ZoomControls
      landing/  HeroIllustration  SamplePreview
    styles/index.css          (Tailwind import + @theme inline tokens + base styles)
    test/setup.ts             (jest-dom, fetch mock helpers, matchMedia mock)
  tests/e2e/
    fixtures/                 (real API responses captured from the backend; see Testing)
    landing.spec.ts  planner.spec.ts  results.spec.ts  errors.spec.ts  a11y.spec.ts  explorer.spec.ts
```

Unit and component tests sit next to their files (`*.test.ts(x)`). The folders separate pages, components (now grouped so `results/` and `architecture/` are shared between the planner and the landing `SamplePreview`), the API client, types, hooks, state (inside the hooks), utilities (`lib/`), styles and tests. There are no stores, no context except the theme and the shared Selection, and no service layer beyond `api/`.

### Routing

React Router (declarative mode) has three routes, unchanged from the original design:
- **`/`**: `LandingPage`.
- **`/plan`**: `PlannerPage`. It accepts an optional `?preset=<name>` query param from the landing page and validates it against the preset list before using it.
- **`*`**: `NotFoundPage`.

Results are not a separate route, because they cannot be reloaded without persistence (D5). A static host must serve `index.html` for `/plan` (SPA fallback).

### State

The app uses React state only (D10), with one addition to the original design — a shared Selection per result (Requirement 18):

- **`useHealth` and `usePresets`:** one `GET` each per app load, with an `AbortController`. No retry loops.
- **`usePlanner`:** a `useReducer` state machine, `idle → loading → success | error`. It holds `result: AuditResponse | null`, `error: ApiError | null`, `stale: boolean`, `users: number` and `lastRequest`.
  - A failure while a result exists sets `stale` (Requirement 7.8) and keeps the previous result visible with "Previous result: the latest request failed" (Requirement 7.8, 15.1).
  - When a new `AuditResponse` arrives, the Revision resets to 1 (Requirement 15.3) and the Selection clears (Requirement 18.9).
- **`useReprice(audit.usage, users)`:** the users control state machine (Requirement 6.8–6.16). States: `idle` (showing the audit's own costs, matching the control), `pending` (the control value differs from the shown result; no request yet), `recalculating` (request in flight), `updated` (new `CostResult` applied, Revision incremented), `failed` (old figures restored to full opacity with an inline retry note). It debounces 400 ms after the last change, but commits immediately on slider release or `Enter` in the number field (Requirement 6.9); every state change that starts a new request aborts the one before it with `AbortController`, so only the latest value ever applies. When the users value returns to exactly 5,000, it reuses the Audit_Result's own `costs` and makes no request (Requirement 6.13).
- **`useBaseline(audit)`:** fetches the 5,000-user `CostResult` once per Audit_Result when `summary.users` is not already 5,000, for `compareToBaseline()` (Requirement 19, D3).
- **`useSelection()`:** one value per result, `{kind: "line" | "service" | "component" | "node", key: string} | null`. Mirrors to `location.hash` as `#select=<kind>:<key>` with `history.replaceState` (never `pushState`, so Back is not consumed by a selection change) and restores from the hash on mount; an unparsable or non-existent hash is ignored and the Selection is `null` (Requirement 18.4–18.5). `Esc` clears it and removes the hash (Requirement 18.6). It never scrolls the page by itself (Requirement 18.7).
- **`useSamplePreview()`:** backs the landing `SamplePreview` (Requirement 2.6). Loads lazily (`IntersectionObserver` on the preview's root element, or focus), caches each preset's `AuditResponse` in a `Map` for the visit (no `localStorage`), and exposes `{status: "idle" | "loading" | "ready" | "error", result, selectedPreset}`.
- **`useTheme()`:** unchanged — reads `prefers-color-scheme` on first load, exposes a toggle, persists only the choice.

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
  U->>P: move Monthly users (drag or type)
  P->>P: pending state, dim figures (no request yet)
  P->>C: calculateCosts({usage: audit.usage, users}) after 400 ms, or on release/Enter
  C->>B: POST /api/costs
  B-->>P: CostResult (replaces costs only, Revision += 1)
```

### API client rules (`src/api/client.ts`, `src/api/errors.ts`, already implemented, unchanged)

- The base URL is `import.meta.env.VITE_API_BASE_URL ?? ""`, which means the same origin by default (`apiUrl()`).
- Requests use `credentials: "omit"`, send `Accept` and `Content-Type: application/json`, and accept an `AbortSignal` (`RequestOptions.signal`).
- **Two sources of error kinds.** `ApiError.kind` holds either a backend kind or a frontend classification.
  - **Backend kinds** come from FastAPI in the Error_Body `error.kind` field (see "Endpoint contracts"). `errorFromResponse` keeps the kind and message exactly as sent and sets `fromBackend: true`.
  - **Frontend classifications** are produced in `client.ts`/`errors.ts` when no valid Error_Body is available. FastAPI never sends them. Each has a fixed message from `CLIENT_ERROR_MESSAGES`, `fromBackend: false`, and never includes raw response text:
    - `backend_unavailable`: a 502, 503 or 504 without an Error_Body (`GATEWAY_STATUSES`), for example from the Vite proxy when the API server is not running;
    - `unexpected`: any other non-2xx response without an Error_Body, or a request body that cannot be serialised;
    - `invalid_response`: a 2xx response that is not JSON or fails the runtime shape check in `src/api/guards.ts`;
    - `client_network`: `fetch` rejected (offline, DNS, refused connection or CORS), with `status` null;
    - `aborted`: the caller cancelled the request (`isAbort`). It is never shown to the user.
- **Non-2xx responses:** `errorFromResponse` parses the JSON. If it matches Error_Body (`parseErrorBody`), it throws `ApiError{status, kind, message, details, retryAfter, fromBackend: true}`, reading `retryAfter` from the `Retry-After` header in whole seconds (`parseRetryAfter`). Otherwise it throws `backend_unavailable` for 502/503/504, and `unexpected` for any other status.
- **`fetch` rejections:** `send()` turns these into `client_network`. An `AbortError`, or any rejection after the caller aborted, becomes `aborted`.
- **No logging.** The client never logs request bodies or responses.
- **Function names used by the UI layer:** `getHealth`, `getPresets`, `createAudit`, `calculateCosts` (`src/api/endpoints.ts`). The Design System's "repricing" calls are `calculateCosts`; no renaming is introduced by this revision.

### Presentation rules (`src/lib/*`, already implemented, unchanged)

- **`formatPkr(v)`:** "Rs. " plus half-even rounding on the exact value (`exactRound`), matching Python's `f"{v:,.0f}"`.
- **`formatUsd(v)`:** `null`/`undefined`/non-finite gives "unknown". `0 < v < 0.01` shows 4 decimals, otherwise 2 decimals with grouping. Mirrors `fmt_usd`.
- **`formatQuantity(v)` / `formatUsers(v)`:** whole number with grouping, "unknown" for a missing value.
- **`formatRate(v)`:** "278.00 PKR/USD".
- **`summaryLabel(summary, unknownNames)`:** the exact rules from `app.py:239–256` (`src/lib/costs.ts`), used in S-01 (Requirement 4.4, 15.6 signature line is separate — see Components, Title Block).
- **`lineStatusText(line)`:** the four strings of Requirement 4.7/16 (`src/lib/costs.ts`), used for the Evidence_Level words of Requirement 15.7.
- **`attribution(result)`:** `src/lib/model.ts`; `sample_label`, or "Generated by {model_used || 'an unrecorded Gemini model'}" plus " (fallback model)". Feeds the Title_Block signature line (Requirement 15.6) together with the fixed strings "Gemini proposed the architecture. Python priced it." and "Illustrative sample, not Gemini output. Python priced it." which are not part of `attribution()` and are composed directly in `TitleBlock`.
- **`compareToBaseline(current, baseline)`:** `src/lib/comparison.ts`; returns one of `ComparisonUnavailable | ComparisonAtBaseline | ComparisonCompared`, feeding the `BulletGraph` states of Requirement 19.
- **`sortRisksBySeverity`, `describeSeverity`, `highestSeverity`:** `src/lib/severity.ts`, used by S-05 and the "Highest risk" key figure.
- **`auditSections`, `buildAuditView`, `hiddenCostTraps`, `componentView`, `usageView`, `freeTierStepView`, `riskView`:** `src/lib/audit.ts`, feeding S-03, S-04, S-05 and S-06 respectively.
- **`buildCostView`, `costLineView`, `partialEstimateNotice`, `pricingItemName`:** `src/lib/costs.ts`, feeding S-01 and S-02.
- **`errorView(error)`:** `src/lib/errors.ts`, feeding `ErrorNote` and the recovery actions of Requirement 7.
- **`isValidUsers`, `descriptionStatus`, `MIN_USERS`, `MAX_USERS`, `USERS_STEP`, `BASELINE_USERS`, `MIN_DESCRIPTION_CHARS`, `MAX_DESCRIPTION_CHARS`, `REPRICE_DEBOUNCE_MS`:** `src/lib/limits.ts`, used by `PlannerForm`, `UsersControl` and `useReprice`.

New pure modules added by this revision (no change to the modules above):

- **`src/lib/diagramGrammar.ts`:** `parseSafeDiagram(source: string)`, the layout function, and their types (see "Architecture explorer").
- **`src/lib/motion.ts`:** typed duration and easing constants matching Design_System section 9.2, and `prefersReducedMotion(): boolean` wrapping `matchMedia("(prefers-reduced-motion: reduce)")`.

## Components and Interfaces

### Component hierarchy

The planner results and the landing `SamplePreview` render the same result components at two scales, because DESIGN-SYSTEM.md section 5.3 requires the preview to reuse "the same title block, PKR figure, composition bar and sheet tabs as the planner". `TitleBlock`, `CompositionBar`, `SheetArchitecture` (in its component/connection-list form) and `SheetRisks` therefore take an `AuditView`/`CostView` plus a `variant: "full" | "preview"` prop, never a different data path.

```
App
└─ AppShell (Header · LiveRegion · <Outlet> · Footer)
   ├─ Header: wordmark "Spec2Cloud", nav (Overview, Planner), API status (from /health), ThemeToggle
   ├─ Footer: "Estimates only, not a quote." · pricing source with pricing_last_verified · "Free tier is not guaranteed"
   ├─ LandingPage
   │  ├─ HeroIllustration: one-shot inline SVG drawing, aria-hidden, no data (Requirement 2.14)
   │  ├─ SamplePreview: preset tabs (3) + view tabs (Architecture/Cost/Risks); lazy via IntersectionObserver;
   │  │                 renders TitleBlock+CompositionBar+SheetRisks ("preview" variant) or the
   │  │                 server-down message with no numbers (Requirement 2.3, 2.6–2.12)
   │  ├─ "How it is made": Describe / Propose / Price, each expandable
   │  └─ "What you get, and the honest limits": four items + a ruled "what Spec2Cloud does not do" box
   ├─ PlannerPage (≥1024 px: input panel 360 px, sticky, + results max 880 px, content capped 1440 px;
   │  │            ≥1440 px adds a 160 px SheetIndexRail; stacked below 1024 px)
   │  ├─ PlannerForm
   │  │  ├─ PresetPicker (3 cards, sample label)
   │  │  ├─ DescriptionField (textarea, count, 15–4,000 hint, field error)
   │  │  ├─ UsersControl (Slider + number Field, 100–100,000, step 100, ticks at 100/5,000/50,000/100,000)
   │  │  └─ Generate button (disabled with reason when Gemini is not configured)
   │  └─ TitleBlock (<dl>) + one of: EmptyState | ErrorNote (+ stale banner) | the six Sheets
   │     ├─ SheetSummary (S-01): PKR Stat, summary label + captions, CompositionBar ("full" variant,
   │     │                 three views), key figures row, InfoPopover per figure, BulletGraph (Requirement 19)
   │     ├─ SheetLineItems (S-02): native <table>, filter SegmentedControl, sort with aria-sort, row Disclosure
   │     ├─ SheetArchitecture (S-03): DiagramExplorer | DiagramMermaid (tier A fallback) · ConnectionList ·
   │     │                 ComponentList · ComponentDetailPanel (Drawer below 768 px)
   │     ├─ SheetFreePath (S-04): one step per free_tier_path item + "not guaranteed zero-cost" note
   │     ├─ SheetRisks (S-05): 3 notes, SeverityMarker + word, title, explanation, "Fix:" line (mono),
   │     │                 "Sort by severity" Tabs/toggle
   │     └─ SheetHiddenCosts (S-06): grouped Disclosure list (unknown lines, dropped keys, notes,
   │                       assumptions, fallback-rate warning), each with a count
   └─ NotFoundPage
```

### UI design direction and design system

This section replaces the original "dark-default teal palette, 150 ms, 8 px radius" design direction with the approved Design_System (`docs/design/DESIGN-SYSTEM.md`). It is binding for this spec; the exact rationale, contrast numbers and research sit in that document and are not repeated in full here.

**Character:** Precision Engineering plus Interactive Cloud Intelligence — an engineering-drawing discipline (ruled sheets, a title block, numbered revisions) applied to a technical, trustworthy developer tool. Every number traces to an API field and carries a visible Evidence_Level. Interaction earns its place only when it answers a question a student has (Design_System sections 1–3).

### Tokens (Requirement 13)

All tokens are CSS custom properties named `--s2c-*` on `:root`, switched by `data-theme="light" | "dark"`, mapped into Tailwind 4 with `@theme inline` exactly as the current `src/styles/index.css` does today (the Tailwind default palette and shadows stay cleared). This is a value replacement inside the existing mechanism, not a new build step.

**Colour** (Design_System section 10.1; values as specified there, contrast computed 2026-12-01 with the WCAG 2.2 relative-luminance formula):

| Token | Role |
|---|---|
| `page`, `surface`, `surface-2`, `hover`, `selected` | Grounds: page, sheets/panels, input panel/table header/title block, row/button hover, selected row or segment (always paired with a 2 px `ink` rule or outline, because `selected` alone is ~1.2:1 against `surface` — Requirement 13.9) |
| `rule`, `control` | `rule`: decorative separators only (~1.6:1 by design, never for meaningful boundaries). `control`: input/slider-track/toggle boundaries, ≥3:1 on the weakest ground in both themes |
| `text`, `text-2` | Primary text (≥11.5:1 at worst) and secondary text/sheet identifiers (≥6.7:1 at worst) |
| `ink`, `ink-hover`, `on-ink` | Accent: primary action, links, focus ring, selection rule, known-cost chart marker; hover state; text on `ink` |
| `danger`, `warn`, `free`, `disabled` | HIGH risk/errors; unknown/partial/fallback-rate; within-free-allowance; disabled labels (exempt from the 4.5:1 text rule) |
| `focus` | = `ink`; 2 px outline, 2 px offset |
| `chart-known`, `chart-free`, `chart-unknown`, `chart-baseline` | = `ink`, `free`, `warn`, `text` respectively. Known and free are close in luminance, so shape (solid bar vs. ring) and words always carry the distinction, never hue alone |
| Six category tokens (`compute`, `database`, `storage`, `networking`, `security`, `other`) | Each with its own light/dark pair and a fixed marker shape (square, cylinder, stacked bars, diamond, shield, circle); used only on 8 px markers and the 2 px selected rule, never as the sole carrier of meaning |

Exact hex values are not duplicated here; they are the ones already computed and listed in Design_System section 10.1, and `tokens.test.ts` is the single source of truth checked against them (see "Testing strategy").

**Type, spacing, radii, elevation** (Design_System sections 10.2–10.4):
- System sans stack unchanged; monospace stack for all numerals, with `font-variant-numeric: tabular-nums lining-nums`.
- Type scale `text-xs` (12/16) through `text-display` (landing headline, Persuade surface only); `text-figure` (40/44, mono, 600) for the PKR figure.
- Spacing scale 4 px base: 0, 4, 8, 12, 16, 24, 32, 48, 64, 96. 12-column grid, 24 px gutters at ≥1024 px, 16 px below. `container-content` 1440 px, `container-panel` 360 px, `container-prose` 68ch.
- `radius-control` 2 px (buttons, inputs, tabs, tags), `radius-panel` 4 px (sheets, panels, popovers, dialogs), `radius-marker` fully rounded (severity/evidence markers only — never used for general corners, which rules out the earlier 8 px/pill direction).
- Flat surfaces; `shadow-float` is the only shadow and applies only to floating layers: tooltip, popover, drawer, dialog. Elevation 0 (flat), 1 (sticky, rule only, no shadow), 2 (floating, `shadow-float`).
- Focus ring: `outline: 2px solid var(--s2c-focus); outline-offset: 2px` on every focusable element.

**Motion tokens** (Design_System section 9.2; replaces the original "150 ms at most, no decorative motion" rule):

| Token | Value | Use |
|---|---|---|
| `--s2c-dur-instant` | 0 ms | Reduced-motion replacement for every other token |
| `--s2c-dur-fast` | 120 ms | Hover, press, focus, tooltip in (micro, 100–180 ms band) |
| `--s2c-dur-base` | 180 ms | Expand/collapse, selection highlight, value crossfade (functional, 180–300 ms band) |
| `--s2c-dur-slow` | 260 ms | Drawer/dialog in, view switch, bar rescale (functional) |
| `--s2c-dur-travel` | 400 ms (expressive band, about 300–500 ms per element) | One pass of a direction marker along an edge |
| `--s2c-dur-draw` | 450 ms (expressive band) | One line of the landing hero drawing, staggered ≤120 ms per element, and the first-result title-block rule |
| `--s2c-ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | Most transitions |
| `--s2c-ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | Entering elements |
| `--s2c-ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | Exiting elements (30% shorter than entries) |
| `--s2c-stagger` | 40 ms, max 6 items | Skeleton-to-content reveal of rows |

`tokens.test.ts` is rewritten in the implementation tasks to assert these new values and the new colour pairs instead of the original teal/8 px set; it keeps checking every text/background pair at ≥4.5:1 and every control-boundary/chart-marker/focus-ring pair at ≥3:1, in both themes, for every pair Design_System section 10.1 lists plus the six category tokens on their grounds (Requirement 13.7–13.8: no threshold is lowered and no existing pair is dropped, the set is only extended and re-valued).

#### Icons

A small hand-authored inline SVG set (~14 glyphs: six category markers, three severity/evidence marker shapes, info, close, chevron, zoom in/out/fit, theme), 16 px, 1.5 px stroke, `currentColor`. No icon library (Requirement 13.11), consistent with the dependency table below.

### Architecture explorer (sheet S-03, Requirement 5 and 17)

This replaces the original "Mermaid only" rendering rule. The App renders `diagram.mermaid` exclusively — never `audit.mermaid_diagram`, and never as raw HTML — but it may do so with either of two renderers, selected automatically per diagram:

#### Tier A: Mermaid (`DiagramMermaid`)

- Loaded with dynamic `import()` only when a diagram is first shown (never on `/`, Requirement 5.6, 2.9).
- `mermaid.initialize({ securityLevel: "strict", startOnLoad: false, htmlLabels: false, theme: "base", themeVariables: {...} })`. The exact `themeVariables` key names (for example `primaryColor`, `lineColor`, `fontFamily`) are confirmed against the installed `mermaid@12.4.0` typings in the build task before being wired to the `--s2c-*` tokens; this design specifies the mapping by role (ink → primary/line colour, surface → background, text → node text colour) rather than guessing undocumented keys.
- The rendered SVG is inserted into a dedicated container (the only `dangerouslySetInnerHTML` use in the app, unchanged from the original design and from `security.md`/`tech-stack.md`'s existing Mermaid rule).
- `diagram.text` is always shown as a numbered `ConnectionList` beside the diagram (open by default on first visit, Requirement 5.8) and is the image's `aria-describedby` target.
- On any render error, or when `diagram.valid` is false, the notice "Diagram simplified for safety." (invalid) or "The diagram could not be drawn here. Its connections are listed below." (render failure) is shown with the `ConnectionList` still visible (Requirement 5.4, 5.5, 5.9).

#### Tier B1: the strict-grammar Explorer (`DiagramExplorer`, `src/lib/diagramGrammar.ts`)

A pure parser plus a deterministic layout function, used only when its own grammar accepts the string; on any rejection the Explorer falls back to tier A, never partially rendering.

```ts
export interface ParsedNode { id: string; label: string }
export interface ParsedEdge { from: string; to: string; label: string }
export interface ParsedDiagram { nodes: ParsedNode[]; edges: ParsedEdge[] }
export type ParseResult =
  | { ok: true; diagram: ParsedDiagram }
  | { ok: false; reason: string };

/**
 * Accepts exactly the grammar produced by spec2cloud/mermaid.py's
 * validate_mermaid: header "graph TD"; node lines ID["label"] with label
 * restricted to [A-Za-z0-9 ./&+:,_()-]; edge lines "A --> B" or
 * "A -->|label| B"; at most 15 nodes and 30 edges. Any other input is a
 * parse failure, never a best-effort partial graph.
 */
export function parseSafeDiagram(source: string): ParseResult;

export interface LaidOutNode extends ParsedNode { layer: number; order: number; x: number; y: number }
export interface LaidOutDiagram { nodes: LaidOutNode[]; edges: ParsedEdge[] }

/**
 * Deterministic layered top-down layout: each node's layer is its longest
 * path length from a source node (no incoming edges); nodes in the same
 * layer are ordered by first appearance in the parsed node list; a cycle
 * breaks ties the same way (first appearance), so the function always
 * terminates and always places every node.
 */
export function layoutDiagram(diagram: ParsedDiagram): LaidOutDiagram;
```

- `DiagramExplorer` renders `layoutDiagram(parseSafeDiagram(source).diagram)` as React-rendered SVG: nodes are focusable `<g role="button" tabIndex={0}>` elements with React text children (escaped by default, never `innerHTML`), edges are `<path>` elements. No Mermaid `click` directive, no `securityLevel` other than `"strict"` is ever configured for tier A, and tier B1 never touches Mermaid's internals (Requirement 10.8, 17.1–17.2).
- **Keyboard:** arrow keys move focus between nodes in layout order; `Enter`/`Space` selects (highlights the node, dims everything else to 40% opacity, shows "Receives from"/"Sends to" lists built from the parsed edges, and plays the one-shot edge-direction marker — Requirement 17.4, 17.9); `Esc` or activating empty canvas clears the Selection (17.10). `+`/`-`/`0` and on-screen buttons zoom/pan/fit when the drawing exceeds its frame (17.14).
- **No node-to-component link.** A node's detail shows only its label and its two connection lists; it never claims a cloud service, category or cost, and states so: "Diagram labels come from the proposal; see Components for services and costs." (Requirement 17.7). This is unchanged from DESIGN-SYSTEM.md section 7.1/7.2's finding that there is no shared key between diagram nodes and `audit.components`.
- **Component-to-cost join (`B2`, unrelated to node identity):** a selected `ComponentList` row shows every `LineCost` whose `service_name` exactly equals the component's `cloud_service` (`===`, no normalising, no fuzzy matching); "No priced lines for this service" when none match (Requirement 17.5–17.6).
- **Landing preview:** `SamplePreview`'s Architecture view never loads Mermaid or the Explorer; it shows `ComponentList` plus `ConnectionList` built straight from `audit.components` and `diagram.text` (Requirement 2.9), consistent with "Mermaid stays lazy, never loaded on `/`" (Requirement 5.6).
- **Accessibility:** each node announces its label with its incoming/outgoing edge counts (Requirement 17.13); the connection list remains the always-available text equivalent for both tiers.

### Shared selection (Requirement 18)

One `Selection` value per shown result: `{kind: "line", key: pricing_key}`, `{kind: "service", key: service_name}`, `{kind: "component", key: index}` or `{kind: "node", key: node_id}`, or `null`. Managed by `useSelection()` (see State) and read by every view that can highlight something:

| Selected | `CompositionBar` | `SheetLineItems` | `ComponentList` | Explorer/Mermaid |
|---|---|---|---|---|
| line | its segment outlined | its row highlighted, scrolled into view only via explicit "Show in table" | its component highlighted if `cloud_service` matches | unchanged |
| service | its segments outlined | filtered to the service | the component highlighted | unchanged |
| component | its service's segments outlined | rows of that service highlighted | selected, detail open | unchanged |
| node | unchanged | unchanged | unchanged | node and neighbours highlighted |

`Esc` clears the Selection and the hash (Requirement 18.6). A change announces once in the polite live region, e.g. "Selected Cloud Run, 3 lines" (18.7), and never auto-scrolls. The hash form is `#select=<kind>:<key>` with the key percent-encoded; an unparsable hash, or one naming an item absent from the current result, is ignored and the Selection stays `null` (18.4–18.5). A new `AuditResponse` clears the Selection (18.9).

### Landing page (Requirement 2)

This replaces the original "no numbers on the landing page" rule with the approved, narrower one: no number anywhere on `/` except inside the labelled `SamplePreview`.

- **Hero (`HeroIllustration`):** a hand-authored inline SVG (browser, web app, API, database, storage, drawn in drafting style with a title-block corner "Illustration, not your app"), `aria-hidden="true"`, containing no number and no service name beyond generic words (Requirement 2.14). On first load its connection lines draw in once (`stroke-dashoffset`), staggered by at most 120 ms per line, each element's draw capped at 300–500 ms (see motion tokens above); then a direction marker travels each line once. Reduced motion shows the finished drawing immediately, no loop ever after settling.
- **`SamplePreview`:** lazy via `IntersectionObserver` on first scroll-into-view or keyboard focus (never at page load, Requirement 2.6). Loads `GET /api/presets` if not cached, then `POST /api/audits {"preset": name}` for the selected preset; both requests are cached in `useSamplePreview()`'s in-memory `Map` for the visit only, nothing in storage. Offers three preset tabs and three view tabs (Architecture, Cost, Risks) and shows the same `TitleBlock` + PKR figure + `CompositionBar` ("preview" variant) + sheet components as the planner, always labelled "Illustrative sample, not Gemini output" in the Title_Block (Requirement 2.7–2.8). "Open this sample in the planner" navigates to `/plan?preset=<name>` (2.8).
- **Failure or unreachable API:** shows the `HeroIllustration`, the sentence "The live sample needs the Spec2Cloud server. Start it, or open the planner.", and the "Start planning" action — no monetary value is ever shown (Requirement 2.11).
- **Loading:** a skeleton at the preview's final size, so the page never shifts (Requirement 2.12).
- **View transition:** "Open this sample in the planner" uses the View Transitions API when the browser supports it, as a progressive enhancement only; unsupported browsers get a plain navigation (no dependency, no polyfill).
- **Footer:** "Estimates only, not a quote", the price-list date from `GET /api/health` when available, "Free tier is not guaranteed" (Requirement 2.13).

### Motion (Requirement 14)

Implemented entirely with the tooling already approved in the dependency table — no new package:

- **CSS transitions/keyframes** for hover, press, focus, expand/collapse, tab indicators, skeleton fade-in (opacity ≥0.6, 40 ms stagger, ≤6 rows).
- **SVG + CSS (`stroke-dashoffset`, `offset-path` or a dash fallback)** for the hero line drawing and the Explorer's one-shot edge-direction marker.
- **Web Animations API** only where JavaScript-driven timing is required (e.g. coordinating the marker's single pass with Selection state).
- **`matchMedia("(prefers-reduced-motion: reduce)")`** (`src/lib/motion.ts`, `prefersReducedMotion()`) replaces every travel, draw, scale, rotation and indeterminate-progress animation with an instant change or static text, while keeping all functionality (Requirement 14.7).
- **Money changes:** a monetary figure never counts up through values the API never sent. It crossfades directly between the old and new API values over `--s2c-dur-base` (180 ms), with reduced motion replacing the crossfade with an instant swap; a screen reader hears only the new value once, through the live region (Requirement 14.8, 9.5 of Design_System).
- **The only looping motion after a surface settles** is the indeterminate progress indicator while a `POST /api/costs` or `POST /api/audits` request is running (Requirement 14.6); it stops the instant the response (or its abort) resolves.
- Animated properties are limited to `opacity`, `transform` and colour; `transition-all`, and animating `width`/`height`/`top`/`left`, are never used. Bars scale with `transform: scaleX()` from a fixed origin (Requirement 14.4, 14.11).

### States, accessibility and responsive layout

#### States (Requirement 7, 15)

- **Empty:** the Title_Block drawn as an empty frame with field names and dashes, "Pick an offline sample or describe your app, then Generate.", no numbers (Requirement 3.9).
- **Loading:** inputs disabled, Generate reads "Generating..." with `aria-busy`; Sheets show `Skeleton` blocks at final size; the live region announces "Generating your plan" once.
- **Error, no previous result:** `ErrorNote` (2 px `danger` left rule, `errorView().title`/`.message`, `errorView().actions`) sits where S-01 would be (Requirement 7.11).
- **Error, previous result exists:** the previous result stays, the Title_Block gains "Previous result: the latest result failed", and the `ErrorNote` sits above S-01 with "Clear previous result" and "Load an offline sample" (Requirement 7.8).
- **Repricing:** the five sub-states of `useReprice` (see State), matching Requirement 6.8–6.14 exactly.
- Focus moves to the error heading when an error replaces content the user was reading, and the error stays visible until its cause changes (Requirement 7.10).

#### Accessibility (Requirement 9, WCAG 2.2 AA)

- Contrast per the token table above, re-checked in both themes by `tokens.test.ts`.
- Full keyboard operation: `Tab` between regions; arrow keys within charts, lists, tabs and the Explorer; `Enter`/`Space` to select; `Esc` to clear or close; a skip link to the results; no keyboard traps.
- One polite live region for loading, updated-result and Selection announcements; `role="alert"` only for errors appearing after a user action.
- Every interactive target is at least 24×24 px; primary controls 40 px, 44 px on touch layouts (Requirement 9.9, matches Design_System section 12's 2.5.8 note).
- No information exists only on hover: tooltips are keyboard-reachable, dismissible with `Esc`, and their content is also present as text in the reading order (Requirement 9.8).
- Sticky elements use `scroll-padding-top` at least as tall as the sticky header, so focus is never hidden (Requirement 9.12).
- Every chart has a "Show as table" control and an `aria-describedby` summary sentence (Requirement 9.13).
- `prefers-reduced-motion` and `prefers-color-scheme` are both respected (Requirement 9.5).
- Automated axe checks in Playwright report no serious or critical violations on landing, planner and results, in both themes (Requirement 9.6).

#### Responsive layout (Requirement 8, Design_System section 13)

| Width | Layout |
|---|---|
| ≥1440 px | Header; input panel 360 px; results 880 px; `SheetIndexRail` 160 px |
| 1024–1439 px | Input panel + results; no rail (Sheets link from the Title_Block) |
| 768–1023 px | Input panel above results, collapsing to a one-line summary row with "Edit" once a result exists; table keeps its columns |
| <768 px | Single column; cost table becomes stacked line cards (all five values per card); `CompositionBar` keeps full width with "By line" as the default view; S-03 shows `ComponentList` first, diagram second, detail in a `Drawer`; `BulletGraph` stays full width; the users Slider and number Field each take their own row |
| Landing <768 px | Headline, sentence, actions, then `SamplePreview` (smaller, same tabs); `HeroIllustration` moves below the actions |

Usable at 320 px width and 200% zoom; the diagram frame scrolls inside itself; the page never scrolls sideways (Requirement 8.8).

## Data Models

The data model is the API contract above (`src/api/types.ts`); the frontend defines no additional persisted or server-shaped model. Client-only shapes introduced by this revision are the Explorer's parsed/laid-out diagram types and the Selection type, both defined in full in "Components and Interfaces":

- `ParsedNode`, `ParsedEdge`, `ParsedDiagram`, `ParseResult` (`src/lib/diagramGrammar.ts`) — the strict-grammar Explorer's input model, a pure projection of `diagram.mermaid`.
- `LaidOutNode`, `LaidOutDiagram` (`src/lib/diagramGrammar.ts`) — adds only layout coordinates (`layer`, `order`, `x`, `y`); no new source data.
- `Selection = {kind: "line" | "service" | "component" | "node"; key: string} | null` (`useSelection`) — a client-only view over existing API fields (`pricing_key`, `service_name`, component index, node id); never sent to the API, mirrored only to the URL hash.
- `AttributionKind`, `Attribution` (`src/lib/model.ts`, already implemented) — unchanged.
- `ComparisonUnavailable`, `ComparisonAtBaseline`, `ComparisonCompared`, `Comparison` (`src/lib/comparison.ts`, already implemented) — unchanged, feeds the `BulletGraph`.
- `CostView`, `CostLineView`, `SummaryLabel` (`src/lib/costs.ts`, already implemented) — unchanged, feeds S-01/S-02.
- `AuditView`, `AuditSectionsView`, `ComponentView`, `UsageView`, `FreeTierStepView`, `RiskView`, `HiddenCostTraps` (`src/lib/audit.ts`, already implemented) — unchanged, feeds S-03/S-04/S-05/S-06.

No new field is added to any API-facing type, and no client type is ever sent back to the server except the existing `AuditRequest`/`CostRequest` shapes.

## Dependencies

Unchanged from the original design. No package is added or removed by this revision; the Design_System's tokens, motion and the Explorer are built entirely with CSS, SVG and the browser APIs already listed in the "Not chosen" notes and in Design_System section 14.1.

The versions are from the npm registry, checked on 2026-11-30. Each is pinned with `~` to the checked minor, and `package-lock.json` is committed.

| Package | Version | Kind | Why it is needed |
|---|---|---|---|
| `react`, `react-dom` | ~19.3.1 | runtime | UI library |
| `react-router` | ~8.5.3 | runtime | Two real pages and browser back/forward. Needs React ≥ 19.2.7. (D2) |
| `mermaid` | ~12.4.0 | runtime (lazy) | Same renderer family as Streamlit's `st.mermaid_chart`, and the API sends Mermaid text. It is large (about 130 MB unpacked), so it is loaded with dynamic `import()` only on the results page, and only when the Explorer (tier B1) cannot render the diagram. (D1) |
| `vite` | ~8.4.0 | dev | dev server, proxy, build |
| `@vitejs/plugin-react` | ~6.3.0 | dev | React support for Vite 8 |
| `tailwindcss`, `@tailwindcss/vite` | ~4.3.5 | dev | Design tokens and utility CSS without a component library |
| `typescript` | ~6.0.3 | dev | **Not 7.0.** `typescript-eslint` 8.74 supports `typescript <6.1.0` only. (D6) |
| `eslint`, `@eslint/js`, `globals`, `typescript-eslint`, `eslint-plugin-react-hooks` | eslint ~10.16.0, @eslint/js ~10.0.1, globals ~17.14.0, typescript-eslint ~8.74.0, react-hooks ~7.1.1 | dev | Lint with hooks rules. A `no-restricted-syntax` rule bans `dangerouslySetInnerHTML` outside `DiagramMermaid`. |
| `@types/react`, `@types/react-dom` | ~19.3.x | dev | types |
| `vitest` | ~5.1.2 | dev | unit and component tests (supports Vite 8) |
| `jsdom` | ~31.0.1 | dev | DOM for Vitest. Needs Node ^24.15. |
| `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event`, `@testing-library/jest-dom` | 16.3.x, 10.4.x, 14.6.x, 8.0.x | dev | Component tests. `jest-dom` 8 requires Vitest 5. |
| `@playwright/test` | ~1.65.1 | dev | End-to-end tests. Needs a one-time Chromium download (`npx playwright install chromium`). (D9) |
| `@axe-core/playwright` | ~4.14.1 | dev | Automated accessibility checks |

**Not chosen (unchanged, and explicitly including the PBT library question):**
- **fast-check or any property-based testing library:** not installed and not proposed. The correctness properties below are implemented as table-driven/generated-input Vitest tests using plain arrays, loops and `Math.random`-free deterministic generators written by hand, per the user's instruction that fast-check must not be added.
- **TanStack Query:** four endpoints and no cache invalidation; small hooks are enough (D10).
- **Redux, Zustand or other state libraries.**
- **Component kits (MUI, shadcn):** heavy, or need extra Radix packages; the token system above is small enough without one.
- **Icon libraries:** a few inline SVGs (see "Icons" above).
- **Axios:** `fetch` is enough.
- **openapi-typescript:** an extra tool; a contract snapshot test covers drift instead.
- **MSW:** Playwright route interception and `vi.fn` fetch mocks are enough.
- **Prettier:** optional, not proposed; ESLint plus editor formatting.
- **Motion, GSAP, Anime.js:** Design_System section 14.2 keeps these as optional future dependencies, not approved now; every motion in this revision is reachable with CSS, SVG and the Web Animations API.

## Security

- **No secrets in the browser.** No key, token or secret exists or is sent. The only `VITE_*` variable is `VITE_API_BASE_URL`. A build test checks `dist/` for the variable names `GEMINI_API_KEY` and `S2C_` and for the Google API key pattern `AIza[0-9A-Za-z_-]{35}`. It never reads `.env`.
- **Untrusted text is rendered as text only.** React escapes text by default. `dangerouslySetInnerHTML` is banned by lint everywhere except `DiagramMermaid`'s SVG insertion. No API string is turned into a link, Markdown or HTML. Hostile strings (`<img onerror>`, `javascript:`, Markdown) are tested in component tests and must appear literally — this now also covers diagram node labels rendered by the Explorer as plain React text children.
- **The Explorer's grammar is an allowlist, not a sanitiser.** `parseSafeDiagram` either accepts a string that already matches the exact grammar `validate_mermaid` produces, or rejects it outright and falls back to tier A; it never attempts to clean up or partially render an input that does not match. Combined with the fact that `diagram.mermaid` itself is always rebuilt server-side by `spec2cloud/mermaid.py` before it reaches the browser, no free-form model text ever reaches either renderer.
- **Mermaid (tier A):**
  - Input is `diagram.mermaid` only, already rebuilt by the core to `graph TD`, plain ids and sanitised labels.
  - Config is `securityLevel: "strict"`, `htmlLabels: false`, `startOnLoad: false`. No other security level is ever configurable (Requirement 5.2, 10.8).
  - No Mermaid `click` directive is used (Requirement 10.8).
  - On a render error, the text alternative is shown.
- **No client arithmetic on money.** Prices, totals and PKR values are displayed as received. The only arithmetic is: the delta subtraction of two server totals (`compareToBaseline`, D3), the drawing-only bar-width ratio (Requirement 15.5, never printed as a number or percentage), and number formatting (Requirement 10.4).
- **Requests.** Requests go to the same origin or a configured base URL, with no credentials or cookies. Requests send only the documented fields.
- **CSP for deployment:** `default-src 'self'; connect-src 'self' <api-origin>; img-src 'self' data:; style-src 'self' 'unsafe-inline'`.
  - Mermaid injects inline styles into its SVG, so `style-src` may need `'unsafe-inline'`. The Explorer (tier B1) does not need it, since its SVG is styled with CSS classes/tokens, not inline styles. The build task verifies the exact minimum CSP and documents it.
  - No `unsafe-eval` is expected. This is verified, not assumed.
- **No storage of results or input** beyond the theme choice (D5) and the Selection hash, which is navigation state carried in the URL, not written to any storage API (Requirement 10.7, 18.4).

## Error Handling

Unchanged from the original design's API client rules (see "API client rules" above) and `src/lib/errors.ts`, with no new error path introduced by this revision except the Explorer's parse failure, which is not a thrown error but a typed `{ok: false, reason}` result handled by rendering tier A instead (Property 2).

- **Network and server errors** (`client.ts`, `errors.ts`): every failure becomes an `ApiError` with a `kind`, routed through `errorView()` to a title, message and recovery actions (Requirement 7.1–7.7). Nothing is logged; raw response text is never shown.
- **Stale results** (`usePlanner`): a failed audit while a previous result exists keeps that result, marks it stale, and offers "Clear previous result" / "Load an offline sample" (Requirement 7.8).
- **Reprice failures** (`useReprice`): the last good `CostResult` is kept at full opacity with "Still showing N users. The recalculation failed: `<message>`." and "Try again" (Requirement 6.12).
- **Diagram failures:** a Mermaid render exception, or an Explorer parse rejection, both degrade to the text alternative (`diagram.text` as `ConnectionList`) plus a short notice — never a blank panel or a thrown error that reaches the user (Requirement 5.5, 5.9, 17.3).
- **Invalid Selection hash:** parsed defensively; any value that doesn't match the expected form or doesn't exist in the current result becomes `null`, never a thrown error (Requirement 18.5, Property 7).
- **Focus management on error:** when an error replaces content the user was reading, focus moves to the error heading; the error stays visible until its cause changes (Requirement 7.10).

## Correctness properties

A property is a characteristic or behavior that should hold true across all valid executions of a system — a formal statement about what the system should do, used here to drive generated-input Vitest tests (no PBT library is installed or added; each property is implemented as a loop over a hand-written table of generated inputs, at least 100 cases per property, not a single example).

### Property 1: Diagram grammar round-trip

*For any* diagram string produced by `spec2cloud/mermaid.py`'s `validate_mermaid` (i.e. any string of the exact shape `graph TD` + `ID["label"]` node lines + `A --> B`/`A -->|label| B` edge lines, with ≤15 nodes and ≤30 edges), `parseSafeDiagram` SHALL succeed and SHALL return a node set and an edge set (as `{from, to, label}` triples) that exactly match the nodes and edges encoded in the string.

**Validates: Requirements 5.1, 17.1**

### Property 2: Non-grammar strings fail closed

*For any* string that is not of the shape described in Property 1 (extra statements, disallowed label characters, missing header, more than 15 nodes or 30 edges, malformed arrows, or arbitrary text), `parseSafeDiagram` SHALL return `{ok: false, ...}`, and the Explorer SHALL fall back to tier A (Mermaid) plus the `diagram.text` connection list rather than rendering a partial or best-effort graph.

**Validates: Requirements 5.5, 5.9, 17.3**

### Property 3: Layout is deterministic and total

*For any* `ParsedDiagram` accepted by Property 1 (including one containing a cycle), calling `layoutDiagram` twice on the same input SHALL produce identical layer and order values for every node, and every node in the input SHALL receive exactly one position in the output (no node is dropped, none appears twice).

**Validates: Requirements 17.2**

### Property 4: Composition bar widths are monotone and unknown lines have no length claim

*For any* list of `LineCost` values, for the "Composition" and "By line" views: for any two paid lines A and B in the same view, if A's `net_cost_usd` is greater than B's, A's drawn width SHALL be greater than or equal to B's; and for any line with `net_cost_usd === null` (`unknown_price` or `unknown_allowance`), its drawn representation SHALL be the fixed-width dashed outline, never a length derived from a number.

**Validates: Requirements 15.5, 16.2, 16.3, 16.5, 16.6**

### Property 5: Rendered money strings never diverge from `format.ts`

*For any* API-shaped `LineCost`, `CostSummary` or `RateInfo` value (including `null` cost fields and the fallback-rate case), every monetary or rate string the UI renders for that value SHALL be character-for-character equal to the corresponding `formatPkr`/`formatUsd`/`formatRate` output for the same field, and a `null` cost field SHALL never render as `"$0.00"` or `"Rs. 0"`.

**Validates: Requirements 4.8, 15.8, 16.5**

### Property 6: Component-to-cost join is exact-match only

*For any* list of `Component` values and any list of `LineCost` values, the set of `LineCost`s shown for a selected component SHALL be exactly those whose `service_name` is identical (`===`) to the component's `cloud_service`; for any pair of strings that are not identical (including case differences, substrings or near-matches), no line built from one SHALL be attributed to a component built from the other.

**Validates: Requirements 17.5, 17.6, 17.7**

### Property 7: Selection hash round-trips, and only for existing items

*For any* `Selection` value drawn from a result's actual lines, services, components and nodes, encoding it to a URL hash and then parsing that hash back against the same result SHALL reproduce the original `Selection`; and *for any* hash string that does not match the `#select=<kind>:<key>` form, or names a `key` absent from the current result (including a hostile string such as `#select=line:<script>`), parsing SHALL yield `null`, never a thrown error and never a partial/garbage Selection.

**Validates: Requirements 18.4, 18.5**

Unit (example-based) tests remain the right tool for: the empty/loading/error state machine transitions (Requirement 7, 15), the exact Streamlit-matching wording strings (already covered by existing `costs.test.ts`/`model.test.ts`/`comparison.test.ts`), the debounce/abort timing of `useReprice` (fake timers, Requirement 6.3, 6.9), and the Playwright keyboard/axe/responsive flows (Requirement 9, 11.3, 11.7) — none of these are "for all inputs" claims about a pure function, so they stay example-based rather than becoming properties.

## Testing strategy

- **Unit tests (Vitest), unchanged scope from the original design, now also covering the new modules:**
  - `format.ts`, `costs.ts`, `comparison.ts`, `severity.ts`, `audit.ts`, `model.ts`, `errors.ts`, `limits.ts` — already covered by existing tests, unchanged by this revision;
  - `diagramGrammar.ts` — Properties 1–3 above, plus the specific edge cases of reserved ids, the 15-node/30-edge boundary, and the exact `FALLBACK_DIAGRAM` string;
  - `motion.ts` — `prefersReducedMotion()` with `matchMedia` mocked, one test per motion item in the Motion section;
  - `client.ts`/`errors.ts` — Error_Body parsing, non-JSON errors, `Retry-After`, abort, `client_network` (already covered, unchanged);
  - `useDebouncedValue`, `useReprice`, `useBaseline` with fake timers (debounce, commit-on-release/Enter, abort of superseded requests, latest-wins, 5,000-reuses-audit-costs);
  - `useSelection` — Property 7, plus `Esc`-clears and new-result-clears behaviour.
- **Component tests (React Testing Library):**
  - planner validation and disabled states;
  - preset selection request body;
  - results rendering with real captured fixtures for all three presets, at both the "full" and "preview" variants;
  - the null cost shown as "unknown", never 0 (Property 5);
  - partial-estimate notice, stale-result banner, hostile-string rendering (including diagram labels through the Explorer);
  - error panels per kind;
  - `DiagramMermaid` mocked: the render path and the failure path;
  - `DiagramExplorer`: keyboard navigation, Selection highlighting, zoom controls, and the fallback-to-tier-A path (Property 2);
  - `CompositionBar`, `SheetLineItems` filter/sort/expand, `BulletGraph` states (Requirement 19.4–19.6);
  - `UsersControl`/`useReprice` pending→recalculating→updated/failed states;
  - token contrast (`tokens.test.ts`, rewritten to the new values, every pair in Design_System 10.1 plus category tokens, both themes, no threshold lowered).
- **Contract test (unchanged):**
  - `openapi.snapshot.json` is exported from the backend with a read-only one-liner: `python -c "import json; from backend.main import create_app; print(json.dumps(create_app().openapi()))"`.
  - The test asserts that every property in the TypeScript types exists in the snapshot schemas with a matching required/optional status, and that the users bounds are 100 and 100,000.
  - Re-export and re-run when the backend changes.
- **Fixtures (unchanged):** responses captured from the real backend in-process, with the exchange rate patched to the labelled 278 fallback:
  - the three presets at 5,000 and 20,000 users;
  - one costs response;
  - representative error bodies.

  Gemini responses are built from preset data in the same shape. No numbers are invented by hand.
- **End-to-end tests (Playwright, Chromium):** run against `vite` with `page.route('/api/**')` serving the fixtures. They cover:
  - landing → planner, including the `SamplePreview` with the API available and with it unavailable (Requirement 2.11–2.12), and a check that the landing page never downloads the Mermaid chunk;
  - preset result;
  - repricing (debounced, one request per settled value, immediate commit on release/Enter);
  - a Gemini success with fallback notice;
  - missing key (Generate disabled);
  - 429 with countdown;
  - quota with offline recovery;
  - `client_network`;
  - Explorer keyboard-only walkthrough (node-to-node, select, Esc) and its fallback when a diagram exceeds the grammar;
  - Selection round-trip through the URL hash and Back button;
  - 360 px and 1280 px layouts, both themes;
  - axe, on landing, planner (empty and error) and results (sample), both themes.

  An optional `@live` smoke test runs against a real local backend (presets and costs only, no Gemini), excluded by default.
- **Python regression:** after every frontend task, the full Python suite must equal the Python_Baseline by test name (D7 keeps `frontend/` out of collection). Unchanged by this revision; no Python file is touched.

## Development, build and verification commands

Unchanged from the original design. These are run from `frontend/` unless noted.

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

Unchanged from the original design.

- The build output is static (`frontend/dist/`, hashed assets). FastAPI does not serve it, and no backend change is planned.
- **Recommended: same origin.** A reverse proxy (Caddy or nginx) serves `dist/` with an SPA fallback to `index.html`, and proxies `/api/` to one Uvicorn worker. No CORS is needed.
  - Set `S2C_TRUST_PROXY=1` only behind that proxy, and make sure it overwrites `X-Forwarded-For`.
- **Separate origins:** set `VITE_API_BASE_URL` at build time and `S2C_CORS_ORIGINS=<exact frontend origin>` on the backend. Never use `*`.
- **Headers:** `Cache-Control: immutable` for hashed assets and `no-cache` for `index.html`, plus the CSP above, `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`.
- **Single worker:** the in-memory rate limiter is per process, so run one Uvicorn worker (Phase 2 limitation).

## Steering and rule updates required (not made by this document)

This design document does not edit any steering file, `docs/design/DESIGN-SYSTEM.md`, `tasks.md` or code; it only records what the implementation tasks must change, consistent with Requirement 12.1 ("Steering SHALL NOT be edited until the wording is approved"). The original design's steering wording (below) is superseded by this list for everything the new requirements touch:

| File | Current text | Why it now conflicts | What the implementation tasks must do |
|---|---|---|---|
| `.kiro/steering/frontend-design.md` | Palette table (page/surface/border/text/primary/link/warn/danger in teal), "Radius 8 px, an 8 px grid, borders instead of shadows", "Transitions are 150 ms at most", "No gradients, glow or decorative motion" | Requirement 13 and 14 specify the Design_System palette (ink/surface/text/warn/danger/free/category tokens), 2 px/4 px radii, and motion up to 300–500 ms for two named expressive moments | Replace the token table with Design_System section 10, replace the radius/grid line with "2 px controls, 4 px panels, flat surfaces, `shadow-float` only on floating layers", replace the 150 ms cap with the three motion bands and the two named expressive exceptions (hero drawing, first-result rule) |
| `.kiro/steering/frontend-design.md` | "Landing (`/`): ... No numbers." | Requirement 2.3/2.6–2.12 allow numbers inside the labelled `SamplePreview` only | Replace with "No number anywhere on `/` except inside the labelled Sample_Preview, which always shows 'Illustrative sample, not Gemini output'" |
| `.kiro/steering/frontend-design.md` | "## Diagram — Render only `diagram.mermaid` ... with Mermaid in `securityLevel: \"strict\"`" | Requirement 5.1 and 17 allow a second renderer (the strict-grammar Explorer) for the same string | Replace with "Render only `diagram.mermaid`, either with Mermaid strict or with the strict-grammar Explorer; never as HTML; never a different `securityLevel`" |
| `.kiro/steering/tech-stack.md` | "In React, render only `diagram.mermaid` from `/api/audits` with `securityLevel: \"strict\"`, lazy-loaded" | Same Explorer addition | Append ", or with the strict-grammar SVG explorer parsing the same string; never as HTML" |
| `.kiro/steering/security.md` | "diagrams are rendered only from the backend-provided `diagram.mermaid` using Mermaid strict mode" | Same Explorer addition | Append "or the strict-grammar Explorer, both from `diagram.mermaid` only" |
| `.kiro/steering/design.md` (`fileMatch: app.py`) | Streamlit-specific palette and rules | No conflict: this design keeps the Streamlit appearance unchanged (Requirement 13.10) | No change |
| `.kiro/steering/structure.md`, `.kiro/steering/workflow.md` | `frontend/` tree entry, the four-application-files-plus-packages rule, the narrow Tests-line exception | No new conflict beyond what Requirement 12.1/R6 already approved in the requirements update | No change beyond what the requirements update already covers |

## Alignment with DESIGN-SYSTEM.md

- **Motion bands.** Design_System section 9.2 and Requirement 14.1–14.3 use the same approved bands: micro-interactions 100–180 ms, functional transitions 180–300 ms, and expressive transitions of about 300–500 ms per element, one-shot and used selectively, with staggered elements separated by at most 120 ms. The expressive tokens are `--s2c-dur-travel` 400 ms (Explorer edge marker), `--s2c-dur-draw` 450 ms (each hero line and the first-result title-block rule) and `--s2c-dur-expressive` 300 ms (landing-to-planner transition). Under reduced motion every token resolves to `--s2c-dur-instant`.
- **C1/C3 deferral.** Per-service subtotals, shares, donut charts and a reliable diagram-node-to-component link (Design_System section 7.3 tiers C1–C3) are out of scope for this design, matching Requirement 1.7 and 16.7. The Explorer's node detail states this limit explicitly rather than guessing a link from label similarity.
- **Revision wording.** The Design_System draft uses "rev 3"; Requirement 15.2 instead specifies "At 20,000 users · Revision 3" and "At 5,000 users (baseline)", which is what `TitleBlock` implements.
