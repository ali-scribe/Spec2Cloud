# Redesign brainstorm 01: "The Estimate"

Status: brainstorm only, 2026-12-10. Nothing here is approved or implemented. No source, test, steering, config or dependency was changed.

Direction under study: **The Estimate**. A printed-quotation feel, with:
- one dominant PKR figure;
- ruled rows and whitespace in place of bordered boxes;
- four chapters in one report route (Architecture, Cost, Free path, Risks and assumptions) under a sticky chapter bar at every width;
- a landing page that leads with a real, labelled sample result;
- a print stylesheet for the report.

## 0. What this rests on

| Input | What it decided |
|---|---|
| `.kiro/steering/frontend-design.md` | Tokens, wording rules, the system-font rule, the results order, no Mermaid on `/` |
| `docs/design/DESIGN-SYSTEM.md` §1, 2, 4, 6–8 | Data-truth rules, evidence levels and their shapes, the sheet model, selection, the users control |
| `frontend/src/pages/LandingPage.tsx` | The current hero, then the sample preview (`useSamplePreview`, loaded only after interaction) |
| `frontend/src/components/results/ResultsWorkspace.tsx` | Title block, notices, reprice note, then six stacked sheets that share one `useSelection` |
| `frontend/src/components/results/SheetSummary.tsx` | Summary label, `MoneyFigure`, USD caption, partial notice, fallback-rate badge, `BulletGraph`, `CompositionBar`, then four key figures |
| `frontend/src/styles/index.css` | `--s2c-*` tokens, system font stacks, 2 px and 4 px radii, motion tokens |
| `pricing.json` | 14 usage items; only the 3 Cloud Run items have a price. Most results are partial |
| `spec2cloud/export.py` (read-only) | The core already writes the markdown total with an "at least" prefix when lines are unknown. That is existing product wording, not something invented here |
| Tests (read-only search) | Constraints on what may change (section 6) |

### Skills and tools used

