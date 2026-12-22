# Requirements Document

## Introduction

Stages 2 and 3 of "The Estimate" redesign (`docs/design/DESIGN-SYSTEM.md` §20). They build on Stage 0 (redesign-foundations) and Stage 1 (redesign-type-and-brand, which added the Estimate Serif font, the Brand component and the favicon). This spec changes six things on the `/plan` report and the app header, and nothing else:

- **A.** The app header places the Brand logomark with its wordmark.
- **B.** The report is grouped into four chapters, in the order Cost, Architecture, Free path, Risks and assumptions. S-01 to S-06 stay as sub-sections with their ids and headings.
- **C.** A sticky chapter status strip.
- **D.** The Cost chapter is redesigned as "the statement" (BRAINSTORM-01, concept 2A).
- **E.** The line-items table reorders smoothly.
- **F.** Chapter titles use the Estimate Serif display font.

Out of scope: the landing page, the planner form, the 404 page, print styles, the reading-progress rule, the internal design of the Architecture, Free path and Risks chapters, and everything in `backend/`, `spec2cloud/` and the API. No npm package is added. The agent does not commit.

Every number the report shows comes from the API. The browser does no money arithmetic beyond the one existing subtraction in `lib/comparison.ts`.

### What the code showed (read 2026-12-15)

These facts shaped the requirements below.

- **F1. `flipFrom` moves horizontally only.** `lib/animate.ts` `flipFrom()` animates `translateX` and `scaleX`. Rows need vertical movement, so Requirement 9 asks for a sibling helper built on the same `play()` primitive (open question Q4).
- **F2. S-02 rows are not keyed as units.** `SheetLineItems` returns an array of two `<tr>` elements per line. When the order changes, React matches the outer arrays by position, so rows would be recreated, not moved. A reorder animation needs each row pair to keep its DOM nodes (Requirement 9.9).
- **F3. Nothing sticky sits above the results today.** The header is not sticky. `Sheet` and the S-02 rows use `scroll-mt-4` (1 rem). In-page jumps (`JumpLink`, "Show in table", the rail) call `scrollIntoView({ block: "start" })`, which honours `scroll-margin-top`.
- **F4. A sheet index rail already exists.** `SheetIndexRail` (from 1440 px, `aria-label="Result sheets"`) sits in a third grid column and is `sticky top-4` (open question Q2).
- **F5. Heading levels.** `Sheet` renders `<h2>`. Inside the sheets, risk titles, free-path steps, the component list, the composition-bar groups and the explorer detail use `<h3>` and `<h4>`. Chapter headings make the chapters level 2, which pushes the rest down one level (open question Q1).
- **F6. The font test counts uses of one token.** `tokens.test.ts` expects `var(--font-display)` once and exactly two `@font-face` rules. A second token and a second fallback face change both counts, deliberately (open question Q5).
- **F7. The motion audit scans object literals.** A `{ opacity: … }` block below 0.6 counts as a keyframe, wherever it appears. The strip marker must therefore be a class-based opacity transition, with no opacity literal in a script or style rule.
- **F8. `SheetLineItems.test.tsx` renders the sheet alone.** `Sheet` must keep working without a chapter around it.

### Decisions (Maintainer, 2026-12-15)

