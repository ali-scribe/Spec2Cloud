# Design Document: redesign-shell-and-cost

## Overview

Stages 2 and 3 of "The Estimate": the Brand mark in the header, the four-chapter report, the sticky chapter strip, the Cost statement, the smooth line-items reorder, and chapter titles in Estimate Serif. All decisions D1–D9 and answers Q1–Q7 are in `requirements.md`.

### Key decisions

| # | Decision | Reason |
|---|---|---|
| K1 | The header keeps its `<Link to="/">` and swaps its inner text for `<Brand />` | The accessible name stays "Spec2Cloud", the link keeps `/`, no heading appears, and `Brand.tsx` is untouched |
| K2 | One new module `components/results/chapters.ts` holds the chapter table, `chapterOf(sheetId)`, `chapterDomId`, `chapterTitles` and `chapterStatuses(view)` | Pure data and pure functions, unit-testable without React, reused by the workspace and the strip |
| K3 | A `Chapter` wrapper component renders each Chapter_Section; `Sheet` gains a `flat` prop instead of new classes at call sites | The Cost chapter's two sheets drop the panel chrome (`rounded-panel border bg-surface p-4`) for rules and whitespace; the other four sheets keep it; `Sheet` still renders standalone (Requirement 2.8) |
| K4 | Chapter titles are `<h2>` with `data-chapter-heading`; sheet headings become `<h3>`; inner sheet headings each step one level deeper | Q1; the outline has no skipped level |
| K5 | The strip sets `--s2c-strip-h` on the document root through a ResizeObserver and clears it on unmount; `index.css` consumes it from one place per target | Requirement 5.7–5.9; the sheets, rows and document padding cannot drift from the strip's real height |
| K6 | The strip marker is an always-rendered `<span data-marker>` that switches `opacity-0`/`opacity-100` with a class-based `transition-[opacity]` on the `base` duration | Requirement 5.4, F7: no opacity literal in a script keyframe or style rule, so the motion audit needs no change |
| K7 | `SheetSummary` becomes the statement: figure + evidence state, ledger rows, key figures as ruled rows; `BulletGraph` and `CompositionBar` keep their markup and props | Requirement 6–8 reuse; tests keep their hooks (`data-summary-label`, `data-partial-notice`, `data-figure="pkr"`, `data-key-figure`, segments) |
| K8 | A second token `--font-display-title` and the Titles fallback face (D5); the figure's size moves from component classes to one CSS block on `[data-figure="pkr"]` with the 640 px step-down | D8 and Requirement 15: both font uses are selectable and countable, and the narrow-width behaviour is one testable rule |
| K9 | `useFlipList` in `lib/animate.ts` animates the **cells** of a moving `<tr>` pair (not the `<tr>` itself) with one shared `translateY` keyframe per element | Q4: transforms on table rows are unreliable across engines, while every cell of one row translating together reads as the row moving |
| K10 | Test changes ride with each task, each shown as a diff before it is applied; the docs diffs come last | Requirement 12.1 and 11 |

## Architecture

```mermaid
flowchart TD
  AppShell --> Header --> Brand
  PlannerPage --> ResultsWorkspace
  ResultsWorkspace --> TitleBlock
  ResultsWorkspace --> ChapterStrip
  ResultsWorkspace --> ChapterCost[Chapter section: Cost]
  ResultsWorkspace --> ChapterArch[Chapter section: Architecture]
  ResultsWorkspace --> ChapterFree[Chapter section: Free path]
  ResultsWorkspace --> ChapterRisk[Chapter section: Risks and assumptions]
  ChapterCost --> SheetSummary[SheetSummary: statement]
  ChapterCost --> SheetLineItems[SheetLineItems: table + useFlipList]
  ChapterArch --> SheetArchitecture
  ChapterFree --> SheetFreePath
  ChapterRisk --> SheetRisks
  ChapterRisk --> SheetHiddenCosts
  chapters.ts --> ChapterStrip
  chapters.ts --> ResultsWorkspace
  statement.ts --> SheetSummary
  lib/animate.ts --> SheetLineItems
  lib/animate.ts --> BulletGraph
  lib/animate.ts --> CompositionBar
```

No hook, API module, `lib/format.ts` or `lib/comparison.ts` changes. `lib/motion.ts` changes only if the audit proves a need (none is expected).

## Components and Interfaces

### 1. `components/layout/Header.tsx`

```diff
-<Link to="/" className={cx("rounded-control text-base font-semibold text-text no-underline", MIN_TARGET, FOCUS_RING)}>
-  Spec2Cloud
-</Link>
+<Link to="/" className={cx("rounded-control no-underline", MIN_TARGET, FOCUS_RING)}>
+  <Brand />
+</Link>
```