- **Kesai MCP, read-only**:
  - `get_design_playbook` (pattern `detail`, mode `platform`, bold, with the user's direction);
  - `find_references` for `navigation`, `analytics`, `docs`, `landing` and `pricing`. Landing and pricing returned **no references**, so the landing concepts below rest on first principles, not on shipped screens;
  - `compare_components` (tabs);
  - `search_components` (number counter, scroll spy).
- **Impeccable and Unslop**: their principles applied by hand.
  - From Impeccable, the split by mode: the landing page is a Persuade surface, the report an Operate surface.
  - From Unslop, by Damir Sokolovsky (https://github.com/heydamir/unslop, CC BY 4.0): one bright element, quiet chrome, one signature detail.
- No skill script, launcher, installer or image service was run. Nothing was installed or copied.

### Kesai references and what each contributes

| Reference | Carry over | Leave out |
|---|---|---|
| Umami, website overview | One jump in type scale (figure far larger than everything else, nothing in between) | Green and red delta pills: an increase must never be green here |
| Plane, work items grouped by state | Group headers that carry a name and a count, so a long list reads as sections without boxes; 1 px separators | 24 px controls (too dense for students); five accent colours |
| Docmost, page editor | A centred reading column of about 670 px under a large title | Emoji page icons |
| Excalidraw, main menu | One accent colour marks only the active item | Hand-drawn hint arrows |
| Formbricks, survey summary | The only filled button is the primary action | Rows of stat cards |

## 1. The problem every concept must solve

Only 3 of 14 usage items have a price, so most results are partial. The summary must make "known cost only" a first-class state:
- **never a confident total**: "Estimated monthly bill" appears only when nothing is unknown;
- **unknown never looks like zero**: no empty bar, no `Rs. 0` without its sentence;
- **numbers only from the API**: no new subtotals or shares (Requirement 1.7), and no percentages (Task 12.4 decision).

Data the hero can use without new arithmetic:

| Need | Source |
|---|---|
| Figure | `net_known_pkr`, `net_known_usd`, `rate` |
| Evidence state | `has_unknown`, `unknown_line_count`, `coverage.priced_services` / `total_services`, `coverage.unknown_services` |
| Per-line status | `lines[].status` |
| Baseline | `compareToBaseline().text` |
| Wording | `costs.label`, `partialNotice`, captions (`lib/audit.ts`) |

Line counts per status are counts of lines, not money. The "Free vs paid" view already shows them.

---

## 2. Cost chapter hero

### Concept 2A: "The statement" (a ledger with an open line)

The hero reads like the bottom of a printed quotation. The figure sits at the top. Beneath it a three-row ledger states, in the amount column, what the figure includes and what it leaves out. Unknown is a **row with the word "unknown" where the amount would be**, on a dashed rule. It is not a bar of zero length, and not a footnote.

```
 COST                                                   At 20,000 users · Revision 2
 ─────────────────────────────────────────────────────────────────────────────────
 Known monthly cost (priced services only)

 Rs. 16,174                                  ← display figure, serif or mono, 64-80 px
 about $58.18 at 278.00 PKR/USD   [fallback rate 278, not live]

 ─────────────────────────────────────────────────────────────────────────────────
  Priced         Cloud Run · 3 lines                              Rs. 16,174
  Free           Firestore deletes · 1 line                    within allowance
  Not priced     Firestore, Secret Manager, Artifact Reg. · 6     unknown  ┄┄┄┄
 ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
  Known part only. The real total may be higher.
 ─────────────────────────────────────────────────────────────────────────────────
  vs 5,000-user baseline        +Rs. 16,174          ▕████████████████▏ │ tick
 ─────────────────────────────────────────────────────────────────────────────────
  Lines  [Composition] [By line] [Free vs paid]
  ████████████████████▌██████▌█▌ ○ ┊┄┄┄┄┄┄┄┄┄ 6 lines not priced ┄┄┄┄┄┄┄┊
```

- **Ledger rows.**
  - The "Priced" amount is the **same API figure** as the headline (`net_known_pkr`). It is restated, not summed, and appears only when every priced line belongs to that one row's group.
  - If priced lines span several services, the row shows only the line count ("Priced, 4 lines") and no amount. A per-service amount would be a browser subtotal, which Requirement 1.7 forbids.
  - "Free" and "Not priced" show words, never figures.
- **At Rs. 0 with unknown lines**, the figure gets the existing sentence "Rs. 0 is the known part only. This does not mean the deployment is free." directly under it, at body size.

**Reuses:** `MoneyFigure`, `costs.label`, `costs.usdCaption`, `Badge` (fallback rate), `BulletGraph` (its rule and tick, restyled as a ledger row), `CompositionBar` (unchanged behaviour, restyled), `EvidenceMarker` (row markers), `InfoPopover`.

**New:** `CostStatement` (the ledger), plus a dashed "open line" rule style.

**What it does for the user:** a student reads the figure and, in the same eye movement, the line that says what it does not cover. "Unknown" sits in the amount column, where a reader expects a number, so it cannot be mistaken for zero.

**What could go wrong:**
- Restating the figure in the "Priced" row looks like a repeat (Kesai's `said-twice` tell). Mitigation: the row shows the amount only when there is one priced group, otherwise the count.
- Grouping rows by status needs no arithmetic. Naming the services in the "Not priced" row comes from `coverage.unknown_services`.
- On a 360 px phone the ledger's three columns must stack into two lines per row.

**Conflicts:**
- `SheetSummary.test.tsx`, `ReportSheets.test.tsx` and `results.spec.ts` assert today's structure and wording (the key-figures `dl`, the `data-summary-label` and `data-partial-notice` attributes, the "S-01 Summary" heading). They would need reviewed updates.
- `frontend-design.md`, Results order: "cost summary" then "cost table" is still met if Line items follows the hero inside the Cost chapter.

### Concept 2B: "The dimensioned ruler" (the evidence is the drawing)

The composition bar becomes the hero. A full-width ruler shows every cost line as a cell:
- a solid cell for a known cost, its width scaled to the API value as today;
- a ring for a line within the free allowance;
- a **dashed open cell** for a line with no price, always the same fixed width so it never claims a size.

The PKR figure is written as a **dimension label** above the solid span only, like a measurement on an engineering drawing. The figure visibly measures only part of the work.

```
 COST                                                   At 20,000 users · Revision 2
 ─────────────────────────────────────────────────────────────────────────────────

           ├──────────── Rs. 16,174 known ───────────┤
           │                                          │
  ┌────────┴──────────────────────────────────────────┴─┬──┬┄┄┄┬┄┄┄┬┄┄┄┬┄┄┄┬┄┄┄┬┄┄┄┐
  │ ███████████████████████████████████████████████████ │○ │   │   │   │   │   │   │
  └─────────────────────────────────────────────────────┴──┴┄┄┄┴┄┄┄┴┄┄┄┴┄┄┄┴┄┄┄┴┄┄┄┘
    3 priced lines                                       1 free   6 not priced, unknown
                                                                  ├──── no price ────┤

  Known monthly cost (priced services only). The real total may be higher.
  about $58.18 at 278.00 PKR/USD   [fallback rate 278, not live]

  Baseline   ├── Rs. 0 at 5,000 users      +Rs. 16,174 vs 5,000-user baseline
```

- **The dimension line** is drawn over the solid cells' span. Its position is a drawing ratio, as `lib/composition.ts` already allows (never printed as a number).
- **Unknown lines get their own dimension**, "no price", so they are measured with words.
- **Selecting a cell** works as in today's `CompositionBar`: tooltip, select, and "Show in table".

**Reuses:** `CompositionBar` logic (segments, selection, tooltip, "Show in table", FLIP), `lib/composition.ts` scale, `compareToBaseline`, `MoneyFigure`, `EvidenceMarker` shapes.

**New:** `DimensionRuler` (SVG dimension lines, leader ticks), `CellRuler` (fixed-width dashed cells).

**What it does for the user:** the partial state is spatial, with no reading needed. Six empty cells next to three full ones say "most of this has no price" before any text. It is also the most distinctive visual in the product.

**What could go wrong:**
- The figure becomes a label rather than the biggest thing on the page, which weakens "one dominant PKR figure".
- With 15 lines on a 360 px phone the cells get thin. That needs a stacked "By line" fallback, which DESIGN-SYSTEM §13 already requires below 768 px.
- If a single line holds 99% of the known cost, the others draw as slivers. Mitigation: a minimum cell width for the drawing only, still never printed.
- Screen readers need the same content as text: today's "Show as table" stays.

**Conflicts:**
- `CompositionBar.test.tsx` and `motion.audit.test.ts`: the bar's `scaleX` rule stays, and the dimension line has to be drawn with transform or opacity only.
- DESIGN-SYSTEM §8.2: the bar is 24 px tall today; this concept makes it the hero.
- Sizes no longer printed per segment would conflict with nothing, because the values stay in the tooltip and the table.

---

## 3. Sticky chapter navigation

The four chapters live on one route, and every chapter stays in the DOM: print needs them, and so do shared selection and "Show in table". The bar is therefore **in-page navigation**: `<nav aria-label="Report chapters">` with links and `aria-current`. It is not a WAI-ARIA tablist, which would hide panels.

It must not write the URL hash, which is reserved for `#select=`. Jumping works like today's `JumpLink`: focus plus `scrollIntoView`. Active-chapter tracking reuses the `IntersectionObserver` in `SheetIndexRail`.

### Concept 3A: "The running header" (one line, like a printed report)

One quiet sticky line under the site header, the same at every width. It shows:
- the project name;
- the current chapter in bold;
- a "2 of 4" position;
- previous and next buttons.

Activating the chapter title opens a small popover list of all four chapters, each with its status word. Nothing else.

```
Desktop 1280
┌──────────────────────────────────────────────────────────────────────────────┐
│ Spec2Cloud   Overview  Planner                        Server ready   ◐ Dark │
├──────────────────────────────────────────────────────────────────────────────┤
│ Campus Carpool FYP     ▸ Cost  ▾            2 of 4              ‹ Prev  Next ›│ ← sticky
└──────────────────────────────────────────────────────────────────────────────┘
                       ┌───────────────────────────────┐
                       │ 1 Architecture   7 components │  popover (existing Popover)
                       │ 2 Cost           partial      │
                       │ 3 Free path      4 steps      │
                       │ 4 Risks and assumptions  HIGH │
                       └───────────────────────────────┘
360 px
┌──────────────────────────────┐
│ ▸ Cost ▾        2/4   ‹   ›  │ ← 44 px tall, one line
└──────────────────────────────┘
```

**Reuses:** `Popover`, the `JumpLink` focus logic, the `IntersectionObserver` from `SheetIndexRail`, `sheetStatuses()`.

**New:** `RunningHeader`.

**What it does for the user:** the report feels like a document, not an app. It takes one line of height, and the bar is the same everywhere, so phones get no special layout.

**What could go wrong:**
- Chapters are hidden behind a click. A first-time student may not discover that "Risks" exists.
- Previous and next encourage reading in order, but the user may want to jump straight to Cost.
- A popover inside a sticky bar needs careful focus return.

**Conflicts:**
- `SheetIndexRail.test.tsx` (the rail exists only from 1440 px) and the `2xl` rule in DESIGN-SYSTEM §6.1 / §13 would be replaced.
- `results.spec.ts`, `selection.spec.ts` and `demo.spec.ts` assert six sheet headings and Tab order through them.

### Concept 3B: "The status strip" (all four chapters always visible)

A sticky strip of four equal links, each with its name and its live status word underneath:
- "Cost: partial"
- "Risks: HIGH"
- "Free path: 4 steps"
- "Architecture: 7 components"

The active chapter has the 2 px ink underline, the only accent use.

- **Desktop and tablet:** the strip sits under the site header.
- **360 px:** the four items become a compact, still sticky, top strip with short names (Arch., Cost, Free, Risks). The status word shrinks to a marker shape plus an accessible name: dashed ring for partial, triangle for HIGH. There is no bottom dock, so the strip never covers the users slider or the browser bar.

```
Desktop 1280
├──────────────────────────────────────────────────────────────────────────────┤
│ Architecture        │ Cost               │ Free path          │ Risks and     │
│ 7 components        │ partial ┄          │ 4 steps            │ assumptions   │
│                     │ ━━━━━━━━━━━━━━━━━━ │                    │ HIGH ▲        │ ← sticky
├──────────────────────────────────────────────────────────────────────────────┤
Tablet 820: same four columns, status words on a second line.
360 px
┌──────────────────────────────┐
│ Arch.   Cost   Free   Risks  │
│  7       ┄      4      ▲     │ ← 52 px, sticky, markers have text alternatives
│        ━━━━━                 │
└──────────────────────────────┘
```

**Reuses:** `sheetStatuses()`, `EvidenceMarker`, `SeverityMarker`, the `IntersectionObserver` scroll-spy, the `JumpLink` focus logic.

**New:** `ChapterStrip`.

**What it does for the user:** the report's verdict is visible before scrolling: "this is partial, risk is high". Any chapter is one tap away at every width. It works like a table of contents and a status board in one.

**What could go wrong:**
- Four status words plus names make a busy strip. On a 360 px phone, short names and markers may be too cryptic, so a usability check is needed.
- A 52 px sticky strip plus the 56 px header leaves less reading height on small phones. Mitigation: hide the site header on scroll down (compact mode).
- Statuses update on reprice and must not flicker.

**Conflicts:**
- Same test conflicts as 3A.
- DESIGN-SYSTEM §3 "at most four interactive choices at a decision point": exactly four, so it is fine.
- WCAG 2.4.11 "focus not obscured": `scroll-padding-top` must grow to cover both sticky bars (today it covers the header only).

---

## 4. Landing page, first screen (the first five seconds)

**Hard constraint:** Requirement 2.6 and its tests (`landing.spec.ts` "no presets or audit request at load", `SamplePreview.test.tsx`, `demo.spec.ts`) say the sample is requested **only after user interaction**. A first screen that already shows a real result at load would need that rule changed. Each concept states its position on it.

### Concept 4A: "The quotation on the desk" (a real result in view)

At desktop the first screen is split. The headline and actions sit on the left. On the right is a real sample estimate set like a printed quotation:
- the sample label on top;
- the project name;
- the dominant figure with its "known cost only" line;
- three ruled rows (priced, free, not priced);
- the top risk with its severity word.

It is a sheet of paper on the page, with no box. On a phone the headline comes first and the quotation sits right below the fold line.

```
Desktop 1280 × 800
┌──────────────────────────────────────────────────────────────────────────────┐
│ Spec2Cloud   Overview  Planner                                       ◐      │
├───────────────────────────────────────┬──────────────────────────────────────┤
│                                       │  Illustrative sample, not Gemini     │
│  See your cloud bill                  │  output. Python priced it.           │
│  in rupees before                     │  ─────────────────────────────────── │
│  you deploy.                          │  Campus Carpool FYP · 5,000 users    │
│                                       │                                      │
│  Describe your app. Gemini proposes   │  Rs. 3,…       known cost only       │
│  the parts, Python prices them from   │  ─────────────────────────────────── │
│  a checked price list.                │  Priced      3 lines      Rs. …      │
│                                       │  Free        1 line   within allow.  │
│  [ Start planning ]  Explore samples  │  Not priced  6 lines      unknown ┄┄ │
│                                       │  ─────────────────────────────────── │
│                                       │  Highest risk  HIGH ▲  Open sample → │
└───────────────────────────────────────┴──────────────────────────────────────┘
("Rs. …" stands for the API value; no number is drawn here.)
```

**Position on 2.6:** it **needs a rule change**, either a request at page load or a build-time snapshot of the preset response.
- A request at load is simplest but costs one `/presets` and one `/audits` call per visit, against the 60 per minute general limit.
- A snapshot shipped in the bundle conflicts with "every number shown comes from the API in the current session" (Requirement 2.3, `frontend-design.md`). **Not recommended.**
- If the server is down, the area must show the existing "The live sample needs the Spec2Cloud server…" state, with no numbers.

**Reuses:** `useSamplePreview` (with a changed trigger), `TitleBlock` label wording, `MoneyFigure`, the 2A ledger (shared with the Cost chapter), `SeverityMarker`, `PlannerLink`.

**New:** `QuotationCard` (a compact version of `CostStatement`).

**What it does for the user:** the product's output is the first thing seen, so a student understands "this tells me a rupee figure, and tells me what it doesn't know" in five seconds.

**What could go wrong:**
- A visitor may read the sample figure as *their* estimate (Requirement 2.10). The label must be as prominent as the figure.
- There is a loading flash on slow networks; the skeleton must hold the final size.
- Load requests also hit the API rate limit for every visitor.

**Conflicts:** Requirement 2.6; `landing.spec.ts` (six tests in "Requirement 2.6…"); `SamplePreview.test.tsx`; `useSamplePreview.test.tsx`; `demo.spec.ts` step 1; `LandingPage.test.tsx` no-digit checks outside the preview (these still pass if the quotation is the preview region).

### Concept 4B: "The blank quotation" (an empty form that fills when asked)

The first screen shows the headline and, beside it, an **empty quotation form**, the same layout as 4A. It has field names, ruled rows and dashes in every amount cell, like the planner's empty title block. One control sits inside the form: "Fill with a sample: Campus Carpool FYP ▾".

On that interaction the real API result types itself into the form:
- rows reveal top to bottom, at 40 ms stagger, opacity from 0.6, using existing motion tokens;
- the figure crossfades in;
- the "not priced" row draws its dashed rule.

The motion explains where each value came from.

```
Desktop 1280 × 800
┌───────────────────────────────────────┬──────────────────────────────────────┐
│                                       │  QUOTATION                           │
│  See your cloud bill                  │  ─────────────────────────────────── │
│  in rupees before                     │  Project            —                │
│  you deploy.                          │  Monthly users      —                │
│                                       │                                      │
│  Describe your app. Gemini proposes   │  Known monthly cost       Rs. —      │
│  the parts, Python prices them from   │  ─────────────────────────────────── │
│  a checked price list.                │  Priced             —          —     │
│                                       │  Free               —          —     │
│  [ Start planning ]                   │  Not priced         —          —     │
│                                       │  ─────────────────────────────────── │
│                                       │  [ Fill with a sample ▾ ]            │
└───────────────────────────────────────┴──────────────────────────────────────┘
after one click: the same form, filled from POST /api/audits {preset}, labelled
"Illustrative sample, not Gemini output", plus "Open this sample in the planner".
360 px: headline, sentence, Start planning, then the blank form (dashes), then the control.
```

**Position on 2.6:** **compatible.** The request starts on an explicit user action, as today's "Show the sample" button does. The preset names for the ▾ list also come from `/api/presets`, which is allowed only after interaction. So the closed control reads "Fill with a sample" and fetches the names on open, or the first click loads the first preset.

**Reuses:** `useSamplePreview` (trigger unchanged), `TitleBlock` empty variant (dashes), `revealChildren` / `reveal` from `lib/animate.ts`, `MoneyFigure`, the 2A ledger, `PlannerLink`.

**New:** `QuotationForm` (empty and filled states of one component).

**What it does for the user:** the first five seconds show *what kind of answer* Spec2Cloud gives (a quotation with an honest "not priced" line) without showing a number that isn't theirs. One click makes it real. The empty form is the persuasion; the fill is the proof.

**What could go wrong:**
- An empty form can read as "broken" if the control is not obvious. It must be the only filled button inside the form (Formbricks mechanism).
- The fill animation must not tween money (DESIGN-SYSTEM §4 and §9.5): values crossfade, never count.
- The dashes must not read as zero; they are em dashes with the accessible name "not filled".

**Conflicts:**
- Today's tests expect the preview region "Try an offline sample", the button "Show the sample", the preset and view tabs, and `[data-preview-start]` and `[data-preview-ready]` markers (`landing.spec.ts`, `demo.spec.ts`, `a11y.spec.ts`). Names and markers would change, so reviewed test updates are needed.
- Requirement 2.8 (three preset tabs and three view tabs) would need rewording, since the form shows Cost first and links onward.

---

## 5. Typography: self-hosted fonts against system fonts

### 5A: Self-hosted fonts (font files in the repo, no npm package)

- **Plan:** one serif for the display figure and chapter titles, and for the landing headline; system sans for UI text and system mono for line items.
- Files are woff2, latin subset, in `frontend/src/assets/fonts/`, with `@font-face` and `font-display: swap`.
- No npm package: Fontsource and similar packages would be dependencies, so the files are added directly.

| Candidate (all SIL Open Font License 1.1, free to bundle) | Role | Tabular figures |
|---|---|---|
| Source Serif 4 (Adobe) | Display figure, headings | Has tabular lining figures (check the subset keeps the `tnum` feature) |
| Newsreader (Production Type) | Editorial headings | To verify |
| IBM Plex Mono (IBM) | Figures and keys, if system mono looks uneven across OSes | Monospaced by design |

- **Size:** I did not measure it. A latin-subset variable woff2 is usually a few tens of kB. **Budget one file at ≤ 60 kB gzip-equivalent** and measure before adopting.
  - Fonts are not JavaScript, so the entry chunk (121.67 kB) doesn't change.
  - `dist.test.ts` reports JS only; a font check would be new.
- **Dependency cost:** none in npm. Licence text (OFL) goes next to the files and in a new `THIRD_PARTY_NOTICES.md` (rule from `RESOURCE-MAP.md`).
  - CSP: fonts load from `'self'`, so `default-src 'self'` covers `font-src`. There is no remote request, so **the offline demo keeps working**: same-origin files, not Google Fonts.
- **What it does:** a distinctive, consistent "printed quotation" voice on every OS. Windows, Android and macOS render the same figure.
- **What could go wrong:**
  - Font swap shifts layout (CLS) at the hero. Mitigation: `size-adjust` and fallback metrics on the `@font-face`.
  - Serif display next to system sans can look mismatched if the sizes are close. Use it only at 40 px and up.
  - DESIGN-DIRECTIONS §8 explicitly rejected "C's serif UI type"; this reopens that decision.
- **Conflicts:**
  - `tokens.test.ts` lines 198–211: "no … web-font download" asserts `not.toMatch(/@font-face/)`, and "uses system font stacks only" asserts the exact `--font-sans` and `--font-mono` lines. The first fails; the second still passes if only a new `--font-display` token is added.
  - `frontend-design.md`: "system sans and monospace stacks only".
  - DESIGN-SYSTEM §10.2.

### 5B: System fonts only (today's rule, pushed harder)

- **Plan:** keep the system sans and mono stacks.
  - Get the editorial feel from **scale contrast**: one figure at 72–88 px against 14–16 px everything else, the Umami mechanism.
  - Use `font-variant-numeric: tabular-nums lining-nums`, rules and whitespace, and sentence-case labels set in mono at 12 px for the "printed form" field names.
  - Optionally a *system serif* stack for the figure only: `ui-serif, Georgia, Cambria, "Noto Serif", serif`.
- **Size and dependency cost:** zero.
- **What it does:** no layout shift, no licence work, nothing to download. It is the fastest path, and every existing test stays green.
- **What could go wrong:**
  - The quotation looks different per OS: Segoe UI on Windows, SF on Apple, Roboto on Android, and the system serif varies even more (Georgia is not on most Android devices).
  - "Editorial" leans entirely on layout, so it is easy to land back on a generic look.
- **Conflicts:**
  - None with the plain sans and mono variant.
  - The system-serif option conflicts with the wording of `frontend-design.md` ("system sans and monospace stacks only"), but not with `tokens.test.ts`, which only pins the two existing lines.

---

## 6. Constraints that apply to every concept

| Constraint | Where | Effect on the redesign |
|---|---|---|
| Six sheet headings S-01 to S-06 | 11 test files, e.g. `ResultsWorkspace.test.tsx`, `results.spec.ts`, `selection.spec.ts`, `demo.spec.ts`, `a11y.spec.ts`, `live.spec.ts` | Four chapters need reviewed test updates, not weaker ones. The sheets can live on inside chapters (S-01 + S-02 in Cost; S-05 + S-06 in Risks and assumptions) to limit the change |
| Results order "summary, cost table, architecture…" | `frontend-design.md` | The proposed chapter order (Architecture first) conflicts. Either Cost comes first, or the steering line changes |
| Sample only after interaction | Requirement 2.6, `landing.spec.ts` | Concept 4A needs a rule change; 4B does not |
| No browser money arithmetic, no shares or percentages, no per-service subtotals | Requirement 1.7, DESIGN-SYSTEM §4, `lib/comparison.ts` | The ledger rows (2A) show counts and words, never sums |
| Hash reserved for `#select=` | `lib/selection.ts`, `selection.spec.ts` | Chapter links move focus and scroll; they never write `#cost` |
| Motion: named properties, at most 8 px translate, no looping, money never tweens | `motion.audit.test.ts`, DESIGN-SYSTEM §9 | The fill in 4B and the ruler in 2B use opacity and transform only |
| Tokens, 2 px / 4 px radius, no gradient, glass or glow | `tokens.test.ts`, `frontend-design.md` | "Ruled rows instead of boxes" fits: `rule` and `control` already exist |
| No Mermaid on `/` | Requirement 2.9, `landing.spec.ts` | Landing concepts use the ledger, not a diagram |
| Print | none today (no `@media print` in `src/`) | New. Must force the light palette, expand every disclosure, hide the chapter bar and controls, and keep every evidence word and the sample label |

## 7. React components: what would make it impressive, and what it costs

The Kesai catalogue was searched for the parts this direction needs. All matches cost something the rules forbid.

| Need | Best catalogue match | Licence | Size (Kesai, gzip) | Dependency cost | Verdict |
|---|---|---|---|---|---|
| Animated chapter tabs | Watermelon UI "Continuous Tabs" | MIT | 2 kB component; preview total 130 kB | `motion` package, shadcn registry | **Don't adopt.** A new dependency plus a shadcn registry, which `RESOURCE-MAP.md` forbids initialising. Our `Tabs` and a CSS `transform` underline do the same |
| Animated tabs | Kokonut UI "Swipe Tabs" | MIT | 5 kB; 154 kB total | `motion` | Same |
| Tabs with primitives | HextaUI / Cult UI | MIT | 7–8 kB | `@base-ui/react` | Same. Also a tablist is the wrong semantics for in-page chapters (section 3) |
| Counting money figure | Magic UI "Number Ticker", Motion Primitives "Animated Number" | MIT | 1–2 kB | `motion` | **Rejected on product grounds.** It shows values the API never sent (DESIGN-SYSTEM §4, F13 "Not recommended") |
| Scroll-spy table of contents | none found; the search returned data tables | — | — | — | Build it: `SheetIndexRail` already has the `IntersectionObserver` |

What makes it impressive without a dependency:
1. **The dimensioned ruler (2B) or the statement (2A)**: custom SVG and CSS on top of `CompositionBar`.
2. **The blank-to-filled quotation (4B)**: `revealChildren` from `lib/animate.ts` (Web Animations API, already used).
3. **The interactive architecture**: the existing `DiagramExplorer` (focusable nodes, neighbour highlight, edge marker). It is already the most interactive part of the product. In the Architecture chapter it should get the full width and a legend in place of the current 2:1 split.
4. **Chapter progress**: a 2 px reading-progress rule under the chapter bar, driven by CSS scroll-driven animations (`animation-timeline: scroll()`) as a progressive enhancement. Browser support needs checking before relying on it; where it isn't available, the rule simply doesn't appear.
5. **Print stylesheet**: no library, `@media print`.

If one dependency is ever worth asking for, it is **Motion** (MIT), for layout animation of reordered rows (DESIGN-SYSTEM F16). I didn't measure its own gzip size here; Kesai's totals include React and the preview harness. Measure before proposing it.

## 8. Recommended combination

| Area | Choice | Why |
|---|---|---|
| Cost hero | **2A, the statement**, with **2B's fixed-width dashed cells** used in the composition strip below the ledger | The figure stays dominant, as the direction asks. "Unknown" sits in the amount column, where it can't read as zero. The ruler idea survives where it belongs: in the line strip, not as the headline |
| Chapter navigation | **3B, the status strip** | Four chapters, always visible at every width, each with its verdict word, so the partial state is visible before scrolling. 3A hides the chapters behind a click |
| Landing first screen | **4B, the blank quotation** | It shows the shape of the answer in the first five seconds, stays within Requirement 2.6, and its fill animation explains the data's origin |
| Typography | **5A, self-hosted, one serif file** (Source Serif 4, display and chapter titles only, with system sans and mono everywhere else) | A consistent "printed" voice on every OS for one font file and no JavaScript cost. It needs a steering change and one `tokens.test.ts` assertion updated with your approval. If not approved, 5B with scale contrast is the fallback |

Chapter order inside the report: **Cost, Architecture, Free path, Risks and assumptions.** Cost comes first, which keeps the `frontend-design.md` results order and the "one dominant PKR figure" promise.

## 9. Questions before implementation

1. **Fonts:** may the system-font rule change to "system sans and mono, plus one self-hosted OFL display serif"? This means editing `frontend-design.md`, DESIGN-SYSTEM §10.2 and the `@font-face` assertion in `tokens.test.ts`. Or should the redesign stay system-only (5B)?
2. **Chapter order and tests:** is Cost first acceptable? And do you approve reviewed updates to the tests that pin the six sheet headings, given the sheets would be regrouped into four chapters? The plan is to keep S-01 to S-06 as sub-sections, so selection, reprice and axe assertions keep their meaning.
3. **Landing data timing:** keep Requirement 2.6 (the sample loads only after interaction, concept 4B)? Or allow a request at page load so a real result is visible immediately (concept 4A), accepting one `/presets` and one `/audits` call per visit against the API rate limit?