- **D1.** The report stays on `/plan`, one route, no nested routes. Every chapter stays rendered.
- **D2.** The strip is a `<nav>` with links, not a tablist. It never writes the URL hash. The current chapter has `aria-current` and a 2 px `ink` rule that appears with an opacity crossfade over the `base` duration (no sliding, no motion-audit exception). Status words come only from the API fields in `frontend-design.md` (Chapter bar). Before any result, the four names are plain text with "No result yet". Jumping moves focus to the chapter heading (`tabindex="-1"`), scrolls instantly under reduced motion, and uses `scroll-margin-top` from one CSS custom property. The current chapter comes from an IntersectionObserver and is UI state.
- **D3.** The Cost hero has one dominant PKR figure (the existing `data-figure="pkr"` element) with its evidence state beside it, over ruled rows (Priced, Free, Not priced). "unknown" is a word in the amount column on a dashed rule and never looks like zero. A partial result says what the figure covers and what it leaves out in the same view. Ruled rows and whitespace replace bordered boxes in this chapter. All wording rules and the baseline comparison stay.
- **D4.** Line-items reordering uses a small hook, `useFlipList`, in `lib/animate.ts`: `transform` only, the `slow` duration token, at most 15 rows, the DOM order changing at once, instant under reduced motion. No animation library. The design confirms that the run-time `translateY(${dy}px)` needs no motion-audit exception, and any change to `motion.audit.test.ts` is a Proposal_Diff.
- **D5.** Chapter titles get a second fallback face, "Estimate Serif Fallback Titles" (`local()` only, Georgia), with `size-adjust` 93.32%, `ascent-override` 111.02%, `descent-override` 35.90% and `line-gap-override` 0% (redesign-foundations design §11, titles basis). The `tokens.test.ts` case on font-token use is updated deliberately, with a new expected count.
- **D6.** Tests that pin the six sheet headings (about 11 files) may be re-pointed to the new structure. Every changed test file is listed in a diff for review. No assertion is deleted or weakened.

- **D7.** S-02 row state follows each line's own key, never its position: the expanded details row and the selected/highlighted state stay with their `pricing_key` through a sort or filter. A test proves a sort neither opens nor selects a different line.
- **D8.** The PKR figure adapts at narrow widths: below 640 px it steps down from the `display` step to the `figure` step through one stylesheet rule, so a long amount wraps instead of overflowing or clipping. A unit test pins the rule and an e2e case checks the longest captured amount at 360 px.
- **D9.** At the Checkpoint, the per-file Vitest counts are recorded in a table inside this spec's folder (`baseline-vitest.md`), built from the Stage 0 per-file file plus the Stage 1 deltas, for later stages. The expected totals before this stage's changes are Vitest 2,421 passed in 81 files and Playwright 156 passed in 11 files.

### Open questions (answered 2026-12-15)

Each recommendation is already applied in the requirements below.

- **Q1. Heading levels.** Recommendation: chapter titles are `<h2>`, sheet headings `<h3>`, and the headings inside sheets one level deeper (`<h4>`, and `<h5>` where one already sits under an `<h4>`). This keeps the outline correct, and costs a heading-tag change in `SheetFreePath`, `SheetRisks`, `ComponentList`, `ComponentDetailPanel`, `DiagramExplorer` and `CompositionBar`, with their tests. Alternative: leave the headings inside sheets at `<h3>`, so a risk title becomes a sibling of its sheet heading in the outline; fewer files change, but the outline is flatter than today's.
- **Q2. The sheet index rail.** Recommendation: keep it unchanged. The strip sits in the results column, so it never overlaps the rail's column. Alternative: remove the rail, because the strip replaces it; that deletes a component and its tests, which needs your approval.
- **Q3. The "Priced" row amount.** Recommendation: the row's amount column restates the same API string as the headline figure (not a sum, and without `data-figure`), because the headline is the total of the priced lines. Alternative: show only the services and the line count, with no amount.
- **Q4. The reorder helper.** Recommendation: add a sibling helper beside `flipFrom` (for example `flipMove`) built on the same `play()` primitive, because `flipFrom` cannot move vertically and its two callers (the bullet graph and the composition bar) stay untouched. Alternative: add an axis parameter to `flipFrom`.
- **Q5. One token or two for the display font.** The existing test counts `var(--font-display)`, and chapter titles need a different fallback face, so they need a different stack. Recommendation: add a second token, `--font-display-title`, used once by the chapter-title rule, and rewrite the test to require each of the two tokens to be used exactly once, by its named selector. Using one token twice would leave the Titles fallback face unused.
- **Q6. Scroll padding.** Recommendation: besides the chapter sections, the sheets and the S-02 rows, the document itself gets `scroll-padding-top` from the same custom property, so a control reached by Tab is not hidden behind the strip (WCAG 2.2, 2.4.11). This is a second consumer of the one property, not a second property.
- **Q7. Figure size.** Recommendation: the Statement_Figure uses the existing `display` type step (2.5 rem to 3.5 rem), so no new size token is added and the figure is larger than any chapter title.

