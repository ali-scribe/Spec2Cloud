# Spec2Cloud design system: Precision Engineering + Interactive Cloud Intelligence

Status: approved and implemented by react-frontend Tasks 1–17 (HEAD `7c47538`, 2026-12-10). §20 describes the next direction, "The Estimate", which is approved but not yet built. Where §20 differs from §2–§13, §20 governs new work; the rest of this document still describes the shipped app.

Revision 2026-12-01 (documentation alignment): motion durations in sections 5.2, 9.2, 9.3 and 17 now follow the approved R1 bands (micro 100 to 180 ms, functional 180 to 300 ms, expressive about 300 to 500 ms per element, used selectively), and section 8.5 states what the URL hash may contain. No other decision changed.

Direction: Direction A from `docs/design/DESIGN-DIRECTIONS.md` (the drawing set) is the visual identity; the interaction layer is new and is what this document adds. Section 17 lists every place where this specification goes beyond rules that are currently approved, because those rules must be changed before the matching part is built.

## 0. How this was produced and what it rests on

| Input | Used for |
|---|---|
| `frontend/src/api/types.ts`, `frontend/src/lib/*` (Task 5 and 6) | The only data the UI may show and the presentation helpers that already format it |
| Captured fixtures in `frontend/tests/e2e/fixtures/deterministic/` | Real shapes of `diagram.mermaid`, `audit.components`, `costs.summary.lines` (section 7.1) |
| `spec2cloud/mermaid.py` | The exact grammar of `diagram.mermaid`, which decides what the architecture explorer can do safely |
| `frontend/node_modules/mermaid/package.json` | Mermaid version actually installed: 12.4.0 |
| `docs/design/DESIGN-DIRECTIONS.md` | Direction A palette (contrast computed there), research, rejected patterns |
| `docs/design/RESOURCE-MAP.md` | Licences of all 14 resources, checked 2026-11-30 |
| Contrast script (WCAG 2.2 relative luminance) run 2026-12-01 | Every new colour in section 10 |

The installed design skills were not re-activated for this task. Their findings from Task 7B are reused: UI UX Pro Max (chart and state rules), Impeccable (Persuade versus Operate surfaces, cognitive-load limits) and Unslop by Damir Sokolovsky, https://github.com/heydamir/unslop, CC BY 4.0 (one rich moment per screen, quiet chrome, the anti-pattern list). No skill script, launcher, MCP server or paid service was used.

## 1. Product design philosophy

**Signature line:** "Gemini proposed the architecture. Python priced it." It appears in the landing hero, in every result's title block, and as the heading of the explanation panel. It is true for Gemini results; for offline presets the title block says "Illustrative sample, not Gemini output. Python priced it."

Four commitments:

1. **Show the work.** Every number on screen can be traced, in one interaction, to the API field it came from and to the assumption behind it.
2. **Evidence before ornament.** Each value carries its evidence level (section 4) as a word plus a shape. Colour only reinforces.
3. **Interaction explains.** An interaction earns its place only if it answers a question a student has: what is this part, what does it cost, what changes if more people use it, what can go wrong.
4. **Precise, not cold.** Engineering-drawing discipline (grid, rules, numbered sheets, revisions) with plain-language section names and one sentence of explanation per section.

## 2. Visual identity and design principles

| Element | Rule |
|---|---|
| Sheets | Each result section is a numbered sheet: `S-01 Summary`, `S-02 Line items`, `S-03 Architecture`, `S-04 Free path`, `S-05 Watch out for`, `S-06 Easy to miss`. The identifier is mono, secondary text, sentence case; the plain name is the heading. From "The Estimate" on, the sheets are grouped into four chapters (§20.2) and keep their ids and headings |
| Title block | A ruled strip at the top of every result: project, source, users, rate, price-list date, revision. The product's signature element |
| Revisions | Each successful reprice is shown as a revision: `At 5,000 users (baseline)`, `At 20,000 users`. Words, not letters (resolves 7B question 4); a small mono `rev 2` tag is secondary |
| Annotations | Leader-line callouts (1 px rule plus mono label) for definitions and evidence notes, as on a drawing. Always also present as text in the reading order |
| Grid | 4 px base, 12 columns, rules align across sheets; figures sit in one right-aligned mono column |
| Corners | 2 px controls, 4 px panels, never pills except the severity marker |
| Depth | Flat. Surface steps and 1 px rules; one neutral shadow only on floating layers (tooltip, popover, drawer, dialog) |
| One rich moment per screen | Landing: the live product preview. Planner: the PKR figure plus cost composition bar. Architecture sheet: the diagram |
| Never | Gradients, glow, glass, neon, bento grids, equal KPI cards with mini charts, emoji, uppercase tracked labels (except the required HIGH/MEDIUM/LOW words, untracked), "AI-powered" badges, "verified total", invented data |

## 3. High-interaction experience principles

Interaction intensity is high, but it is spent where it explains something.

| Principle | Concrete rule |
|---|---|
| Every visual is explorable | Every chart segment, diagram node, component row and cost line is focusable and selectable, and selection is shared across views (section 6.4) |
| Selection is global and reversible | One selected item at a time per result (`selection: {kind, key} or null`). `Esc` clears. Selection is reflected in the URL hash so Back undoes it (`#select=service:Cloud%20Run`); nothing is stored |
| Hover previews, click commits | Hover or focus shows a preview (highlight plus tooltip); click, `Enter` or `Space` commits the selection and opens the detail panel. No essential information is hover-only |
| Progressive disclosure | Each sheet shows its summary first; details expand in place (`<details>` or disclosure buttons). First-visit explanations ("What is a free allowance?") are open; they can be collapsed and stay collapsed for the session only |
| Requests are explicit | Any control that changes a backend input shows three distinct states: showing result for N, requesting result for M, showing result for M (section 8.6). No figure ever changes without a completed API response |
| Motion explains state | Motion budget per surface: landing may use expressive motion; planner and results use functional and interactive motion only (section 9) |
| Density by surface | Landing: spacious. Input panel: medium. Results sheets: dense tables with generous space around the PKR figure |
| Interaction limit | At most four interactive choices visible at a decision point (Impeccable cognitive-load rule); more are grouped |

## 4. Data truth rules (binding for every interaction)

These restate the approved rules in the terms an interaction designer needs.

| Rule | Consequence for the design |
|---|---|
| All money comes from the API | Figures shown: `net_known_pkr`, `net_known_usd`, `gross_known_usd`, per-line `gross_cost_usd` and `net_cost_usd`, `rate.rate`. The UI may format them, never compute new ones |
| No browser totals or subtotals | No per-service sum, no share percentage, no "free part of the bill" figure, unless the API sends it. Section 8 shows per-line values only; per-service subtotals are a backend proposal (C3) |
| Visual scale is allowed, derived figures are not | A bar may be drawn with a width proportional to a line's `net_cost_usd` relative to the largest line in the same view. The number printed next to it is always the API value. No "%" is printed |
| Unknown is never 0 | Unknown lines are drawn as dashed, empty outlines with no length claim, labelled with their status text |
| No interpolated money | Numbers never count up through intermediate values, because those values never came from the API. Money changes with a short crossfade between the old and new API values (section 9.5) |
| Usage is always an estimate | Quantities carry "estimate" and the assumption text is one interaction away |
| Only prices are verified | Allowed words: "price checked <date>", "known cost". Forbidden: "verified cost", "verified total", "exact bill" |
| Samples are labelled | `source = "sample"` always shows "Illustrative sample, not Gemini output" |
| Diagram source | Only `diagram.mermaid` from `/api/audits`. Any alternative rendering of it is a renderer change that needs approval (section 7.3, B1) |

### Evidence levels and their encoding

| Level | Data | Word on screen | Shape | Colour token |
|---|---|---|---|---|
| Known cost | line `status = paid` | the USD amount | solid square marker, solid bar | `chart-known` |
| Within free allowance | `within_free_allowance` | "$0.00 (within verified free allowance)" | ring marker, outlined bar with zero length tick | `chart-free` |
| Price not verified | `unknown_price` | "unknown (billable usage, price not verified)" | dashed ring, dashed empty outline | `chart-unknown` |
| Allowance cannot be applied | `unknown_allowance` | "unknown (free allowance cannot be applied)" | dashed ring with slash | `chart-unknown` |
| Estimated usage | every `quantity_monthly` | "estimate" | dotted underline on the quantity | text-2 |
| Fallback rate | `rate.live = false` | the API `rate.label`, e.g. "fallback rate 278, not live" | outlined warning tag | `warn` |
| Sample | `source = sample` | sample label | outlined tag | text-2 |