`Brand` renders the mark plus the "Spec2Cloud" wordmark in the system sans stack, so the link's accessible name stays "Spec2Cloud" and no heading is added. `Brand.tsx` itself is unchanged.

### 2. `components/results/chapters.ts` (new)

```ts
export const CHAPTERS = [
  { id: "cost", name: "Cost" },
  { id: "architecture", name: "Architecture" },
  { id: "free-path", name: "Free path" },
  { id: "risks", name: "Risks and assumptions" },
] as const;
export type ChapterId = (typeof CHAPTERS)[number]["id"];

/** DOM id of a chapter section, for example "chapter-cost". */
export function chapterDomId(id: ChapterId): string;

/** The chapter a sheet belongs to, mapped from SHEETS; unknown ids are a type error. */
export function chapterOf(sheetId: SheetId): ChapterId;

/** Status words for the strip, from the AuditView only (Requirement 4.5). */
export function chapterStatuses(view: AuditView): Record<ChapterId, string>;

/** Statuses shown before any result exists (Requirement 4.6). */
export const NO_RESULT_STATUS: Record<ChapterId, "No result yet">;
```

`chapterStatuses` reuses the fields the sheet statuses already read: `view.costs.coverage`, `view.costs.isComplete` (from `costs.summary.has_unknown`), `view.components.length`, `view.freeTierPath.length`, `view.highestSeverity.word`, plus `view.diagram.valid` and `view.attribution.notices` with `isDiagramReplacedNotice()`. The Architecture word follows the same rule as `sheetStatuses` today; the cost word is built exactly as Requirement 4.1 states. The plural helper moves from `sheets.ts` to `chapters.ts` and `sheets.ts` imports it, so the rail keeps its words.

### 3. `components/results/Chapter.tsx` (new) and `Sheet.tsx`

`Chapter` renders `<section id={chapterDomId(id)} aria-labelledby={headingId} data-chapter={id} tabIndex={-1}>` with `<h2 id={headingId} data-chapter-heading>{name}</h2>` and children below. It takes `id: ChapterId`.

`Sheet` changes:
- heading `<h2>` → `<h3>`; the heading keeps its text `"{id} {name}"` and `id={domId}-heading`; the region keeps `aria-labelledby`, so its accessible name stays "S-0n Name";
- `flat?: boolean` prop: when true the section drops `rounded-panel border border-rule bg-surface p-4 sm:p-6` for `border-t border-rule pt-4 sm:pt-6` (rules and whitespace);
- the fixed `scroll-mt-4` class is removed everywhere it appears (`Sheet`, S-02 rows, `SamplePreview` keeps its own) and is replaced by one CSS rule (§7).

Inner headings step down one level, with no other change: `SheetFreePath` and `SheetRisks` `<h3>` → `<h4>`, `ComponentList` `<h3>` → `<h4>`, `CompositionBar` group `<h3>` → `<h4>`, `ComponentDetailPanel` `<h3>`/`<h4>` → `<h4>`/`<h5>`, `DiagramExplorer` detail `<h3>`/`<h4>` → `<h4>`/`<h5>`.

### 4. `components/results/ChapterStrip.tsx` (new)

```ts
export function ChapterStrip({ statuses }: { statuses: Record<ChapterId, string> | null });
export function useCurrentChapter(enabled: boolean): ChapterId;
```

- With statuses: a `<nav aria-label="Report chapters">` and one link per chapter, built from `CHAPTERS`; each link's accessible name is `"{name}: {status}"`. Without statuses (no result): the same four names as `<span>` text with the status "No result yet", not links (Requirement 4.6).
- Each link renders the chapter name, the status word under it, and `<span data-marker aria-hidden="true" className="absolute inset-x-0 -bottom-px h-0.5 bg-ink opacity-0 transition-[opacity] duration-(--s2c-dur-base)" />`, toggled to `opacity-100` on the current chapter (K6).
- Activation follows `JumpLink`'s script: `preventDefault`, focus the chapter section (`tabIndex={-1}`) with `preventScroll`, then `scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "instant" : "smooth" })`. `href="#{chapterDomId(id)}"` is never followed, so the hash never changes.
- `useCurrentChapter` observes the four chapter sections with `IntersectionObserver` (rootMargin `-60%` bottom), falls back to `"cost"`, and is also used to keep `aria-current="true"` on exactly one link. It is exported for the tests, mirroring `SheetIndexRail`.
- Stickiness: `sticky top-0 z-10 bg-surface border-b border-rule`; it sits inside the results column, above the first chapter and below the title block. It sets `--s2c-strip-h` on `document.documentElement` from a ResizeObserver on its own element and clears it on unmount; when no result exists the strip still renders (Requirement 3.1) with plain text, so the property is never stale.