## Glossary

- **Web_App**: the React app in `frontend/`.
- **Maintainer**: the project owner, who approves every Proposal_Diff and commits.
- **Proposal_Diff**: a unified diff shown to the Maintainer before a steering file, document or test is changed; applied only after explicit approval.
- **Header**: `components/layout/Header.tsx`, the app header.
- **Brand_Component**: `components/layout/Brand.tsx` from Stage 1.
- **Planner_Page**: `pages/PlannerPage.tsx`, the `/plan` route.
- **Report**: `ResultsWorkspace`, the title block, notices, notes and chapters of one shown result.
- **Shown_Result**: the AuditResponse and the CostResult currently displayed (a reprice may replace the costs).
- **Sheet**: one of S-01 to S-06, rendered by `Sheet` with its id (`sheet-s-01` and so on), `data-sheet`, and a heading "S-0n Name".
- **Chapter_Section**: a `<section>` that holds one chapter's sheets.
- **Chapter_Title**: the visible heading of a Chapter_Section.
- **Chapter_Strip**: the sticky navigation listing the four chapters with their status words.
- **Status_Word**: the text under a chapter name in the Chapter_Strip.
- **Strip_Height_Property**: the CSS custom property `--s2c-strip-h`, holding the rendered height of the Chapter_Strip.
- **Cost_Statement**: the redesigned S-01 content: the Statement_Figure, the Evidence_State and the Ledger.
- **Statement_Figure**: the one element with `data-figure="pkr"`, rendered by `MoneyFigure`.
- **Evidence_State**: the marker shape, the word and the coverage text shown beside the Statement_Figure.
- **Ledger**: the ruled rows below the figure that say what the figure includes and leaves out.
- **Ledger_Row**: one row of the Ledger: Priced, Free or Not priced.
- **Line_Items_Table**: the table in S-02.
- **Flip_Hook**: `useFlipList` in `lib/animate.ts`.
- **Display_Title_Token**: the theme variable `--font-display-title`.
- **Titles_Fallback_Face**: the `@font-face` named "Estimate Serif Fallback Titles".
- **Motion_Audit**: `frontend/src/lib/motion.audit.test.ts`.
- **Stage_1_Baseline**: Vitest 2,421 passed in 81 files with no skipped test, and Playwright 156 passed in 11 files, at commit `65d0ed4`.
- **Checkpoint**: the final task, which runs typecheck, lint, build, Vitest and Playwright.

## Requirements

### Requirement 1: Brand in the header

**User Story:** As a visitor, I want the Spec2Cloud mark in the header, so that every page carries the product identity.

#### Acceptance Criteria

1. THE Header SHALL render the Brand_Component, with its wordmark, inside the existing link to `/`.
2. THE link SHALL keep the accessible name "Spec2Cloud" exactly once, and the target `/`.
3. THE Header SHALL contain no heading.
4. THE Header SHALL keep its navigation links, the API status tag and the theme toggle unchanged.
5. THE Brand_Component SHALL keep its props, its Logomark paths and its markup.

### Requirement 2: Four chapters

**User Story:** As a reader of the estimate, I want the report grouped into four chapters, so that I can find cost, architecture, the free path and the risks quickly.

#### Acceptance Criteria