## 5. Landing page (`/`, Persuade surface)

Length: four viewport-height sections at most at 1280 x 800.

### 5.1 Section order

| # | Section | What the user sees | What the user can do |
|---|---|---|---|
| L1 | Hero | Headline "See your cloud bill in rupees before you deploy", one sentence ("Describe your app. Gemini proposes the architecture, Python prices it from a checked price list, and you see the free path and the traps."), primary button "Start planning", secondary "Explore a sample", and the drafting illustration on the right | Start planning (to `/plan`), explore a sample (scrolls to L2 and focuses its first preset) |
| L2 | Live preview | A working miniature of the results workspace for one offline preset, with three preset tabs and three view tabs | Switch preset, switch view, select a component or a cost line, open the sample in the planner |
| L3 | How it is made | Three numbered steps drawn as one annotated strip: 1 Describe (you), 2 Propose (Gemini: services and usage), 3 Price (Python: `pricing.json`, checked <date>) | Expand each step for one paragraph; the "Price" step links to the price-list date from `/api/health` |
| L4 | What you get, and the honest limits | Four short items: monthly bill in PKR, free deployment path, three risks, hidden cost traps; then a ruled box "What Spec2Cloud does not do" (no live billing, not a quote, free tiers can change) | Start planning |

Footer: "Estimates only, not a quote", pricing source with `pricing_last_verified`, "Free tier is not guaranteed".

### 5.2 The hero illustration (expressive motion)

- **What it is:** an inline SVG drawing of a generic system (browser, web app, API, database, storage) drawn in drafting style: thin rules, mono labels, a title block corner reading "Illustration, not your app".
- **Motion:** on first load the connection lines draw in once (stroke-dashoffset, each line over `draw` = 450 ms, starts staggered by 120 ms, `--s2c-ease-out`), then a single small marker travels each line once to show direction. Then everything is still. No loop.
- **Reduced motion:** the finished drawing appears at once.
- **Data:** none. It contains no numbers and no service names beyond generic words, so it is decoration that cannot be mistaken for a result. `aria-hidden="true"`.
- **Feasibility:** Frontend work (CSS and SVG only).

### 5.3 The live preview (the landing page's rich moment)

- **Data source:** `GET /api/presets` for the tabs, then `POST /api/audits {"preset": <name>}` for the chosen preset. Preset audits never call Gemini (backend design) but they do count against the general limit of 60 requests per minute.
- **When it loads:** when L2 first scrolls into view or receives focus (IntersectionObserver), not on page load. One request per preset, cached in memory for the visit; nothing is stored.
- **What it shows:** the same title block, PKR figure, composition bar and sheet tabs as the planner (shared components), at a smaller scale, labelled "Illustrative sample, not Gemini output" in the title block.
- **Views:** `Architecture` (components and connections, section 7), `Cost` (composition bar and top lines, section 8), `Risks` (three risk notes).
- **Interactions:** selecting a component highlights its connections and shows a one-line detail; selecting a cost line shows its status words and assumption; "Open this sample in the planner" goes to `/plan?preset=<name>`.
- **States:** loading shows the skeleton of the preview at final size (no layout shift); if the API is unreachable the preview shows the illustration, the sentence "The live sample needs the Spec2Cloud server. Start it, or open the planner." and the "Start planning" action. No numbers are ever shown without a successful response.
- **Feasibility:** Frontend work, but it conflicts with two approved rules (Requirement 2: "no numbers" on the landing page; Requirement 5.6: Mermaid not downloaded on the landing page). The preview therefore never uses Mermaid; its architecture view uses the component list and connection list (A2 and B2 in section 7). Approval is needed for showing API numbers on the landing page (section 17).
## 6. Planner workspace (`/plan`, Operate surface)

### 6.1 Shell

| Region | Width at 1280 px | Content |
|---|---|---|
| Header (56 px) | full | Wordmark "Spec2Cloud", nav (Overview, Planner), API status tag from `/api/health` ("Server ready", "Gemini not set up", "Server unreachable"), theme toggle |
| Input panel | 360 px, sticky | Preset picker (three rows), description field, users control, Generate button, a one-line note on what Generate does |
| Results | fluid, max 880 px | Title block, then sheets S-01 to S-06 |
| Sheet index | 160 px rail at 1440 px and wider, otherwise hidden | In-page navigation to each sheet with its status word (for example `S-02 Line items, 6 unknown`). It is a `<nav>` with `aria-current` |

Content width is capped at 1440 px. Below 1024 px the input panel stacks above the results and collapses to a summary row ("Campus Carpool FYP, 20,000 users, Edit") once a result exists.

### 6.2 Results order and what each sheet answers

| Sheet | Question it answers | Main element | Chapter (§20.2) |
|---|---|---|---|
| Title block | Where did this come from and what was assumed? | Ruled strip (section 2) | Report header, before the chapters |
| S-01 Summary | How much per month, and how sure is that? | PKR figure, summary label, composition bar, four key figures, baseline comparison | Cost |
| S-02 Line items | Which services cost what? | Cost table with evidence markers, per-line bars, filters | Cost |
| S-03 Architecture | What runs and how is it connected? | Architecture explorer (section 7) | Architecture |
| S-04 Free path | How do I run it for free, and where are the limits? | Free-tier steps with eligibility, region and limits rows | Free path |
| S-05 Watch out for | What can go wrong? | Three risk notes, severity word plus marker, "Fix:" line | Risks and assumptions |
| S-06 Easy to miss | What is not in the total? | Unknown lines, dropped keys, notes, assumptions, fallback-rate warning | Risks and assumptions |

This order follows the approved results order, with the summary before the table and the architecture after it.

### 6.3 Empty, loading, error and stale states of the workspace

| State | What the user sees |
|---|---|
| Empty (no result yet) | The title block drawn as an empty frame with field names and dashes, and the sentence "Pick an offline sample or describe your app, then Generate." No numbers |
| Generating | Inputs disabled; Generate reads "Generating..." with a progress bar of indeterminate type in the title block; sheets show skeletons at final size with `aria-busy="true"`; the live region announces "Generating your plan" once |
| Error, no result | A review note (red rule, the `errorView` title and message, its recovery actions) where S-01 would be |
| Error with previous result | The previous result stays; the title block gains "Previous result: the latest request failed"; the error note sits above S-01 with "Clear previous result" and "Load an offline sample" |
| Repricing | See section 8.6 |

## 7. Architecture explorer (sheet S-03)

### 7.1 What the data really allows

From `spec2cloud/mermaid.py` and the captured fixtures:

- `diagram.mermaid` is always rebuilt by the core into a tiny, fixed grammar: the header `graph TD`, one line per node `ID["label"]`, one line per edge `A --> B` or `A -->|label| B`. Labels contain only letters, digits, spaces and `./&+:,_()-`. At most 15 nodes and 30 edges. Any other input becomes the fallback diagram.
- `diagram.text` is one "A -> B (label)" line per edge.
- `audit.components` lists name, cloud service, purpose and category (`compute`, `database`, `storage`, `networking`, `security`, `other`).
- Cost lines carry `service_name`. In the Campus Carpool fixture, component `cloud_service` values ("Cloud Run", "Firestore", "Secret Manager", "Artifact Registry") match line `service_name` values exactly; "Firebase Hosting (not priced here)" has no lines.
- **There is no shared key between diagram nodes and components.** The node "FastAPI on Cloud Run" and the component "FastAPI backend / Cloud Run" are the same thing to a human, but nothing in the data says so. Node labels are written by Gemini (or the preset) and differ from component names.

### 7.2 What happens when a user clicks a component

The explorer has two linked panes: the diagram and the component list. Their interaction differs because of 7.1.