### 5. `components/results/statement.ts` (new) and `SheetSummary.tsx`

`statement.ts` holds the pure ledger build:

```ts
export interface LedgerRow {
  key: "priced" | "free" | "not_priced";
  label: string;            // "Priced", "Free", "Not priced"
  services: string[];        // distinct service names, API order
  lineCount: number;         // number of lines in the group
  amount: string;            // "Rs. N" restated, "within allowance", or "unknown"
  unknown: boolean;          // true only for the dashed-rule row
}
export function buildLedger(costs: CostView): LedgerRow[];
```

Grouping uses `costs.lines` by tone (`paid` / `within_free_allowance` / unknown pair), services are the distinct `service` values in API order, and the Not-priced row's `services`/`lineCount` come from `costs.coverage.unknownServices` and `costs.unknownLineCount` (Requirement 7.7). The Priced row's amount is `costs.pkr`, the same API string as the figure, restated (Q3); Free shows "within allowance"; Not priced shows "unknown" with `unknown: true`.

`SheetSummary` renders, inside `Sheet id="S-01" flat`:

1. the label (`data-summary-label`) and the Evidence_State: `SeverityMarker`-style shape is not reused here; the Evidence_State is `<p data-evidence-state>` holding `EvidenceMarker`'s shape vocabulary is unnecessary — it renders a Badge (`warn` when partial, `free` when complete) with the word "Partial"/"Complete" plus `<span>{priced} of {total} services priced</span>` (Requirement 6.3–6.4). Badge tones carry words, satisfying 4.9;
2. the figure row: `<p data-figure-wrap className="font-variant-numeric…">` containing `<MoneyFigure value={costs.pkr} name="pkr" />` — the element keeps `data-figure="pkr"`, and its size now comes from CSS (§7);
3. the USD caption, captions, partial notice and fallback-rate block, unchanged in text and attributes;
4. the Ledger: `<dl data-ledger>` with one `<div data-ledger-row={row.key}>` per row, each row `<dt>` label + services + line count, `<dd data-amount={row.unknown ? "unknown" : "restated"}>` amount; the unknown row's `dd` gets `border-t-2 border-dashed border-rule` (a dashed rule under the word), never a zero-looking value; rows stack label-over-amount below 640 px;
5. `BulletGraph` and `CompositionBar`, unchanged;
6. the key figures `<dl>`, kept but restyled from the boxed grid to ruled rows (`divide-y divide-rule border-t border-b border-rule`, no surface boxes), content, `(i)` popovers and `data-key-figure` attributes unchanged.

`SheetLineItems` renders inside `Sheet id="S-02" flat`; its content, table, filters and notes are unchanged except for the flip wiring (§6) and the `data-flip-id` attributes on its rows.

### 6. `lib/animate.ts`: `useFlipList`

```ts
export interface FlipListOptions {
  /** Element that contains the row elements (the tbody). */
  root: RefObject<HTMLElement | null>;
  /** The ordered row keys, newest last; any change runs one FLIP pass. */
  ids: readonly string[];
}
export function useFlipList({ root, ids }: FlipListOptions): void;
```

One `useLayoutEffect` on `ids`:
1. keep `positions = useRef<Map<string, { top: number }>>`; on each run, measure every `[data-flip-id]` group's **row** offset (`getBoundingClientRect().top`) keyed by its `data-flip-id`;
2. compute the moving set: ids present in both maps whose `top` changed by 0.5 px or more; if the set is empty, or `ids.length > MAX_FLIP_ITEMS` (15), or reduced motion, skip (play() already refuses the last case);
3. for each moving id, animate every element of its group with `play(el, [{ transform: translateY(dy) }, { transform: "none" }], { duration: durationMs("slow"), easing: EASING.standard })`, then update the stored map; `cancelAll` on cleanup and before a newer pass.

In `SheetLineItems`, the row `<tr>` and its details `<tr>` both get `data-flip-id={line.pricing_key}`; the hook's `ids` prop is `rows.map((l) => l.pricing_key)`. React's keyed reconciliation keeps each pair's nodes (the returned arrays become `rows.map((line) => <RowPair key={line.pricing_key} …/>)`, a local component rendering the two `<tr>`), so expansion state (a Set of keys) and highlighting (a Set of keys) survive any order change (D7). `aria-sort`, filter state and DOM order change at once, as they do today; the animation is paint-only.

### 7. `styles/index.css`