1. THE Report SHALL group its sheets into four Chapter_Sections, in the order Cost, Architecture, Free path, Risks and assumptions.
2. THE Cost chapter SHALL hold S-01 and then S-02, the Architecture chapter S-03, the Free path chapter S-04, and the Risks and assumptions chapter S-05 and then S-06.
3. THE Report SHALL keep every Chapter_Section rendered at all times, with no collapsed or hidden chapter.
4. EACH Chapter_Section SHALL be a `<section>` whose accessible name is its Chapter_Title, with a stable id.
5. EACH Chapter_Title SHALL be a level-2 heading, and each Sheet heading SHALL be level 3 (Q1).
6. THE headings inside the sheets SHALL each be one level deeper than today, so the outline has no skipped level (Q1).
7. EACH Sheet SHALL keep its id, its `data-sheet` value, its `aria-labelledby` link and its heading text "S-0n Name", so each Sheet region keeps its accessible name.
8. THE Sheet component SHALL keep working when rendered without a Chapter_Section.
9. WHILE a result is shown, THE Report SHALL render the title block, the notices, the error note and the reprice note before the first Chapter_Section, in their current order.
10. THE Report SHALL stay on the `/plan` route, with no nested route and no new URL.
11. THE shared Selection, "Show in table", "Show cost in Line items" and the S-06 links to S-02 rows SHALL keep working with their current targets and ids.
12. IF no result exists, THEN THE Planner_Page SHALL render no Chapter_Section.

### Requirement 3: The chapter strip, structure and navigation

**User Story:** As a reader, I want a strip that lists the four chapters and takes me to each, so that I can move around a long report without hunting.

#### Acceptance Criteria

1. THE Chapter_Strip SHALL be a `<nav>` named "Report chapters", listing the four chapters in order.
2. THE Chapter_Strip SHALL NOT use the roles `tablist`, `tab` or `tabpanel`.
3. WHILE a result exists, EACH chapter in the Chapter_Strip SHALL be a link with its Status_Word inside the link's accessible name.
4. WHEN a user activates a chapter link, THE Chapter_Strip SHALL move focus to that chapter's Chapter_Title, which has `tabindex="-1"`, and SHALL scroll the Chapter_Section so its top sits just below the strip.
5. WHEN a user activates a chapter link, THE Web_App SHALL NOT change the URL hash, the URL or the history.
6. WHILE the user has asked for reduced motion, THE Chapter_Strip SHALL scroll instantly when a link is activated.
7. WHILE the user has not asked for reduced motion, THE Chapter_Strip SHALL scroll smoothly when a link is activated.
8. THE Chapter_Strip SHALL be sticky at the top of the results column at every viewport width, with an opaque background and a rule on its lower edge.
9. THE Chapter_Strip SHALL show its four items in four equal columns from a 360 px viewport upward, with names and Status_Words wrapping, and with no truncation, clipping or horizontal page scroll.
10. EACH chapter link SHALL have a target of at least 24 by 24 CSS pixels.
11. THE Chapter_Strip SHALL NOT be a live region, and a change of a Status_Word SHALL NOT be announced.

### Requirement 4: The chapter strip, status words

**User Story:** As a reader, I want each chapter to show its state before I open it, so that I see "partial" and "HIGH" at a glance.

#### Acceptance Criteria

1. THE Chapter_Strip SHALL show for Cost the text "{priced} of {total} services priced", from `costs.coverage.priced_services` and `costs.coverage.total_services`, followed by "partial" when `costs.summary.has_unknown` is true.
2. THE Chapter_Strip SHALL show for Architecture the text "diagram simplified for safety" when `diagram.valid` is false or a `notices` entry reports a replaced diagram, and otherwise the number of entries in `audit.components`.
3. THE Chapter_Strip SHALL show for Free path the number of entries in `audit.free_tier_path`.
4. THE Chapter_Strip SHALL show for Risks and assumptions the value of `highest_severity`, as HIGH, MEDIUM or LOW.
5. EACH Status_Word SHALL be an API value shown as sent, or the length of an API list, and THE Chapter_Strip SHALL do no browser-side arithmetic.
6. WHILE no result exists, THE Chapter_Strip SHALL show the four chapter names as plain text, not as links, each with the status "No result yet", and SHALL show no digit and no severity word.
7. WHILE a request is running and a previous result is shown, THE Chapter_Strip SHALL keep showing the Status_Words of the Shown_Result.
8. WHEN a reprice replaces the shown costs, THE Chapter_Strip SHALL show Status_Words built from the new Shown_Result, by the same code path as the sheets.
9. THE Status_Words SHALL carry their meaning in words, not in colour alone.