| User action | Interface response | Information displayed | Data source |
|---|---|---|---|
| Click or `Enter` on a component row | Row becomes selected (selected surface, 2 px left rule in its category colour); detail panel opens beside the list (below it on mobile) | Name, cloud service, category word and marker, purpose, then "Cost lines for <cloud service>": every line whose `service_name` equals the component's `cloud_service` exactly, each with its API amount and status words; free-path step for that service if its `service_name` matches; "No priced lines for this service" otherwise | `audit.components`, `costs.summary.lines`, `audit.free_tier_path` |
| Click or `Enter` on a diagram node (tier B1) | Node selected; its edges and direct neighbours highlighted, everything else dimmed to 40 % opacity; a marker travels each outgoing edge once | Node label, "Receives from" and "Sends to" lists with edge labels | Parsed `diagram.mermaid` |
| Hover or focus on a node or row | Preview highlight only; tooltip with the label and category or connection count | Same as above, short | Same |
| `Esc` or click on empty canvas | Selection cleared | | |
| "Show cost in Line items" in the detail panel | Scrolls to S-02 with the table filtered to that service and the rows highlighted | | Shared selection (8.5) |

A diagram node is never automatically tied to a component or to a cost, because the data cannot support that link. The node detail says so in one line: "Diagram labels come from the proposal; see Components for services and costs." Tier C1 removes this limit.

### 7.3 Capability tiers

**A. Supported by the current architecture (Ready once components exist)**

| ID | Capability |
|---|---|
| A1 | Mermaid 12.4 renders `diagram.mermaid` lazily with `securityLevel: "strict"`, `htmlLabels: false`, themed through `themeVariables` with the tokens in section 10 (exact variable names to be confirmed against the installed version in the build task) |
| A2 | `diagram.text` shown as a numbered connection list beside the diagram and used as its accessible description |
| A3 | "Diagram simplified for safety." when `diagram.valid` is false |
| A4 | Component list from `audit.components` with category word and marker |

**B. Frontend-only, no API change**

| ID | Capability | Notes |
|---|---|---|
| B1 | **Explorer renderer (recommended):** parse `diagram.mermaid` with a strict TypeScript port of the core's grammar and draw the graph as React-rendered SVG. Nodes are `<button>`-like focusable groups (`role="button"`, `tabindex`), labels are React text nodes (escaped), edges are SVG paths. Layout: layered top-down (longest-path layering; nodes in a layer ordered by first appearance; if a cycle is found, layers by first appearance). Any line that does not match the grammar, more than 15 nodes or 30 edges, or a parse error: fall back to A1 plus A2 | Needs approval: it changes the rule "render only with Mermaid" into "render only from `diagram.mermaid`, either with Mermaid strict or with the strict-grammar SVG explorer". Nothing is ever injected as HTML; no Mermaid `click` directives |
| B2 | Component list to cost lines join by exact `cloud_service == service_name` | No fuzzy matching. Unmatched components say so |
| B3 | Shared selection across S-01 composition bar, S-02 table and S-03 component list (8.5) | |
| B4 | Category markers on components; evidence markers on their cost lines | |
| B5 | Edge direction animation on selection (one pass), static arrows otherwise | Reduced motion: no travel, highlight only |
| B6 | Zoom and pan for large graphs: buttons `+`, `-`, `Fit` and keyboard (`+`/`-`/`0`), no pinch-only or drag-only control | Only when the drawing exceeds its frame |

**C. Requires backend or API approval**

| ID | Change | What it unlocks |
|---|---|---|
| C1 | Structured diagram in `AuditResponse`: `diagram.nodes[{id, label, component_index or null}]`, `diagram.edges[{from, to, label}]` | Reliable node-to-component link: clicking a node shows its service, category and cost lines; no client parsing |
| C2 | Category per node (from C1) | Category colour on diagram nodes |
| C3 | Per-service subtotal and share computed in Python (`summary.services[{service_name, net_known_usd, net_known_pkr, has_unknown}]`) | A per-service composition chart and donut without browser arithmetic |
| C4 | Usage item to component link | "Which assumptions drive this component" in the detail panel |

**Not recommended**

| Idea | Why not |
|---|---|
| `securityLevel: "loose"`, Mermaid `click` callbacks, `htmlLabels: true` | Weakens the approved security boundary |
| Attaching listeners to Mermaid's internal SVG element ids | Ids are an internal detail (not verified for 12.4), SVG groups are not focusable, breaks on upgrades |
| Matching node labels to components by similarity | Guesswork shown as fact |
| Force-directed physics layout | New dependency, constant motion, unstable positions |
| Drawing an architecture from `audit.components` alone | Invents connections the API never sent |

### 7.4 Explorer layout and states

- Desktop: diagram frame (two thirds) and component list with detail panel (one third), both under the sheet heading. The connection list (A2) is a disclosure under the diagram, open by default on first visit.
- Mobile (below 768 px): component list first (it carries the costs), diagram second in a frame that fits width, connection list open. Zoom buttons only if needed.
- Loading: skeleton frame at final aspect ratio. Mermaid or explorer failure: "The diagram could not be drawn here. Its connections are listed below." with A2 shown. Invalid diagram: A3 notice above the drawing.
## 8. Dynamic cost intelligence (sheets S-01, S-02, S-04 to S-06)

### 8.1 Summary (S-01)

```
+----------------------------------------------------------------------------+
| Known monthly cost (priced services only)                  At 20,000 users |
| Rs. 1,896                                              +Rs. 1,896 vs 5,000 |
| about $6.82 USD at 278.00 PKR/USD (fallback rate 278, not live)            |
| Known cost only. The real total may be higher: 3 services have unverified  |
| prices.                                                                    |
| [composition bar: Cloud Run lines solid | 1 free ring | 6 dashed unknown]  |
| Priced services 1 of 4 | Known cost (USD) $6.82 | Highest risk HIGH        |
+----------------------------------------------------------------------------+
```

- PKR figure: display size, mono tabular figures, the one rich moment of the planner. Label and caption strings come from `summaryLabel()`; never "Estimated monthly bill" while `has_unknown` is true.
- USD line, rate and label: secondary text; the rate label is the API's own.
- Partial-estimate notice (`partialEstimateNotice()`) as an amber-ruled note naming the unpriced services.
- Key figures row: three compact figures, not cards. "Highest risk" shows the word plus marker and links to S-05.
- Every figure has an info button (`(i)`, 24 x 24 px target) that opens a popover explaining where the number comes from ("net_known_pkr: known cost after free allowances, in PKR at the shown rate. Services without a checked price are not included.").

### 8.2 Composition bar (S-01) and its views

One horizontal bar, full sheet width, 24 px tall, with three views on a segmented control: `Composition`, `By line`, `Free vs paid`.

| View | Drawing | Printed values | Interaction |
|---|---|---|---|
| Composition | Paid lines as solid segments, width proportional to each line's API `net_cost_usd` among the paid lines; then one ring per free-allowance line; then one dashed, fixed-width block "6 lines not priced" | Each segment's API USD value in its tooltip and in the table; never a percentage | Hover or focus a segment: tooltip (service, item, amount, status words). Click: selects the line (8.5) |
| By line | Horizontal bars, one row per line, sorted by API `net_cost_usd` (unknown lines last, as dashed outlines with their status text) | API amount right-aligned in mono | Row click selects; keyboard arrow keys move between rows |
| Free vs paid | Three labelled groups with counts of lines: "Paid", "Within free allowance", "Price not verified or allowance not applied", each listing its lines | Counts of lines (not money) and each line's API amount | Click a line selects it |

Rules: no donut chart (shares of a partial total mislead, and per-service shares need C3); no 3D; no gradient fills; segment separators are 2 px page-colour gaps; the selected segment gets a 2 px `focus` outline and the others dim to 60 %.

When all lines are free (`net_known_usd = 0` and nothing unknown) the bar shows only rings and the sentence from `summaryLabel()` ("Within verified free allowances. Allowances can change.").

### 8.3 Line items (S-02)

- Real `<table>` with columns: Service and item, Monthly usage (estimate), Before free tier, After free tier, Status. Header sticky within the sheet. Figures right-aligned, mono, tabular.
- Filter control above it (segmented, four options): All, Paid, Within free allowance, Not priced. The count beside each option is a count of lines.
- Sort: by After free tier (API value), by service name. Sorted column shows `aria-sort`.
- Row expand (disclosure button in the first cell): monthly quantity, free allowance, paid quantity, the usage assumption(s) whose `pricing_key` equals the line's key, and the item label. All API text.
- Each row has its evidence marker and words; unknown rows have a dashed bottom rule.
- Below the table: the "price not verified" explanation (`PRICE_NOT_VERIFIED_NOTE`) and dropped keys (`droppedKeysText`).

### 8.4 Baseline comparison (S-01)

A bullet graph (Stephen Few) under the PKR figure, shown only when the current users value is not 5,000:

- One horizontal track; a solid bar for the current `net_known_pkr`; a 2 px vertical tick for the baseline `net_known_pkr`; both labelled with their API values ("At 20,000 users Rs. 1,896", "At 5,000 users Rs. 0").
- Scale: from 0 to the larger of the two API values. Values are drawn, not computed.
- Text below: `compareToBaseline().text` ("+Rs. 1,896 vs 5,000-user baseline"), the percentage only when `percentText` exists, and `partialNote` when either side is partial.
- Increase is drawn in neutral ink with a plus sign, never green; decrease uses a minus sign.
- States from `compareToBaseline().state`: `at_baseline` (no graph, the text "This is the 5,000-user baseline"), `unavailable` with reason `missing_baseline` ("Fetching the 5,000-user baseline..." while the extra request runs, then the graph), `rate_mismatch` ("The exchange rate changed between the two results, so they are not compared. Recalculate to compare.").

### 8.5 Shared selection

`selection` is one value for the whole result: `{kind: "line", key: pricing_key}`, `{kind: "service", key: service_name}`, `{kind: "component", key: index}` or `{kind: "node", key: node id}`.

| Selected | Composition bar | Line items | Component list | Diagram |
|---|---|---|---|---|
| A line | its segment outlined | row highlighted and scrolled into view if the user asks ("Show in table") | its component highlighted if `cloud_service` matches | unchanged (no reliable link, see 7.1) |
| A service | its segments outlined | filtered to the service | the component highlighted | unchanged |
| A component | its service's segments outlined | rows of that service highlighted | selected, detail open | unchanged |
| A node (B1) | unchanged | unchanged | unchanged | node and neighbours highlighted |

Selection never scrolls the page by itself; it announces "Selected Cloud Run, 3 lines" in the polite live region.

**What the URL hash may contain.** Only `#select=<kind>:<key>`, where `kind` is `line`, `service`, `component` or `node` and `key` is a non-sensitive identifier of the selected item: the diagram node id (grammar `[A-Za-z][A-Za-z0-9_]{0,29}`), the component's position in `audit.components`, or the line's `pricing_key` or `service_name` already shown on screen, percent-encoded and at most 100 characters. The hash never contains the app description, audit results, figures, API responses, error text, model names, rates, keys or other secrets. A hash is only used to look up an item in the result already shown; it is never rendered as text or HTML, and an invalid or unknown value selects nothing. It is navigation state, not stored data (`history.replaceState`, no storage APIs).

### 8.6 Users control and recalculation

The control changes a backend input, so it has explicit states. It satisfies Requirement 6.3 (wait 400 ms after the last change, cancel superseded requests) and adds a visible pending state.

| Moment | What the user sees | Request |
|---|---|---|
| Idle | Slider and number field show the users value of the shown result; title block "At 20,000 users" | none |
| Dragging the slider or typing | The thumb or field shows the new value; above the figures a pending bar "Showing 20,000 users. Will recalculate for 50,000." Figures dim to 70 % and keep their old values | none yet |
| 400 ms after the last change, or on release, or `Enter` | Pending bar: "Recalculating for 50,000 users..." with an indeterminate progress line; `aria-busy` on S-01 and S-02 | `POST /api/costs`; a newer change aborts it |
| Response received | New values crossfade in (section 9.5); title block "At 50,000 users · Revision 3"; baseline graph updates; live region "Updated for 50,000 users" | |
| Failure | Old figures return to full opacity with a review note "Still showing 20,000 users. The recalculation failed: <errorView message>." and "Try again" | |
| Back to 5,000 | The audit's own 5,000-user `costs` are reused, no request | none |

Slider: 100 to 100,000, step 100, ticks and labels at 100, 5,000, 50,000, 100,000. Number field accepts typed values and validates with `isValidUsers()`; invalid values show the error inline and never send a request.

### 8.7 Risks and hidden costs (S-05, S-06)

- **Risk notes:** three numbered notes, each with the severity word (HIGH, MEDIUM, LOW) and its marker (filled triangle, filled circle, open triangle), title, explanation, and a mono "Fix:" line. The notes keep the API order; a "Sort by severity" toggle uses `sortRisksBySeverity()`.
- **Easy to miss:** grouped disclosure list with counts per group: unknown lines (linked to their rows), dropped pricing keys, notes, assumptions, fallback-rate warning. Each group opens in place.
- **Free path (S-04):** one step per `free_tier_path` item with rows Alternative, Eligibility, Region, Limits and overage; the sheet always ends with "Free allowances are not guaranteed zero-cost hosting. Usage beyond them is billed."
## 9. Motion and animation system

### 9.1 Principles

1. Motion shows what changed, where it came from, or what is connected. Nothing moves on its own after it settles.
2. Information is never delayed: content is readable from the first frame of any transition (opacity starts at 0.6 or higher for content, transforms are at most 8 px).
3. Money never animates through values the API did not send (section 4).
4. One easing family, a few durations, named properties only (`transition-[opacity,transform]`, never `transition-all`); never animate `width`, `height`, `top` or `left`. Bars grow with `transform: scaleX()` from a fixed origin.
5. Reduced motion keeps every function and removes every travel, draw and scale.

### 9.2 Tokens