```css
/* Chapter titles: Estimate Serif with its own titles fallback (redesign-foundations design 11). */
@font-face {
  font-family: "Estimate Serif Fallback Titles";
  src: local("Georgia");
  size-adjust: 93.32%;
  ascent-override: 111.02%;
  descent-override: 35.90%;
  line-gap-override: 0%;
}

@theme {
  --font-display-title: "Estimate Serif", "Estimate Serif Fallback Titles", ui-serif, Georgia, Cambria, "Times New Roman", serif;
}

@layer base {
  [data-chapter-heading] {
    font-family: var(--font-display-title);
    font-weight: 400;
    font-size: var(--text-2xl);
    line-height: var(--text-2xl--line-height);
  }

  /* The one dominant figure: display size from 640 px, figure size below (Requirement 15). */
  [data-figure="pkr"] {
    font-family: var(--font-display);
    font-size: var(--text-figure);
    line-height: var(--text-figure--line-height);
    letter-spacing: var(--text-figure--letter-spacing);
    font-variant-numeric: lining-nums tabular-nums;
    overflow-wrap: anywhere;
  }
  @media (min-width: 40rem) {
    [data-figure="pkr"] {
      font-size: clamp(2.5rem, 5vw, 3.5rem);
      line-height: 1.1;
    }
  }

  /* Strip height (set by ChapterStrip) keeps every jump target clear of the sticky bar. */
  section[data-chapter],
  section[data-sheet],
  tr[id^="line-"] {
    scroll-margin-top: calc(var(--s2c-strip-h, 0px) + 1rem);
  }
  html {
    scroll-padding-top: calc(var(--s2c-strip-h, 0px) + 1rem);
  }
}
```

The existing `--font-display` token, the two existing faces and the preload stay as approved; the `[data-figure="pkr"]` rule moves and absorbs the figure size, and the `text-figure`/`text-display` classes come off the figure paragraph in `SheetSummary`.

### 8. `tokens.test.ts` (Proposal_Diff)

- faces: exactly three `@font-face` rules; the third is asserted by family, `local("Georgia")` and the four titles overrides;
- the display-stack case gains `--font-display-title` with its exact stack;
- the figure rule case gains the font-size pair and the media query (`@media (min-width: 40rem)` with `clamp(2.5rem, 5vw, 3.5rem)`);
- the one-use case becomes two cases: `var(--font-display)` exactly once, inside `[data-figure="pkr"]`; `var(--font-display-title)` exactly once, inside `[data-chapter-heading]`;
- the chapter-heading rule case: family, `font-weight: 400`, `text-2xl` size and line height;
- the scroll rules case: `scroll-margin-top: calc(var(--s2c-strip-h, 0px) + 1rem)` appears for `section[data-chapter]`, `section[data-sheet]` and `tr[id^="line-"]`, and `scroll-padding-top` for `html`;
- the font checker cases P1–P5, N1–N11 keep their exact strings (the fallback regex already admits "Estimate Serif Fallback Titles"), and P2-style coverage gains the titles face as an allowed fallback block.

### 9. Motion audit: no change (confirmed)