### Requirement 5: The current chapter, the marker and focus visibility

**User Story:** As a keyboard user, I want to know which chapter I am in and never lose the focused control behind the strip, so that I can work without a mouse.

#### Acceptance Criteria

1. THE Chapter_Strip SHALL mark the link of the current chapter with `aria-current` and a 2 px `ink` rule.
2. THE Web_App SHALL take the current chapter from an IntersectionObserver over the Chapter_Sections, and SHALL hold it only as UI state, never in storage and never in the URL.
3. IF IntersectionObserver is unavailable, THEN THE Chapter_Strip SHALL mark the first chapter, Cost, as current.
4. WHEN the current chapter changes, THE rule SHALL appear by an opacity crossfade over the `base` duration, built from a class-based opacity transition, with no sliding.
5. WHILE the user has asked for reduced motion, THE rule SHALL change at once.
6. THE marker SHALL need no change to the Motion_Audit.
7. WHILE the Chapter_Strip is shown, THE Strip_Height_Property SHALL hold its rendered height, and WHILE it is not shown THE property SHALL be 0.
8. THE Chapter_Sections, the Sheets and the S-02 rows SHALL each use a `scroll-margin-top` made from the Strip_Height_Property.
9. THE document SHALL use a `scroll-padding-top` made from the Strip_Height_Property (Q6).
10. WHEN a user moves focus through the Report with the Tab key, THE focused control SHALL NOT be hidden behind the Chapter_Strip, at 360 px and at 1280 px.

### Requirement 6: The statement, figure and evidence state

**User Story:** As a student with a budget, I want one big figure and a plain statement of what it covers, so that I never read a partial total as the full bill.

#### Acceptance Criteria

1. THE Cost_Statement SHALL show the Statement_Figure once, using the existing `display` type step, as the largest text in the Report (Q7).
2. THE Statement_Figure SHALL be the only element with `data-figure="pkr"`.
3. THE Cost_Statement SHALL show the Evidence_State beside the Statement_Figure: a marker shape, the word "Partial" or "Complete", and the text "{priced} of {total} services priced" from the coverage fields.
4. THE Evidence_State SHALL show "Partial" when `costs.summary.has_unknown` is true, and "Complete" otherwise.
5. WHILE the Shown_Result has an unknown line, THE Cost_Statement SHALL show, in the same view as the figure, the summary label "Known monthly cost (priced services only)", its caption, and the partial-estimate notice naming the services without a verified price.
6. WHILE the Shown_Result has no unknown line, THE Cost_Statement SHALL show the summary label "Estimated monthly bill".
7. WHILE a line is unknown and `net_known_pkr` rounds to Rs. 0, THE Cost_Statement SHALL show the existing sentence "Rs. 0 is the known part only. This does not mean the deployment is free", with its reason.
8. WHERE the exchange rate is the fallback rate, THE Cost_Statement SHALL show the fallback-rate badge and its sentence.
9. THE Cost_Statement SHALL keep the USD caption, `data-summary-label`, `data-partial-notice`, `data-usd-caption` and `data-fallback-rate`, with their current texts.
10. THE Statement_Figure SHALL keep the 180 ms `MoneyFigure` crossfade between API strings, and no other string.
11. WHILE a reprice is pending or recalculating, THE Cost_Statement SHALL dim as it does today and S-01 SHALL keep `aria-busy`.
12. THE Cost_Statement SHALL keep the baseline comparison, with the bullet graph, its texts and its delta unchanged.
13. THE Cost_Statement SHALL do no money arithmetic beyond `lib/comparison.ts`.