| Token | Value | Use |
|---|---|---|
| `--s2c-dur-instant` | 0 ms | Reduced-motion replacement |
| `--s2c-dur-fast` | 120 ms | Hover, press, focus, tooltip in and out (micro, 100 to 180 ms) |
| `--s2c-dur-base` | 180 ms | Expand and collapse, selection highlight, value crossfade (functional, 180 to 300 ms) |
| `--s2c-dur-slow` | 260 ms | Drawer and dialog in, view switch, bar rescale (functional) |
| `--s2c-dur-expressive` | 300 ms | Landing-to-planner view transition (expressive, lower end) |
| `--s2c-dur-travel` | 400 ms | One pass of a direction marker along an edge (expressive, one-shot) |
| `--s2c-dur-draw` | 450 ms | One line of the landing hero drawing, and the first-result title block rule (expressive, one-shot) |
| `--s2c-ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | Most transitions |
| `--s2c-ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | Entering elements |
| `--s2c-ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | Exiting elements (exits are about 30 % shorter than entries, never below 100 ms) |
| `--s2c-stagger` | 40 ms (max 6 items); 120 ms at most between expressive elements | Skeleton-to-content reveal of rows; hero line starts |

Bands: micro-interactions 100 to 180 ms; functional transitions 180 to 300 ms; expressive transitions about 300 to 500 ms per element, one-shot, used only for the landing hero drawing, the edge-direction marker, the first-result title block rule and the landing-to-planner transition. The indeterminate progress line is a repeating indicator, not a transition; its 1,200 ms cycle runs only while a request is in progress. Under reduced motion every token resolves to `--s2c-dur-instant`.

### 9.3 Catalogue

| Category | Element | Behaviour | Reduced motion |
|---|---|---|---|
| Functional | Skeleton to content | Content fades in 0.6 to 1 opacity over `base`, rows staggered 40 ms | Instant |
| Functional | Bar rescale after reprice | Old bars `scaleX` to new API widths over `slow` | Instant |
| Functional | Selection | Highlight colour and outline over `fast`; others dim over `base` | Same, colour only |
| Expressive | Edge direction (B5) | A 6 px marker travels each edge of the selected node once over `travel` (400 ms) | No marker; edges thicken |
| Functional | Expand and collapse | Height via `grid-template-rows: 0fr` to `1fr` and opacity over `base` | Instant |
| Functional | Pending reprice | Figures dim to 70 % over `fast`; indeterminate progress line (a 30 % segment moving across 1,200 ms, repeating only while the request runs) | Static "Recalculating..." text, no moving line |
| Interactive | Button | Hover: surface step over `fast`. Press: `scale(0.98)` over `fast` (120 ms). Loading: label swaps to "Generating..." with a static spinner glyph that rotates (rotation stops under reduced motion) | No scale, no rotation |
| Interactive | Tooltip and popover | Fade plus 4 px rise over `fast`; exit over 100 ms | Fade only |
| Interactive | Drawer and dialog | Slide 16 px plus fade over `slow`; backdrop fade | Fade only |
| Interactive | Tabs and segmented controls | Active indicator slides under the new tab over `base` | Jumps |
| Interactive | Copy and success feedback | Inline "Copied" text for 2 s, no toast | Same |
| Expressive | Landing hero drawing | Each line draws once over `draw` (450 ms), starts 120 ms apart; one marker travels each line once over `travel` (400 ms) | Finished drawing |
| Expressive | Landing to planner | View Transitions API crossfade of the preview into the planner results over `expressive` (300 ms) where supported; plain navigation elsewhere | Plain navigation |
| Expressive | First result arrival | The title block rule draws left to right over `draw` (450 ms) once per new audit (not per reprice) | Instant |
| Functional (planned, §20.4) | Line-items reorder (`useFlipList`) | After a filter or sort, rows move from their old place to their new one with FLIP: `transform` only, over `slow`, at most 15 rows. The DOM order changes at once, so focus and reading order are right from the first frame | Instant reorder |
| Functional (planned, §20.4) | Chapter-strip marker | The 2 px `ink` rule appears under the current chapter with an opacity crossfade over `base`; it does not slide | Appears at once |
| Functional (planned, §20.4) | Reading-progress rule | A 2 px rule under the chapter strip scales with scroll position (CSS scroll-driven animation, `transform: scaleX()`). Optional progressive enhancement (§20.6) | Not shown |

### 9.4 Feedback states

- **Success:** the changed value crossfades and the live region announces it. No toast, no checkmark animation.
- **Warning:** amber-ruled note appears with the expand transition; it stays until the cause changes.
- **Error:** red-ruled review note, focus moves to its heading when it replaces content the user was reading; it never auto-dismisses.

### 9.5 Value changes (money and counts)

Old value fades to 0 while moving 4 px up, new value fades in from 4 px below, `base` duration, both API values. Under reduced motion the new value replaces the old one at once. A screen reader hears the new value once through the live region, never intermediate values.

### 9.6 Implementation

All of section 9 is achievable with CSS transitions and keyframes, SVG `stroke-dashoffset`, CSS `offset-path` (or stroke-dash animation as fallback) for edge markers, the Web Animations API where JavaScript timing is needed, `matchMedia("(prefers-reduced-motion: reduce)")`, IntersectionObserver for the landing preview, and the View Transitions API as a progressive enhancement. No animation library is needed (section 14).

## 10. Design tokens

All tokens are CSS custom properties named `--s2c-*` on `:root`, mapped into Tailwind 4 with `@theme inline` exactly as the current `src/styles/index.css` does (the Tailwind default palette and shadows stay cleared). The OS theme decides the first theme; the header toggle sets `data-theme` and stores only that choice.

### 10.1 Colour (all contrast values computed 2026-12-01 with the WCAG 2.2 formula)

| Token | Light | Dark | Role and checked contrast |
|---|---|---|---|
| `page` | `#f4f5f2` | `#121513` | Page ground |
| `surface` | `#ffffff` | `#191d1a` | Sheets, panels |
| `surface-2` | `#e9ebe6` | `#222723` | Input panel, table header, title block |
| `hover` | `#eef0ec` | `#202521` | Row and button hover surface |
| `selected` | `#e3ebf6` | `#1e2a3c` | Selected row or segment ground; only 1.2:1 against `surface`, so selection always adds a 2 px `ink` rule or outline (WCAG 1.4.11) |
| `rule` | `#c9cdc4` | `#39403a` | Decorative separators only (about 1.6:1 by design) |
| `control` | `#6b7268` | `#76807a` | Input, slider track and toggle boundaries: 4.13 light, 3.72 dark on the weakest ground (needs 3.0) |
| `text` | `#1a1e1a` | `#e3e7e1` | Primary text: 14.05 light, 11.56 dark at worst (on `selected`) |
| `text-2` | `#4a5148` | `#aab3a8` | Secondary text, sheet identifiers: 6.82 light, 6.70 dark at worst |
| `ink` | `#1f4e8c` | `#8db4ff` | Accent: primary action, links, focus ring, selection rule, known-cost chart: 6.92 light, 6.96 dark at worst |
| `ink-hover` | `#183f73` | `#a9c6ff` | Primary button hover: white text 10.51, dark text 10.69 |
| `on-ink` | `#ffffff` | `#121513` | Text on `ink`: 8.31 light, 8.85 dark |
| `danger` | `#b3261e` | `#ff9f94` | HIGH risk, errors: 5.44 light, 7.70 dark at worst |
| `warn` | `#7a4f00` | `#f0b74a` | Unknown, partial, fallback rate: 5.94 light, 8.37 dark at worst |
| `free` | `#2b6436` | `#7fc98a` | Within free allowance: 5.87 light, 7.68 dark at worst |
| `disabled` | `#7d847b` | `#7f8780` | Disabled labels (exempt from 1.4.3; 3.85 light, 4.61 dark) |
| `focus` | = `ink` | = `ink` | 2 px outline, 2 px offset: 6.92 light, 7.31 dark against `surface-2` |

**Chart tokens:** `chart-known` = `ink`, `chart-free` = `free`, `chart-unknown` = `warn`, `chart-baseline` = `text`. Known and free are close in luminance (1.18:1 in light), so they are always distinguished by shape (solid bar versus ring) and by words, never by hue alone.

**Category tokens** (architecture components; always a labelled marker, never colour alone):

| Category | Marker shape | Light | Dark | Worst contrast (light, dark) |
|---|---|---|---|---|
| compute | square | `#2f5d9e` | `#9fb8e6` | 5.50, 7.21 |
| database | cylinder glyph | `#6b3fa0` | `#c9a8ff` | 6.15, 7.25 |
| storage | stacked bars | `#7a5200` | `#e8b65e` | 5.76, 7.77 |
| networking | diamond | `#17665f` | `#6fd3c6` | 5.63, 8.13 |
| security | shield glyph | `#9b2c4f` | `#ff9dbb` | 6.10, 7.43 |
| other | circle | `#555c54` | `#aab3a8` | 5.74, 6.70 |

Dark `compute` (`#9fb8e6`) is close to `ink` (`#8db4ff`); the shape and word carry the meaning, and category colour is used only on 8 px markers and the 2 px selected rule.

### 10.2 Typography

| Token | Value |
|---|---|
| `font-sans` | `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` (unchanged) |
| `font-mono` | `ui-monospace, "Cascadia Code", "SF Mono", Menlo, Consolas, "Liberation Mono", monospace` |
| Numerals | Every figure: `font-variant-numeric: tabular-nums lining-nums` (utility `tabular-nums`) |
| `font-display` (added, §20.5) | `"Estimate Serif", "Estimate Serif Fallback", ui-serif, Georgia, Cambria, "Times New Roman", serif`. PKR figure and chapter titles only. One subsetted WOFF2 with `tnum` and `lnum`, at most 60 kB, `font-display: optional`, one preload, and a metric-tuned `local()` fallback face |

| Step | Size / line height | Weight | Use |
|---|---|---|---|
| `text-xs` | 12 / 16 px | 400 | Sheet identifiers, chart axis labels (mono) |
| `text-sm` | 14 / 20 px | 400, 600 | Table cells, labels, captions |
| `text-base` | 16 / 24 px | 400 | Body, inputs |
| `text-lg` | 19 / 28 px | 600 | Sheet headings |
| `text-xl` | 23 / 30 px | 600 | Page headings in the planner |
| `text-2xl` | 28 / 34 px | 600 | Key figures |
| `text-figure` | 40 / 44 px | 600, mono | The PKR figure |
| `text-display` | clamp(40px, 5vw, 56px) / 1.1 | 600 | Landing headline only (Persuade surface) |

Letter spacing 0 everywhere; `-0.01em` only at 40 px and above. Sentence case. Severity words in capitals without tracking. No italics for emphasis.

### 10.3 Spacing, grid and layout

- Spacing scale (Tailwind `--spacing: 4px` base): 0, 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Inside a group smaller than between groups: table row 36 px tall, list gap 8, sheet padding 24, gap between sheets 32, landing section gap 96.
- Grid: 12 columns, 24 px gutters at 1024 px and wider, 16 px below.
- Content widths: `container-content` 1440 px (results max 880 px), `container-panel` 360 px, `container-prose` 68ch.
- Breakpoints (Tailwind defaults kept, one added): `sm` 640, `md` 768, `lg` 1024, `xl` 1280, `2xl` 1440 (set `--breakpoint-2xl: 90rem`).

### 10.4 Surfaces and details