Per D4 and §20.4: the strip marker is class-based (`transition-[opacity]`, `opacity-0`/`opacity-100` utilities; `opacity` is in the audit's allowed transition properties and no script literal sits below 0.6), and `useFlipList` writes `` translateY(${dy}px) `` inside a template literal, which `clean()` replaces before the literal-translate rule scans, so only values above 8 px **typed as literals** are flagged and run-time distances are not. `slow` is a functional token already used elsewhere. Therefore `motion.audit.test.ts` stays untouched; if any run disagrees, the change is a Proposal_Diff (Requirement 9.14).

### 10. Steering and document diffs (Proposal_Diffs, applied after approval)

**`frontend-design.md`**, in the fonts block only:

```diff
   - **Estimate Serif**, a renamed subset of Source Serif 4 (…), only for the PKR figure and chapter titles;
+  - chapter titles use the same face through `--font-display-title`, whose fallback face "Estimate Serif Fallback Titles" is tuned to the chapter-title string (`size-adjust` 93.32%, `ascent-override` 111.02%, `descent-override` 35.90%, `line-gap-override` 0%; redesign-foundations design §11);
```

and in the Layout/Chapter bar block, one status line recording that the strip and chapters are built.

**`docs/design/DESIGN-SYSTEM.md`**:
- §9.3: the two rows marked "Functional (planned, §20.4)" for `useFlipList` and the chapter-strip marker become built, with the built behaviour text (cells-of-row FLIP; class-based opacity marker);
- §10 type table: a `font-display-title` row mirroring the `font-display` row, status added;
- §20 heading and §20.3: status moves from "not yet built" to "chapters and strip built in redesign-shell-and-cost (Stages 2–3); Cost statement and reorder built"; the reading-progress rule stays planned and out of scope.

**`tech-stack.md`**: no change (no dependency or asset changes).

### 11. Tests

New files: `chapters.test.ts`, `statement.test.ts`, `ChapterStrip.test.tsx`, `Chapter.test.tsx`, `useFlipList.test.ts` (in `lib/`), plus a `Header.test.tsx` case for the Brand link. Extended files, each shown as a diff: `ResultsWorkspace.test.tsx` (chapter order, headings, region names re-pointed to level 3, chapters as level 2, strip presence), `ReportSheets.test.tsx` (h3→h4 re-pointing inside sheets, chapter ancestry), `SheetLineItems.test.tsx` (flip ids, key-stable expansion and selection across a sort), `SheetIndexRail.test.tsx` (unchanged words through the moved plural helper), `PlannerPage.test.tsx` (pre-result strip text, statuses after a result, no hash write on jump), `App.test.tsx` and `Header.test.tsx` (brand link name), `tokens.test.ts` (§8). E2e: `results.spec.ts` (chapter headings order, ledger unknown word, 360 px figure with the longest amount), `demo.spec.ts` and `a11y.spec.ts` (re-pointed heading roles and strip landmark), `motion.spec.ts` (strip marker settles; reorder ends with no running animations), `keyboard/selection` specs re-pointed where a region name or level changed. Every diff lists its changed test names; nothing is deleted or weakened.

## Data Models

- `chapters.ts`: `CHAPTERS`, `ChapterId`, pure functions above; input `AuditView` only.
- `statement.ts`: `LedgerRow`, `buildLedger(costs: CostView)`.
- No API type changes; no hook changes.

## Correctness Properties

Formal property-based testing does not fit this UI work; each property below is pinned as example-based tests over the captured fixtures (all four audits), which enumerate every group.

### Property 1: Chapter partition
**Validates: Requirements 2.1, 2.2, 2.7**
For every captured audit, the six sheets partition exactly into the four chapters in the order Cost(S-01, S-02), Architecture(S-03), Free path(S-04), Risks(S-05, S-06), and each sheet keeps its id, `data-sheet` value and region name.

### Property 2: Ledger partition
**Validates: Requirements 7.1, 7.2, 7.3, 8.13**
For every captured audit, the multiset of pricing keys in the ledger rows equals the multiset of keys in `costs.lines`, and each key appears in exactly one row.

### Property 3: Ledger amounts
**Validates: Requirements 7.4, 7.5, 7.6, 7.7, 6.5**
For every captured audit, each ledger amount is either the restated `costs.pkr` string, "within allowance", or "unknown", and the Not-priced row exists exactly when `has_unknown` is true.

### Property 4: Status words from API fields only
**Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5, 4.8**
For every captured audit, the four chapter statuses are built only from `AuditView` fields, and the Cost status equals "{priced} of {total} services priced" plus "partial" exactly when `isComplete` is false.

### Property 5: Row state follows keys, not positions
**Validates: Requirements 9.9, 9.10, 9.15**
A sort or filter change never moves an open details row or a selected row to another line's key, and DOM node identity of a row pair is preserved across the change.

### Property 6: One display use per token
**Validates: Requirements 10.5, 10.8**
`var(--font-display)` and `var(--font-display-title)` each appear exactly once in `index.css`, each inside its named selector.

## Error Handling

- No result: the strip renders plain text with "No result yet"; no chapter section, no statuses, no digits (Requirement 4.6); the strip height property still tracks the strip.
- IntersectionObserver missing: the Cost chapter stays current (Requirement 5.3).
- More than 15 rows to animate: nothing animates (Requirement 9.5); reduced motion: nothing animates (9.6).
- A font never loads: both fallback faces are `local()`-only and metric-tuned; the figure and titles keep their boxes.

## Testing Strategy

Each task runs only the test files it changes or adds, alone (`npx vitest run <file>`), plus the affected e2e specs only at the checkpoint. The Checkpoint (final task) states expected totals first — Vitest 2,421 passed in 81 files and Playwright 156 in 11 files, before this stage's additions — then runs, each alone: `npm run typecheck`, `npm run lint`, `npm run build`, full Vitest with `S2C_CHECK_DIST=1`, and `npm run test:e2e`. It then writes `.kiro/specs/redesign-shell-and-cost/baseline-vitest.md` with the per-file table (Stage 0 file plus Stage 1 deltas plus this stage's deltas) and lists every changed test file with its before/after counts.