### Requirement 7: The ledger

**User Story:** As a reader, I want ruled rows that say what the figure includes and what it leaves out, so that "unknown" sits where a number would, and cannot be mistaken for zero.

#### Acceptance Criteria

1. THE Ledger SHALL group the lines of the Shown_Result by `status` into three Ledger_Rows, in this order: Priced (`paid`), Free (`within_free_allowance`) and Not priced (`unknown_price` and `unknown_allowance`).
2. THE Ledger SHALL show a Ledger_Row only when its group has at least one line.
3. EACH Ledger_Row SHALL show its label, the distinct service names of its lines in API order, and the number of its lines.
4. THE Priced row SHALL show in its amount column the same API string as the Statement_Figure, restated and never summed, and without `data-figure` (Q3).
5. THE Free row SHALL show in its amount column the words "within allowance", and no number.
6. THE Not priced row SHALL show in its amount column the word "unknown" on a dashed rule, and SHALL NOT show "Rs. 0", "0", a dash or an empty amount in its place.
7. THE Not priced row SHALL take its service names from `coverage.unknown_services` and its line count from `summary.unknown_line_count`.
8. THE Ledger SHALL carry its meaning in words and shapes, not in colour alone.
9. THE Ledger SHALL stack each row into a label and detail line above the amount below 640 px, with no horizontal page scroll.
10. THE Ledger SHALL be readable by assistive technology in row order, one row at a time.

### Requirement 8: The Cost chapter keeps its behaviour

**User Story:** As a maintainer, I want the Cost chapter's behaviour unchanged under its new look, so that the redesign does not break what already works.

#### Acceptance Criteria

1. THE Cost chapter SHALL use ruled rows and whitespace, and SHALL NOT draw its sheets as bordered panels with a filled surface.
2. THE sheets of the other three chapters SHALL keep their current panel style.
3. THE Cost chapter SHALL keep the four key figures, with their `(i)` popovers, field names and texts, as ruled rows.
4. THE composition bar SHALL keep its three views, selection, tooltip, "Show in table" and texts.
5. THE Line_Items_Table SHALL keep its columns, filters, sorting, expansion, status words, stacked cards below 768 px and row ids.
6. A selected line, service or component SHALL keep the selected surface and a 2 px `ink` rule.
7. THE Cost chapter SHALL keep S-01 and S-02 as separate sheets with their ids and headings.

### Requirement 9: Smooth reordering of the line items

**User Story:** As a reader who filters or sorts the table, I want rows to glide to their new places, so that I can follow where a line went.

#### Acceptance Criteria

1. WHEN a filter, a sort or the service filter changes which rows are shown or their order, THE Line_Items_Table SHALL change its DOM order at once.
2. WHEN the DOM order has changed, THE Flip_Hook SHALL animate each row that stays visible and moved, from its old vertical position to its new one, using `transform` only.
3. THE Flip_Hook SHALL use the `slow` duration token and the standard easing from `lib/motion.ts`.
4. THE Flip_Hook SHALL animate at most 15 rows.
5. IF more than 15 rows would animate, THEN THE Flip_Hook SHALL animate none.
6. WHILE the user has asked for reduced motion, THE Flip_Hook SHALL animate nothing.
7. THE Flip_Hook SHALL move a row and its open details row together.
8. THE Flip_Hook SHALL NOT animate a row that appears or disappears.
9. THE Line_Items_Table SHALL reorder its existing row elements instead of recreating them, so each line's row pair keeps its DOM nodes, keyed by its `pricing_key`, and an open details row, keyboard focus and selected state stay with their line's own key and not its position (F2, D7).
10. THE Line_Items_Table SHALL keep its expanded and selected state keyed by `pricing_key`, and WHEN a sort or filter changes the order, THE state of every line SHALL stay with that line.
11. THE Flip_Hook SHALL NOT change a cell's text, a row's tab order, an `aria-sort` value or the order in which assistive technology reads the rows.
12. THE Flip_Hook SHALL animate no property other than `transform`, SHALL NOT loop, and SHALL cancel a running animation on a newer change or on unmount.
13. THE Flip_Hook SHALL be built on the existing `play()` primitive (Q4), SHALL add no npm package, and SHALL need no exception in the Motion_Audit.
14. IF a change to the Motion_Audit proves necessary, THEN THE agent SHALL show it to the Maintainer as a Proposal_Diff and SHALL NOT apply it before approval.
15. A test SHALL prove that a sort neither opens the details row of a different line nor moves the selected row to a different line (D7).