| Token | Value | Use |
|---|---|---|
| `radius-control` | 2 px | Buttons, inputs, tabs, tags |
| `radius-panel` | 4 px | Sheets, panels, popovers, dialogs |
| `radius-marker` | 9999 px | Severity and evidence markers only |
| `border-rule` | 1 px `rule` | Decorative separators |
| `border-control` | 1 px `control` | Control boundaries |
| `border-emphasis` | 2 px | Title block frame, selected rule, review-note left rule |
| `shadow-float` | light `0 8px 24px rgb(26 30 26 / 0.16)`, dark `0 8px 24px rgb(0 0 0 / 0.5)` | Tooltip, popover, drawer, dialog only |
| Elevation | 0 flat, 1 sticky (rule only, no shadow), 2 floating (`shadow-float`) | |
| Focus ring | `outline: 2px solid var(--s2c-focus); outline-offset: 2px` | Every focusable element |
| Hover | `hover` surface, or `ink-hover` on primary buttons | |
| Active | `scale(0.98)` on buttons, `selected` surface plus `ink` rule on rows | |
| Disabled | `disabled` text, `control` border at 50 % opacity, `cursor: not-allowed`, reason text next to it | |
## 11. Components

Icons: a small hand-authored inline SVG set (about 14 glyphs: category markers, evidence markers, severity markers, info, close, chevron, zoom in, zoom out, fit, theme), 16 px, 1.5 px stroke, `currentColor`. No icon library.

| Component | Anatomy and sizes | States | Keyboard and semantics |
|---|---|---|---|
| Button, primary | `ink` fill, `on-ink` text 14/600, 40 px tall (44 px on touch layouts), 16 px side padding, `radius-control` | hover `ink-hover`; press scale 0.98; focus ring; loading label "Generating..." and `aria-busy`; disabled with reason text | `<button>`; one primary per region |
| Button, secondary | transparent, `control` border, `text` | hover `hover` surface | `<button>` or `<a>` when it navigates |
| Text button | `ink` text, underline on hover and focus | | |
| Input, textarea | `surface` ground, `control` border, 40 px tall, label above (14/600), helper below (12, `text-2`), count right-aligned for the description ("312 / 4,000") | focus ring; error: `danger` border plus message below starting with the field name; disabled | `<label for>`; `aria-describedby` for helper and error; error also in the form summary |
| Slider | 4 px `control` track, `ink` filled part, 20 px thumb with 2 px `surface` ring, ticks at 100, 5,000, 50,000, 100,000 | drag shows value bubble; pending state (8.6) | `<input type="range">` with `aria-valuetext="20,000 users"`; arrow keys step 100, Page keys step 5,000; always paired with a number field |
| Select | native `<select>` styled with the input tokens | | native keyboard |
| Tabs and segmented control | 36 px items, active item has 2 px `ink` underline (tabs) or `selected` ground plus `ink` border (segmented) | | Tabs: WAI-ARIA tabs pattern, arrows move, `Enter` not needed; segmented: radio group |
| Navigation | header links 14/600, current page has 2 px `ink` underline; sheet index rail with status words | | `<nav aria-label>`, `aria-current` |
| Sheet (panel) | `surface`, `border-rule`, `radius-panel`, 24 px padding, header row: mono identifier, heading, optional actions on the right | collapsed or expanded where the sheet allows | `<section aria-labelledby>`; heading level h2 |
| Title block | `surface-2`, 2 px frame, key-value cells in a 3 x 2 grid (mono values) | empty frame state; previous-result state | `<dl>` |
| Tooltip | `surface` with `shadow-float`, 12/16 text, max 280 px, 8 px from its target | appears after 300 ms hover or immediately on focus; `Esc` closes | `role="tooltip"`, `aria-describedby`; never the only place for information |
| Popover (info) | like tooltip, 320 px, may contain a link | open on click or `Enter`, closes on `Esc` and outside click | Popover API or `<dialog>` non-modal; focus moves in and back |
| Dialog | centred, max 560 px, `radius-panel`, `shadow-float`, backdrop | | `<dialog>` with `showModal()`, focus trapped, `Esc` closes; used only for confirmations that cannot be inline (none planned in the MVP) |
| Drawer | right side, 400 px (full width below 768 px) | | `<dialog>`; used for the component detail on mobile only |
| Expandable section | disclosure button with chevron, heading text, count | expanded or collapsed | `aria-expanded`, `aria-controls`, or native `<details>` |
| Badge and status tag | 20 px tall, 12/16 text, `radius-control`, outlined (never filled colour blocks), leading marker glyph | | text always present; tags are not interactive |
| Severity marker | HIGH filled triangle `danger`, MEDIUM filled circle `warn`, LOW open triangle `text-2`, each followed by the word | | the word is the accessible name |
| Charts | section 8; every chart has a caption, a visible "Show as table" toggle and an `aria-describedby` summary sentence | hover, focus, selected, dimmed | segments are focusable (`role="button"` or rows in a list), arrow keys move between them |
| Architecture diagram | section 7 | | section 12 |
| Skeleton | `surface-2` blocks at the final size of the content, no shimmer | | container `aria-busy="true"`; live region text instead |
| Empty state | one sentence, one primary action, no illustration in the planner | | |
| Error state | review note: 2 px `danger` left rule, title (600), message, recovery buttons from `errorView().actions` | | `role="alert"` only when it appears after an action |
| Notification | inline notes only (warning, error, info); no toasts, because results errors must stay until resolved | | one polite live region for status, `role="alert"` for errors |

## 12. Accessibility (WCAG 2.2 AA)

| Area | Requirement |
|---|---|
| Contrast | Section 10.1 values; text at least 4.5:1, control boundaries and focus at least 3:1, in both themes, re-checked by the existing `tokens.test.ts` approach when tokens change |
| Colour | Every status, category, severity and chart series has a word and a shape (1.4.1) |
| Keyboard | Every interaction in sections 5 to 8 has a keyboard path: `Tab` between regions, arrow keys within charts, lists, tabs and the diagram, `Enter`/`Space` to select, `Esc` to clear or close. Skip link to results. No keyboard traps |
| Focus | 2 px ring, never hidden by sticky headers (2.4.11: sticky elements use `scroll-padding-top`) |
| Targets | At least 24 x 24 px (2.5.8); primary controls 40 px, 44 px on touch layouts |
| Semantics | Landmarks (`header`, `nav`, `main`, `footer`), one h1 per page, h2 per sheet, real tables, `<dl>` for title block, native controls |
| Screen readers | One polite live region announces loading, updated results, selection and errors once; charts have a summary sentence and a table equivalent; the diagram has the connection list (A2) as its description and, in B1, each node announces "FastAPI on Cloud Run, receives from 1, sends to 2" |
| Hover | No information only on hover (1.4.13: tooltips are dismissable, hoverable and persistent) |
| Motion | `prefers-reduced-motion` handled per section 9.3; no flashing |
| Zoom and reflow | Usable at 320 px width and 200 % zoom; the diagram frame scrolls inside itself, the page does not scroll sideways |
| Testing | axe in Playwright with no serious or critical violations, keyboard-only walkthrough of the demo flow, both themes |

## 13. Responsive behaviour

| Width | Layout |
|---|---|
| 1440 px and up | Header, input panel 360 px, results 880 px, sheet index rail 160 px |
| 1024 to 1439 px | Input panel and results; sheet index hidden (sheets link from the title block) |
| 768 to 1023 px | Input panel above results, collapsing to a summary row after a result; tables keep columns |
| Below 768 px | Single column. Cost table becomes stacked line cards (all five values per card). Composition bar keeps full width; "By line" becomes the default view. Architecture: component list first, diagram second, detail in a drawer. Bullet graph stays full width. Users slider plus number field on one row each |
| Landing below 768 px | Headline, sentence, actions, then the live preview (smaller, same tabs); the hero illustration moves below the actions at 60 % height |
| Every width ("The Estimate", §20.3) | The chapter status strip is sticky below the header at every width, and replaces the 1440 px sheet index rail for new work. Chapter sections use `scroll-margin-top` equal to the height of the sticky layers |

## 14. Animation and component resources

### 14.1 Minimum tooling: none to add

| Layer | Covers |
|---|---|
| CSS transitions and keyframes | Every hover, press, focus, expand, crossfade, skeleton, bar rescale, tab indicator |
| SVG with CSS (`stroke-dashoffset`, `offset-path`) | Hero line drawing, edge direction markers |
| Browser APIs | Web Animations API, IntersectionObserver, `matchMedia`, View Transitions API (progressive), Popover API and `<dialog>` |
| React 19 (installed) | State, refs, transitions for pending UI (`useTransition`) |
| Mermaid 12.4 (installed) | Tier A diagram |

The whole specification can be built without a new dependency. Tier B1 is custom TypeScript and SVG.

### 14.2 Optional future dependencies (each needs explicit approval)

| Package | Licence (checked 2026-11-30) | Free for this project | Would add | Recommendation |
|---|---|---|---|---|
| Motion (`motion`) | MIT | Yes | Layout animations when rows re-order after sorting or filtering (FLIP), shared-element transitions, spring physics | Not needed now. Reconsider only if sort and filter reordering without layout animation feels confusing in testing |
| GSAP | Proprietary GSAP licence (Webflow), free including commercial use; bans use in tools competing with Webflow's visual builder | Yes, but not open source | Complex timelines, scroll-linked scenes | Not recommended: the planned timelines are one-shot and short |
| Anime.js | MIT | Yes | Lightweight timelines and SVG morphing | Not recommended: duplicates CSS for this scope |

### 14.3 Component references (reference only, nothing copied)

| Resource | Licence | Use as reference for | Do not |
|---|---|---|---|
| ReUI | MIT | Table density, filter bar, data-grid states | Install the shadcn registry or TanStack Table |
| Kokonut UI | MIT | How AI products show "proposed by the model" versus computed results | Copy its gradient or glow styles |
| Cult UI | MIT | Segmented controls, expandable panels | Adopt Motion through it |
| Velora UI | MIT | Landing section rhythm | Use its Next.js templates |
| React Bits | MIT + Commons Clause | Ideas for line-draw and reveal effects only | Copy components (redistribution limits) |
| Animate UI | MIT + Commons Clause | Ideas for tab indicator and tooltip motion only | Copy components |
| UI UX Pro Max, Impeccable, Unslop | MIT, Apache-2.0, CC BY 4.0 | Research, critique and anti-slop review, explicitly activated | Let them change tokens or add packages |

Any copied snippet needs approval, a header comment with source, author, licence and commit, and an entry in `THIRD_PARTY_NOTICES.md` (rule in `RESOURCE-MAP.md`).
## 15. Technical feasibility

Classes: **Ready** (supported by current architecture and dependencies), **Frontend work** (existing API and approved dependencies), **Dependency approval**, **Backend approval**, **Not recommended**. "Rule approval" marks frontend work that changes an approved product or design rule (section 17).

| # | Feature | User action and response | Data source | Approach | Accessible alternative | Loading and failure | Deps | Backend | Class |
|---|---|---|---|---|---|---|---|---|---|
| F1 | Hero drafting illustration | None; draws once on load | None (generic art) | Inline SVG, CSS dash animation | `aria-hidden`; nothing to miss | Static if motion reduced | None | No | Frontend work, rule approval (expressive motion) |
| F2 | Landing live preview | Pick preset or view, select items; preview updates | `/api/presets`, `POST /api/audits {preset}` | Shared result components at small scale, lazy on view | Same keyboard model; tabs pattern | Skeleton; server-down message with no numbers | None | No | Frontend work, rule approval (numbers on landing) |
| F3 | Preview to planner transition | "Open this sample in the planner" | Same response, re-requested on `/plan` | View Transitions API if present | Plain navigation | Plain navigation | None | No | Frontend work |
| F4 | Mermaid diagram (tier A) | View; connection list | `diagram.mermaid`, `diagram.text` | Lazy Mermaid, strict, themed | Connection list | Skeleton; failure shows list | Mermaid (installed) | No | Ready |
| F5 | Explorer renderer (B1) | Click or arrow to a node; neighbours highlight; marker travels | Parsed `diagram.mermaid` | Strict TS grammar port, layered SVG, focusable nodes | Node list with receives/sends; connection list | Falls back to F4 on any parse issue | None | No | Frontend work, rule approval (second renderer) |
| F6 | Component detail with its cost lines | Select a component; panel lists its lines | `audit.components`, `summary.lines`, `free_tier_path` | Exact `cloud_service == service_name` join | Panel is inline text; drawer on mobile | "No priced lines for this service" | None | No | Frontend work |
| F7 | Node to component and cost link | Select a node; see its service and cost | Not available today | Needs C1 | | | | Yes | Backend approval |
| F8 | Composition bar with three views | Hover or focus segment for tooltip; click to select; switch view | `summary.lines` | SVG or CSS bars scaled by API values, no derived numbers printed | "Show as table" plus arrow-key navigation | Skeleton bar; hidden on error | None | No | Frontend work |
| F9 | Per-service donut or shares | Hover a slice for its share | Not available (needs a Python total per service) | Needs C3 | | | | Yes | Backend approval; donut itself not recommended |
| F10 | Line items filter, sort, expand | Choose filter; sort; expand a row | `summary.lines`, `audit.usage` | Native table, `aria-sort`, disclosures | Table is the accessible view | Skeleton rows | None | No | Frontend work |
| F11 | Baseline bullet graph | Move users away from 5,000 | Two API `CostResult`s via `compareToBaseline()` | SVG track, bar and tick | Text sentence always shown | "Fetching the 5,000-user baseline..."; unavailable reasons | None | No (extra `POST /api/costs` already approved, D3) | Frontend work |
| F12 | Users control with explicit pending state | Drag or type; see pending, then recalculating, then new values | `POST /api/costs` | Debounce 400 ms plus commit on release or `Enter`, abort superseded | Number field; live region announcements | Keep old values, inline error, "Try again" | None | No | Frontend work |
| F13 | Counting-up money animation | | | | | | | | Not recommended (shows values the API never sent) |
| F14 | Shared selection and URL hash | Select anywhere; Back clears | Client state | One selection value, `history.replaceState` for hash | Live region announces selection | n/a | None | No | Frontend work |
| F15 | Info popovers on figures | Click `(i)` | Static explanation text plus API field values | Popover API or `<dialog>` | Keyboard open and close, text in reading order on mobile | n/a | None | No | Frontend work |
| F16 | Animated row reordering after sort or filter | Sort; rows glide to new places | Client state | FLIP technique | Instant reorder | n/a | Optional Motion | No | Frontend work without animation; Dependency approval for Motion |
| F17 | Theme from OS plus toggle | Toggle theme | `prefers-color-scheme`, stored choice | Existing approved approach (D5) | Toggle is a labelled button | n/a | None | No | Ready |
| F18 | Diagram zoom and pan | `+`, `-`, `Fit` buttons or keys | Rendered SVG | CSS transform on the frame | Buttons, no drag-only gesture | n/a | None | No | Frontend work |

## 16. Current capabilities versus future possibilities

| Today, without approval of anything new | After rule approval (frontend only) | After backend approval |
|---|---|---|
| Mermaid diagram with connection list, components list with exact-match cost lines, composition bar, line items with filters, bullet baseline, explicit reprice states, shared selection between bar, table and components, popovers, theme | Clickable explorer diagram (B1), live preview with numbers on the landing page, expressive hero drawing, motion durations above 150 ms | Node-to-component and node-to-cost links (C1, C2), per-service subtotals and shares (C3), assumption-to-component links (C4) |

## 17. Conflicts with currently approved rules (need a decision before building)

| # | Current rule (where) | This specification | Proposed resolution |
|---|---|---|---|
| R1 | Transitions 150 ms at most (`frontend-design.md`, design.md) | Micro 100 to 180 ms, functional 180 to 300 ms, expressive about 300 to 500 ms per element (section 9.2) | Approved 2026-12-01; update the steering file to the section 9 tokens |
| R2 | "No ... decorative motion" (`frontend-design.md`) | Hero line drawing and first-result rule drawing | Allow these two named expressive moments only |
| R3 | Landing page shows no numbers (`frontend-design.md`, Requirement 2) | Live preview shows API numbers for a labelled sample | Allow numbers on the landing page only from a live API response, labelled as a sample |
| R4 | Render only `diagram.mermaid` with Mermaid strict (`tech-stack.md`, `security.md`, Requirement 5) | Second renderer (B1) from the same string through a strict grammar parser | Change to "only from `diagram.mermaid`, rendered by Mermaid strict or by the strict-grammar explorer; never as HTML" |
| R5 | Palette, 8 px radius and teal primary (`frontend-design.md`, `src/styles/index.css`, `tokens.test.ts`) | Direction A palette, 2 and 4 px radii, drafting-blue accent | Replace the token table and its test in the implementation task; the Streamlit palette (`design.md`, `.streamlit/config.toml`) stays as it is, so the two apps will look different |
| R6 | React tasks 7 to 13 in `.kiro/specs/react-frontend/tasks.md` describe the earlier design | New components and states | Update requirements, design and tasks through the spec workflow after approval |
| R7 | Requirement 6.3: reprice 400 ms after the last change | Adds commit on release and `Enter`, plus visible pending state | Compatible; record the pending state in Requirement 6 |