### Requirement 10: Chapter titles in Estimate Serif

**User Story:** As a reader, I want the chapter titles in the same serif as the PKR figure, so that the estimate has one printed voice.

#### Acceptance Criteria

1. THE stylesheet SHALL declare the Display_Title_Token with the stack `"Estimate Serif", "Estimate Serif Fallback Titles", ui-serif, Georgia, Cambria, "Times New Roman", serif` (Q5).
2. THE stylesheet SHALL declare the Titles_Fallback_Face with `local("Georgia")` as its only source, and `size-adjust: 93.32%`, `ascent-override: 111.02%`, `descent-override: 35.90%` and `line-gap-override: 0%`.
3. THE stylesheet SHALL keep the existing `Estimate Serif` face and the `Estimate Serif Fallback` face unchanged.
4. THE Chapter_Title rule SHALL request a font weight that makes the browser use the one 600 face and synthesise no bold on the fallback face.
5. THE Web_App SHALL apply the display font only to the Statement_Figure and the four Chapter_Titles, and SHALL NOT apply it to Sheet headings, the Chapter_Strip, the Ledger or any other element.
6. THE Web_App SHALL add no size token for chapter titles, using an existing type step.
7. THE Web_App SHALL add no font file and no second preload, and the font rule (budget, features, `font-display: optional`, same-origin loading, one preload) SHALL stay as approved.
8. THE `tokens.test.ts` cases on the number of `@font-face` rules and on the use of the display tokens SHALL be changed only through an approved Proposal_Diff, and SHALL end up at least as strict as before.

### Requirement 11: Steering and design documents

**User Story:** As the Maintainer, I want steering and design documents to match what is built, so that the next stage starts from true statements.

#### Acceptance Criteria

1. THE agent SHALL show a Proposal_Diff for `.kiro/steering/frontend-design.md` that names the Titles_Fallback_Face and the Display_Title_Token, and SHALL change no other rule in that file.
2. THE agent SHALL show a Proposal_Diff for `docs/design/DESIGN-SYSTEM.md` that updates the motion catalogue rows marked "planned", the `font-display-title` token row, and the status of §20.
3. THE agent SHALL apply a Proposal_Diff only after the Maintainer approves it.
4. THE Proposal_Diffs SHALL NOT change the font rule's budget, features, loading rules, use limits or self-hosting rule.
5. THE agent SHALL NOT change `tech-stack.md`, `structure.md`, `security.md` or `vibe-rules.md` unless a Proposal_Diff is approved.

### Requirement 12: Tests

**User Story:** As the Maintainer, I want every changed test listed and none weakened, so that the redesign does not hide a regression.

#### Acceptance Criteria