R2 to R5 were accepted in practice: react-frontend Tasks 7–17 built them and §20 builds on them. This table is kept as the record of the decisions.

## 18. Implementation checklist (after approval)

1. Approve or reject R1 to R7 and the open decisions in section 19.
2. Update the react-frontend requirements, design and tasks through the spec workflow; update `frontend-design.md` and the affected steering lines.
3. Replace tokens in `src/styles/index.css` and extend `tokens.test.ts` to cover every pair in section 10.1 (text 4.5:1, boundaries and focus 3:1, both themes).
4. Build the icon set and base components (section 11) with Vitest and Testing Library tests for states and keyboard.
5. Build the title block, sheets and S-01 summary with `buildCostView` and `compareToBaseline`; no new arithmetic.
6. Build the composition bar and line items (F8, F10) with table alternatives.
7. Build the users control with the explicit states (F12) and the bullet graph (F11).
8. Build tier A diagram (F4); then, if approved, the strict-grammar explorer (F5) with property tests that every core-valid diagram parses and anything else falls back.
9. Build component detail and shared selection (F6, F14).
10. Build the landing page (F1, F2, F3) after R2 and R3 are decided.
11. Motion tokens and reduced-motion tests (`matchMedia` mocked) for every item in section 9.3.
12. Playwright: demo flow keyboard-only, both themes, 360 px and 1280 px, axe with no serious or critical issues.
13. Bundle check: Mermaid stays lazy and is not loaded on `/`. The JS entry size is reported, not enforced: last measured 121.67 kB gzip (Vite) / 120.54 kB (Node zlib), 2026-12-10, by `src/test/dist.test.ts`. 81.9 kB was an undocumented pre-redesign figure.
14. Python suite unchanged; no backend file touched.

## 19. Open decisions

1. Approve tier B1 (second renderer from the same Mermaid string), or keep Mermaid only and make the component list the interactive part of S-03.
2. Approve numbers in the landing live preview (R3), or show the preview with the architecture and risk views only.
3. Raise C1 and C3 as a later backend proposal, or leave the node-to-cost link out of scope.
4. Keep the Streamlit palette as it is (two different looks), or plan a later Streamlit restyle.
5. Revision wording: resolved 2026-12-01 as "At 20,000 users · Revision 3" (baseline: "At 5,000 users (baseline)").

## 20. The Estimate (next direction, approved 2026-12-11, not yet built)

Source: `docs/design/redesign/BRAINSTORM-01.md`, `BRAINSTORM-02.md` and the redesign-foundations spec. Steering: `.kiro/steering/frontend-design.md`. The tokens of §10 stay; §20 changes composition, not palette.

### 20.1 Direction and the known-cost-only state

The report reads like a printed quotation: one dominant PKR figure, ruled rows and whitespace instead of bordered boxes. A result is partial whenever any usage item lacks a verified price, and that is the normal case today. The Cost hero therefore treats "known cost only" as a first-class state:
- the figure, what it covers and what it leaves out are stated together;
- unknown is a word in the amount column, on a dashed rule, and never looks like zero;
- the wording rules of §4 and `frontend-design.md` apply unchanged, and no browser arithmetic is added.

### 20.2 Chapters

One report route holds four chapters, in this order, after the report header (title block, attribution, notices):

| Chapter | Sheets |
|---|---|
| Cost | S-01 Summary, S-02 Line items |
| Architecture | S-03 Architecture |
| Free path | S-04 Free path |
| Risks and assumptions | S-05 Watch out for, S-06 Easy to miss |

Every chapter stays rendered, for print and shared selection. The sheets keep their ids, headings and behaviour (§6–§8).

### 20.3 Chapter status strip

The pattern:
- a sticky strip at every width;
- in-page navigation (`<nav>` with links and `aria-current`), not a tablist;
- the current chapter marked with the 2 px `ink` rule;
- it never writes the URL hash, which is reserved for `#select=` (§8.5).

The status words, the state before any result exists, and focus and scrolling behaviour are defined in `.kiro/steering/frontend-design.md` (Chapter bar), which is the authority.

### 20.4 Motion moments and planned test changes

The three planned moments are in §9.3. None needs a library: they use the helpers in `frontend/src/lib/animate.ts` and the tokens in `frontend/src/lib/motion.ts`.

Each change to `frontend/src/lib/motion.audit.test.ts` lands **with the stage that builds its hook**, not before. The assessment below is against the audit as it is today:
- its `ALLOW` object holds `Map<file, count>` entries (`strokeDashoffset`, `infinite`, `lowOpacity`), plus `expressiveUse`;
- its translate rule flags only **literal** pixel values above 8, because `clean()` replaces template parts;
- its opacity rule counts any `{…}` block with `opacity` below 0.6, CSS included.

| Hook | Applied by | Change to the audit | Deliberate-violation coverage |
|---|---|---|---|
| `useFlipList` | The Cost chapter stage | **None.** Run-time distances (`` `translateY(${dy}px)` ``) are not literals, so the existing rule allows them. The existing test "does not flag … data-driven movement" already covers this | Existing case "large literal translate" (`translateY(16px)`) |
| Chapter-strip marker | The chapter-bar stage | **None,** if it is a class-based opacity transition (a `transition-[opacity]` class with the `base` token), so no keyframe or CSS rule is written with opacity below 0.6. A WAAPI keyframe from opacity 0 would need a `lowOpacity` entry instead, and is not planned | Existing cases "entrance below 0.6" and "unknown transition property" |
| Reading-progress rule | The chapter-bar stage | **A new rule, not an exception.** Today nothing checks `animation-timeline`. Add an `ALLOW` entry in the existing `Map<file, count>` form (indicative name `scrollTimeline: new Map([["styles/index.css", 1]])`), plus a scanner that counts `animation-timeline` uses per file and requires each one to sit inside `@media (prefers-reduced-motion: no-preference)` and `@supports (animation-timeline: scroll())`. Its `@keyframes` animate only `transform`, which the existing keyframe-property rule already enforces | New cases: a use outside the media query fails, a use in another file fails, and a second use in `index.css` fails |

### 20.5 Display font

Estimate Serif, a renamed subset of Source Serif 4 (Adobe, SIL OFL 1.1), for the PKR figure and chapter titles only. It is renamed because the subset is a Modified Version and "Source" is a Reserved Font Name; the family name never contains "Source".
- File: `frontend/public/fonts/estimate-serif-600-latin.woff2` (13,004 bytes, `tnum` and `lnum` kept), served at `/fonts/estimate-serif-600-latin.woff2` with one preload. Licence: `/fonts/OFL.txt`. Credit: `THIRD_PARTY_NOTICES.md`.
- In this stage only the S-01 PKR figure (`[data-figure="pkr"]`) uses it, with `font-variant-numeric: lining-nums tabular-nums`. Chapter titles use it when the chapter stage builds them.
- The rules are in `frontend-design.md`, and the approval is in `tech-stack.md` ("Approved assets"). The measurement is in the redesign-foundations spec (`design.md` §11), and the build and the box measurement are in the redesign-type-and-brand spec (`design.md` §8 and §11).

### 20.6 Scroll-driven animation support (checked 2026-12-11)

| Browser | `animation-timeline` with `scroll()` / `view()` |
|---|---|
| Chrome, Edge | 115 and later |
| Firefox | 159 and later (released 2026-10-27, on by default) |
| Safari, macOS and iOS | 26.0 and later |
| Samsung Internet | 23 and later |
| Opera Mini, UC Browser, KaiOS | Not supported or unknown |

Sources:
- caniuse, https://caniuse.com/mdn-css_properties_animation-timeline;
- web.dev, "New to the web platform in October", https://web.dev/blog/web-platform-10-2026, which calls the feature Baseline Newly available from Firefox 159.

Older browser versions still in use lack it.

The reading-progress rule is therefore **optional progressive enhancement**. It shows reading position only; no information or function depends on it. Without support, or under reduced motion, it is not shown and nothing else changes. The strip's `aria-current`, driven by IntersectionObserver, is the real position indicator.