1. THE agent SHALL show the Maintainer a diff of every change to an existing test file, naming each changed test, before applying it.
2. THE agent SHALL NOT delete or weaken an assertion; a re-pointed assertion SHALL keep its strength and change only the structure it points to (a heading level, a selector or a region).
3. THE agent SHALL add unit tests for the chapter status function, the Ledger grouping, the Chapter_Strip (links, plain-text state, `aria-current`, no hash write, no tab roles), the chapter order and heading levels, the Flip_Hook (animate, cap, reduced motion, unmount, node identity) and the Header's Brand.
4. THE agent SHALL add or extend Playwright cases for strip navigation (focus and no hash), focus not obscured by the strip, the "unknown" word in the Ledger, and a reordered table keeping its focus.
5. THE agent SHALL keep the existing assertions on `data-figure="pkr"`, `data-key-figure`, `data-segment`, `data-highlighted`, row ids and region names, re-pointing them only where the structure changed.

### Requirement 13: Accessibility and themes

**User Story:** As a user of assistive technology, I want the new structure to be as usable as the old one, so that the redesign does not exclude anyone.

#### Acceptance Criteria

1. THE Web_App SHALL meet WCAG 2.2 AA in the light and dark themes for every new or changed element: text contrast of at least 4.5:1, control and focus contrast of at least 3:1, visible focus, and target size.
2. THE Report SHALL show no serious or critical axe violation at 360 px and 1280 px, in both themes.
3. THE Chapter_Strip SHALL be reachable and operable by keyboard alone: Tab reaches the four links in order and Enter activates one.
4. THE visual order, the DOM order and the reading order of the chapters SHALL be the same.
5. THE Report SHALL cause no horizontal page scroll at 360 px.
6. THE new elements SHALL use only existing colour tokens, with no gradient, glow or glass.

### Requirement 14: Scope and verification

**User Story:** As the Maintainer, I want the work kept in scope and verified honestly, so that I can review it quickly and trust the result.

#### Acceptance Criteria

1. THE agent SHALL NOT change `backend/`, `spec2cloud/`, `app.py`, `pricing.json`, `requirements*.txt`, `frontend/src/api/`, `lib/format.ts`, `lib/comparison.ts`, `usePlanner`, `useReprice`, `useSelection`, `useBaseline`, the landing page, the planner form, the 404 page, `package.json` or `package-lock.json`.
2. THE agent SHALL NOT add print styles or the reading-progress rule.
3. UNTIL the Checkpoint, THE agent SHALL run only the test files it changes or adds, each alone.
4. AT the Checkpoint, THE agent SHALL state the expected Vitest and Playwright totals beforehand, then run typecheck, lint, build, Vitest with `S2C_CHECK_DIST=1` and Playwright, each once and alone.
5. AT the Checkpoint, THE agent SHALL compare per-file Vitest counts with the Stage_1_Baseline and list every file whose count changed, with its before and after.
6. THE agent SHALL NOT say a task is done without stating what it ran and what passed.
7. THE agent SHALL NOT commit or push.
8. THE agent SHALL update `PROGRESS.md`.
9. AT the Checkpoint, THE agent SHALL write the per-file Vitest count table to `.kiro/specs/redesign-shell-and-cost/baseline-vitest.md`, built from the Stage 0 per-file file plus the Stage 1 deltas, with the expected pre-change totals (Vitest 2,421 passed in 81 files; Playwright 156 in 11 files) recorded at its top (D9).

### Requirement 15: The PKR figure at narrow widths

**User Story:** As a student on a 360 px phone, I want the big figure to stay whole, so that I never read a cut-off amount as the real one.

#### Acceptance Criteria

1. WHILE the longest amount held by the captured audit fixtures is shown at a 360 px viewport, THE Statement_Figure SHALL be fully visible, with no clipping, no truncation and no horizontal page scroll.
2. THE stylesheet SHALL step the Statement_Figure down from the `display` type step to the `figure` type step below 640 px through one rule on `[data-figure="pkr"]`, and amounts that still do not fit one line SHALL wrap rather than overflow (D8).
3. THE Statement_Figure SHALL keep its accessible content, its font family and `font-variant-numeric` at every width.
4. A unit test SHALL pin the stylesheet rule and its breakpoint, and an end-to-end test SHALL check criterion 1 with the longest captured amount at 360 px.
