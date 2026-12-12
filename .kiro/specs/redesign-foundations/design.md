# Design Document: redesign-foundations (Stage 0)

## Overview

Stage 0 prepares the rules for "The Estimate" redesign. It changes:
- steering;
- the design documents and one README line;
- two test files: `frontend/src/styles/tokens.test.ts` and `frontend/src/test/dist.test.ts`.

It adds no component, page, stylesheet, font file or package. `frontend/src/lib/motion.audit.test.ts` is not changed: its exceptions are recorded as Planned_Test_Changes for the stages that build each hook (Requirement 8).

Every steering and document change below is a **Proposal_Diff**. It is applied only after the Maintainer approves it in the form shown (Requirement 2). The diffs are written against the files as they are at HEAD `7c47538`.

### Key decisions

| # | Decision | Reason |
|---|---|---|
| D1 | The adoption gate lives in `tech-stack.md`; `vibe-rules.md` points to it | `tech-stack.md` already owns "which packages"; one source of truth |
| D2 | The font assertion becomes a pure checker function plus deliberate-violation cases, in the style of `motion.audit.test.ts` | It passes today (no `@font-face`) and fails on any non-approved family, remote `src` or non-WOFF2 format |
| D3 | `security.md` is unchanged | See "Security and structure steering" below |
| D4 | `structure.md` is unchanged | The four chapters live inside the existing results area; the route and file layout are decided by the shell stage |
| D5 | No motion-audit exception lands in Stage 0 | None of the Planned_Hooks exist, so an exception would allow code that is not there (Requirement 8.9: none is justified now) |
| D6 | The README change is the single "future React frontend" sentence | Requirement 6.7. It is an explicit Maintainer exception to react-frontend Requirement 12.3 ("No other README text SHALL change"); the exception is recorded in the checkpoint report |
| D7 | Historical records stay | DESIGN-SYSTEM §17 (R1 history row mentions "150 ms") and DESIGN-DIRECTIONS §8 ("150 to 200 ms") are decision history, not current rules. Only their status lines change, plus a superseded note |
| D8 | The font is measured in a Scratch_Folder as a separate task, and the result is written into this document | Requirement 4.8–4.12. Downloading the font and `fonttools` happens only outside the repository |

## Architecture

Stage 0 has no runtime architecture. This shows which documents govern which later stages, and what the three test files check.

```mermaid
flowchart TD
  FD[frontend-design.md<br/>direction, chapters, font rule, wording] --> L[Later stages: shell, landing, report]
  TS[tech-stack.md<br/>adoption gate, font record, Motion trigger] --> L
  VR[vibe-rules.md<br/>points to the gate] --> TS
  DS[DESIGN-SYSTEM.md<br/>The Estimate, motion moments,<br/>planned test changes, scroll-driven support] --> L
  RM[RESOURCE-MAP.md<br/>current motion bands, bundle, assets] --> L
  TT[tokens.test.ts<br/>one approved family, WOFF2, same origin] -. enforces .-> FD
  DT[dist.test.ts<br/>four approved deps, message names the gate] -. enforces .-> TS
  MA[motion.audit.test.ts<br/>unchanged in Stage 0] -. enforces .-> DS
```

## Components and Interfaces

### 1. Proposal_Diff: `.kiro/steering/frontend-design.md`


Applied 2026-12-11 in Task 2.1, in the form the Maintainer approved after review. Changes from the first draft: the `font-display` reason is inline; status words come from API fields only; the pre-result state of the strip is stated; `scroll-margin-top` and instant scrolling under reduced motion are added; there is a font status line; the "partial" wording is clarified; and the blank quotation has an assistive-technology line. Every field name was checked against `frontend/src/api/types.ts` and `openapi.snapshot.json`. All names matched; one value was corrected: `highest_severity` is `"High"`, `"Medium"` or `"Low"`, shown as the uppercase severity word. The diff below is `git diff -U0` of the applied change.

```diff
@@ -7 +7,3 @@ fileMatchPattern: "frontend/**"
-Precision Engineering + Interactive Cloud Intelligence (`docs/design/DESIGN-SYSTEM.md`): a technical, trustworthy developer tool with high interaction intensity, where every interaction explains something (what a part is, what it costs, what changes with more users, what can go wrong). The PKR bill and the architecture diagram are the visual focus. Every number shown comes from the API (`/api/*`). The web app never invents prices, quotas, rates or statistics, and never shows placeholder numbers.
+**The Estimate** (`docs/design/DESIGN-SYSTEM.md` §20): the report reads like a printed quotation. One dominant PKR figure, ruled rows and whitespace instead of bordered boxes, every interaction explaining something (what a part is, what it costs, what changes with more users, what can go wrong). It builds on the Precision Engineering tokens below. Every number shown comes from the API (`/api/*`). The web app never invents prices, quotas, rates or statistics, and never shows placeholder numbers.
+
+**Known cost only is a first-class state.** A result is partial whenever any usage item lacks a verified price. The Cost hero states what the figure covers and what it leaves out in the same view. Unknown is a word in the amount column, on a dashed rule, and never looks like zero.
@@ -35 +37,12 @@ Light and dark palettes from `docs/design/DESIGN-SYSTEM.md` section 10. The Reac
-- Fonts: system sans and monospace stacks only, with no web-font download, so the offline demo works. Monospace is for numbers, units, pricing keys and "Fix:" lines.
+- Fonts: system sans and monospace stacks everywhere, except one approved display family:
+  - **Source Serif 4** (SIL OFL 1.1), only for the PKR figure and chapter titles;
+  - **status:** not yet added. Approval is conditional on the Task 5 measurement of the redesign-foundations spec (see `tech-stack.md`, Approved assets);
+  - self-hosted from the app's own origin as one subsetted WOFF2 file, never from a CDN or any other origin;
+  - the subset keeps the OpenType features `tnum` and `lnum` (tabular lining figures);
+  - measured in a scratch folder outside the repository at 60 kB or less before it is added;
+  - fallback stack `"Source Serif 4 Fallback", ui-serif, Georgia, Cambria, "Times New Roman", serif`, so the offline demo still works without it;
+  - loading:
+    - `font-display: optional`. The browser uses the font only if it arrives within about 100 ms; otherwise the fallback stays for that page view. So the PKR figure never changes face while it is being read;
+    - exactly one `<link rel="preload" as="font" type="font/woff2" crossorigin>` in `index.html`, for the one file;
+    - a metric-tuned fallback face, `"Source Serif 4 Fallback"`, declared with `local()` sources only and `size-adjust`, `ascent-override`, `descent-override` and `line-gap-override` computed from the real font. The PKR figure then keeps its box size whether or not the font loads.
+  Monospace is for numbers, units, pricing keys and "Fix:" lines.
@@ -42 +55,4 @@ Light and dark palettes from `docs/design/DESIGN-SYSTEM.md` section 10. The Reac
-- Landing (`/`): the product name, the value proposition and "Start planning", then the Sample_Preview (three presets from `/api/presets`, loaded only after user interaction), "How it is made" and "What you get, and the honest limits". No price, quota, rate or statistic anywhere on `/` except inside the labelled Sample_Preview, which always shows 'Illustrative sample, not Gemini output'. The product name and the footer's price-list date from `/api/health` are the only other digits.
+- Landing (`/`): the product name, the value proposition and "Start planning", next to a **blank quotation**: the quotation's field names and ruled rows with dashes in every amount. It fills with a real labelled sample (`/api/presets`, then `POST /api/audits {preset}`) **only after user interaction**.
+  - The dashes are hidden from assistive technology (`aria-hidden="true"`). While the quotation is blank, one line exposed to assistive technology reads "No sample loaded yet".
+  - Then "How it is made" and "What you get, and the honest limits".
+  - No price, quota, rate or statistic anywhere on `/` except inside the filled, labelled sample, which always shows 'Illustrative sample, not Gemini output'. The product name and the footer's price-list date from `/api/health` are the only other digits.
@@ -44,8 +60,16 @@ Light and dark palettes from `docs/design/DESIGN-SYSTEM.md` section 10. The Reac
-- Results order:
-  1. header (project name, attribution, notices);
-  2. cost summary;
-  3. cost table at full width;
-  4. architecture and components;
-  5. free-tier path;
-  6. three risks;
-  7. hidden cost traps.
+- Report: one route holds four **chapters**, in this order, after the header (project name, attribution, notices):
+  1. **Cost**: S-01 Summary (the statement-style hero) and S-02 Line items at full width;
+  2. **Architecture**: S-03;
+  3. **Free path**: S-04;
+  4. **Risks and assumptions**: S-05 Watch out for and S-06 Easy to miss.
+
+  The six sheets stay as sub-sections with their ids and headings.
+- Chapter bar: a sticky **status strip** at every width, listing the four chapters, each with its status word, and marking the current one with `aria-current` and a 2 px `ink` rule. It is in-page navigation (`<nav>` with links), not a tablist: every chapter stays rendered, for print and shared selection. **It never writes the URL hash**, which is reserved for `#select=`.
+  - **Status words come from API fields only, with no browser-side arithmetic.** Each is an API value shown as sent, or the length of an API list:
+    - Cost: `costs.coverage.priced_services` "of" `costs.coverage.total_services` "services priced", plus "partial" when `costs.summary.has_unknown` is true;
+    - Architecture: "diagram simplified for safety" when `diagram.valid` is false or a `notices` entry reports a replaced diagram, otherwise the number of entries in `audit.components`;
+    - Free path: the number of entries in `audit.free_tier_path`;
+    - Risks and assumptions: the `highest_severity` value (`"High"`, `"Medium"` or `"Low"`), shown as its severity word under the existing wording rule (HIGH, MEDIUM or LOW).
+  - **Before any result exists**, the strip shows the four chapter names as plain text, not links, each with the status "No result yet". No figure, count or severity appears until an API result arrives.
+  - **Activating a chapter** moves focus to its heading and scrolls to it. Scrolling is instant under `prefers-reduced-motion`, and smooth only otherwise.
+  - **Each chapter section has `scroll-margin-top`** equal to the sticky strip's height, plus any other sticky layer above it, so a focused heading is never hidden behind it (WCAG 2.2 2.4.11 Focus Not Obscured). The height is one CSS custom property, so the margin and the strip cannot drift apart.
```

Every wording, diagram and accessibility rule below "Layout" is unchanged (Requirements 3.6–3.8).

**Why `font-display: optional`, not `swap`.**
- With `swap`, a late-loading font replaces the fallback while the user is already reading the PKR figure, the one number that must not move.
- With `optional`, the browser uses the font only if it arrives within the first short block period, about 100 ms; otherwise the fallback stays for that page view.
- The file is small, preloaded and same-origin, so on most connections it arrives in time; it is cached for later visits.
- On a slow first visit the metric-tuned fallback shows instead, and nothing shifts.
- The cost: some first visits on slow networks show the fallback serif. That is acceptable, because the font is a voice, not information.
- `swap` would only be reconsidered if measurement shows the font rarely makes the block period on a typical 4G profile.

**Metric overrides and residual shift.** One fallback face can only be tuned to the first `local()` font it finds. It is tuned to Georgia (Windows and macOS), with Noto Serif as the second `local()` source (Android). The Font_Measurement records the computed overrides for both and the residual shift. If Noto Serif needs different values, a second fallback face (`"Source Serif 4 Fallback Noto"`) is allowed under the same `local()`-only rule.

### 2. Proposal_Diff: `.kiro/steering/tech-stack.md`


Applied 2026-12-11 in Task 2.2, in the form the Maintainer approved. Changes from the first draft:
- item 3: cost rules for dev-only packages and fonts;
- item 4: the advisory check covers the package's own tree, so dev packages are audited too;
- item 1 and the Motion trigger: "time-boxed" is defined as half a day, and the trigger's failure is defined as rows that visibly jump, flicker or end in the wrong order in Chromium, Firefox or WebKit, in a manual check of the filtered and sorted line-items table;
- item 6: names the real files, `frontend/src/lib/motion.ts` (verified to exist; it exports `DURATION_MS` and `EASING`), `frontend/src/styles/index.css` (`--s2c-dur-*`, `--s2c-ease-*`), `frontend/src/lib/animate.ts` and `frontend/src/lib/motion.audit.test.ts`.
The diff below is `git diff -U0` of the applied change.

```diff
@@ -25 +25,33 @@ inclusion: always
-- Do not add other packages without asking. Reason: a 2.5-hour solo build cannot absorb dependency problems.
+- **No library is approved beyond the packages above.** Any addition passes the adoption gate below first.
+
+## Approved assets (separate from package approvals)
+| Asset | Kind | Licence | Approved | Scope | Status |
+|---|---|---|---|---|---|
+| Source Serif 4 (Adobe, https://github.com/adobe-fonts/source-serif) | Font | SIL Open Font License 1.1 | 2026-12-11, by the maintainer (redesign-foundations spec), **conditional** | PKR figure and chapter titles only; one subsetted WOFF2 with `tnum` and `lnum`, at most 60 kB, self-hosted; rules in `frontend-design.md` | Conditional on the Font_Measurement passing: `tnum` and `lnum` present in the subset's own feature list, size under 60 kB with them, fallback metrics computed. If any fails, this row is withdrawn with the reason. File not yet added |
+
+An asset approval is not a package approval. A new asset gets its own dated row here, and a package never appears in this table.
+
+## Dependency adoption gate (frontend)
+A new npm package (runtime **or dev**), copied third-party source, or bundled asset (font, icon set) is added only after all of these are written in the task and approved by the maintainer, with the date:
+1. **Need.** The user-visible problem, and why the project's own code and the web platform (WAAPI, View Transitions, Popover API, `<dialog>`, CSS scroll-driven animation, IntersectionObserver) cannot solve it in one time-boxed prototype. **Time-boxed means half a day of work at most.**
+2. **Licence.** OSI-approved (MIT, Apache-2.0, BSD, ISC) for code, SIL OFL for fonts, for the package and every transitive package. No Commons Clause, custom or "non-commercial" terms.
+3. **Measured cost.** For code shipped to the browser: the gzip size of the entry chunk and the lazy chunks, reported separately, measured in a scratch folder outside the repository with the exact imports we would use. Catalogue or registry figures are a starting point, not the measurement. The entry chunk grows by at most 10 kB gzip per adoption unless the maintainer approves more. Code used only by the report loads lazily with it. Dev-only packages ship nothing to the browser: report their install size instead. Fonts use the font rule's own budget in `frontend-design.md`.
+4. **Footprint.** The number of transitive packages; no high or critical advisories in the package's own dependency tree; a release within the last 12 months; and a pinned `~x.y.z` range. To check advisories, install the package in the scratch folder as a regular dependency and run `npm audit --omit=dev`, so its own tree is audited whether we would use it as a runtime or a dev dependency.
+5. **Accessibility.** The keyboard model and screen-reader behaviour checked against WAI-ARIA, and no regression in the axe and keyboard end-to-end tests in both themes.
+6. **Motion.** Animations:
+   - use the motion tokens in `frontend/src/lib/motion.ts` (`DURATION_MS`, `EASING`, which mirror the `--s2c-dur-*` and `--s2c-ease-*` custom properties in `frontend/src/styles/index.css`) and the helpers in `frontend/src/lib/animate.ts`;
+   - animate only `opacity` and `transform` (plus documented exceptions);
+   - honour `prefers-reduced-motion`;
+   - never loop after settling;
+   - never animate a money value through values the API did not send.
+
+   `frontend/src/lib/motion.audit.test.ts` is extended in the same task, so the new mechanism is checked, not ignored.
+7. **Honesty and security.** API text rendered as text, no `dangerouslySetInnerHTML` outside `DiagramView.tsx`, no network request to another origin, nothing stored, and it works under `default-src 'self'`.
+8. **Exit plan.** What would replace it and which files it touches, so it can be removed in one task.
+9. **One at a time.** One adoption per task, so it can be reviewed and reverted on its own.
+
+No registry installer (`npx shadcn …`) and no project initialisation for a registry. Copied source keeps its licence header and is listed in `THIRD_PARTY_NOTICES.md`. Requirement 1.6 of the react-frontend spec and `APPROVED_DEPENDENCIES` in `src/test/dist.test.ts` change in the same task as the adoption.
+
+**Motion (MIT) is a conditional fallback, not approved.** It may be brought to the gate only if:
+- a time-boxed `useFlipList` prototype, of half a day at most, built on the helpers in `frontend/src/lib/animate.ts`, **fails**. Failure means that, in a manual check of the line-items table after filtering and after sorting, rows visibly jump, flicker or end in the wrong order in Chromium, Firefox or WebKit; or
+- a later approved design needs shared-element transitions between views.
```

**Rules tightened beyond the BRAINSTORM-02 draft** (Requirement 5.9):

| Tightening | Reason |
|---|---|
| Covers dev dependencies too (item 1, preamble) | Dev packages run on the maintainer's machine and in CI; supply-chain risk applies to them as well |
| Approval is dated in the task | Gives an audit trail for why each package is there |
| Licence check includes every transitive package (item 2) | The draft listed transitive licences; this makes OSI-only binding for them too |
| Report-only code must load lazily (item 3) | Keeps the landing entry chunk from paying for report-only libraries |
| No high or critical advisories in the package's own dependency tree, and a release within 12 months (item 4) | The draft asked for a "maintenance signal"; this makes it testable. The candidate is installed as a regular dependency in the scratch folder, so `npm audit --omit=dev` checks its own tree, for dev packages too, without counting advisories in the scratch folder's tooling |
| Cost rule per kind (item 3) | Entry-chunk gzip applies to browser code; dev-only packages report install size; fonts use the font rule's budget |
| "Time-boxed" is half a day, and Motion's trigger has a defined failure (item 1, Motion trigger) | Rows visibly jump, flicker or end in the wrong order in Chromium, Firefox or WebKit, in a manual check of the filtered and sorted line-items table. This makes the trigger checkable, not a judgement call |
| Item 6 names the real files | `frontend/src/lib/motion.ts`, `frontend/src/styles/index.css`, `frontend/src/lib/animate.ts`, `frontend/src/lib/motion.audit.test.ts`, so the rule points at code that exists |
| Assets approved in their own dated table | Keeps a font or icon approval from being read as permission to add packages |
| "No network request **to another origin**" (item 7) | The draft's "makes no network request" would forbid same-origin asset loads such as a font |
| One adoption per task (item 9) | New. It keeps each dependency reviewable and revertible on its own |

### 3. Proposal_Diff: `.kiro/steering/vibe-rules.md`

```diff
-- Never add a dependency without asking. Suggest only real, widely used packages and say why. Reason: unknown packages break installs and are a supply-chain risk.
+- Never add a dependency, copied third-party source or bundled asset without the maintainer's approval:
+  - In `frontend/`, it must first pass the adoption gate in `tech-stack.md` ("Dependency adoption gate (frontend)").
+  - Everywhere else (Python in `requirements*.txt`, tools), ask first and say why.
+
+  Suggest only real, widely used packages, with measured evidence. Reason: unknown packages break installs and are a supply-chain risk.
```

Applied 2026-12-11 in Task 2.3, in the form the Maintainer approved. Change from the first draft: the gate covers `frontend/` only, so explicit approval ("ask first and say why") stays for dependencies outside it, such as Python packages in `requirements*.txt` and tools. Without this, they would have had no rule.

### 4. Security and structure steering (Requirement 11)

- **`security.md`: unchanged.**
  - It states no CSP or font rule today.
  - The new font rule (same origin only, no CDN) lives in `frontend-design.md`, and the gate forbids requests to other origins.
  - It is already enforced by `tests/e2e/security.spec.ts`, which fails on any request that leaves the app's origin.
  - The 17.5 CSP finding (`default-src 'self'` covers same-origin fonts) needs no change.
- **`structure.md`: unchanged.**
  - The four chapters sit in the existing `src/components/results` area.
  - Whether the report keeps `/plan` or gets its own route is decided by the shell stage; that stage updates `structure.md` if `src/pages/` changes.
  - A future `src/assets/fonts/` folder is inside `frontend/`, not a new top-level folder.

### 5. Revisions to `docs/design/DESIGN-SYSTEM.md`

| Location | Change |
|---|---|
| Line 3 (status) | Replace with: "Status: approved and implemented by react-frontend Tasks 1–17 (HEAD `7c47538`, 2026-12-10). §20 describes the next direction, 'The Estimate', which is approved but not yet built; where §20 differs from §2–§13, §20 governs new work." |
| §2, Sheets row | Add: "From The Estimate on, the sheets are grouped into four chapters (§20.2)." |
| §6.2 | Add a column "Chapter" mapping S-01 and S-02 to Cost, S-03 to Architecture, S-04 to Free path, and S-05 and S-06 to Risks and assumptions |
| §9.3 | Add three rows marked "planned": line-items reorder (`useFlipList`), chapter-strip underline, reading-progress rule, each with its reduced-motion behaviour (§20.4) |
| §10.2 | Add a `font-display` token row: `"Source Serif 4", "Source Serif 4 Fallback", ui-serif, Georgia, Cambria, "Times New Roman", serif`, PKR figure and chapter titles only, `tnum` and `lnum` required, `font-display: optional`, one preload, a metric-tuned `local()` fallback face, file not yet added |
| §13 | Add: the chapter status strip is sticky at every width (§20.3) |
| Line 617 (checklist item 13) | Replace "against today's 81.9 kB gzip" with "reported against the last measured entry: 121.67 kB gzip (Vite) / 120.54 kB (Node zlib), 2026-12-10, `src/test/dist.test.ts`; 81.9 kB was an undocumented pre-redesign figure" |
| New §20 "The Estimate" | §20.1 direction and the known-cost-only state; §20.2 chapters and order; §20.3 chapter status strip; §20.4 motion moments and Planned_Test_Changes; §20.5 font rule and Font_Measurement link; §20.6 scroll-driven animation support (text below) |

**§20.4 Planned_Test_Changes** (Requirement 8): none of these is applied in Stage 0. They were checked in Task 3.1 against `frontend/src/lib/motion.audit.test.ts`:
- its `ALLOW` object holds `Map<file, count>` entries (`strokeDashoffset`, `infinite`, `lowOpacity`) and `expressiveUse`;
- its translate rule flags only literal pixel values above 8, because `clean()` replaces template parts;
- its opacity rule counts any `{…}` block with `opacity` below 0.6, CSS included.

This changed the first draft's plan in two ways: the `useFlipList` exception is not needed, and the reading-progress rule needs a new rule, not an exception.

| Hook | Applied by | Change to the audit | Deliberate-violation coverage |
|---|---|---|---|
| `useFlipList` | The Cost chapter stage | None: run-time distances are not literals, so the existing rule allows them; the existing "data-driven movement" test covers this | Existing "large literal translate" case |
| Chapter-strip marker (opacity crossfade over `base`, no sliding) | The chapter-bar stage | None, if it is a class-based `transition-[opacity]`. A WAAPI keyframe from opacity 0 would need a `lowOpacity` entry, and is not planned | Existing "entrance below 0.6" and "unknown transition property" cases |
| Reading-progress rule | The chapter-bar stage | A new rule: an `ALLOW` entry in the existing `Map<file, count>` form (indicative name `scrollTimeline`, `styles/index.css`, 1), plus a scanner requiring each `animation-timeline` to sit inside `@media (prefers-reduced-motion: no-preference)` and `@supports (animation-timeline: scroll())` | New: outside the media query fails, in another file fails, a second use fails |

**Applied 2026-12-11 in Task 3.1,** in the form the Maintainer approved, with these changes from the first draft:
- §20.3 keeps the pattern summary and points to `frontend-design.md` (Chapter bar) for the status words, the state before any result and focus;
- the chapter-strip marker crossfades its opacity over `base` and does not slide (§9.3 and §20.4);
- §20.6 says "older browser versions still in use";
- §20.4 reflects the real audit structure;
- a line under §17 records that R2 to R5 were accepted in practice;
- the §6.2 Chapter column is kept.

The diff below is `git diff -U0` of the applied change:

```diff
@@ -3 +3 @@
-Status: specification for review (Task 7C), 2026-12-01. Nothing here is implemented. No component, CSS file, token, test, fixture, dependency, backend file or API contract was changed. Implementation starts only after explicit approval.
+Status: approved and implemented by react-frontend Tasks 1–17 (HEAD `7c47538`, 2026-12-10). §20 describes the next direction, "The Estimate", which is approved but not yet built. Where §20 differs from §2–§13, §20 governs new work; the rest of this document still describes the shipped app.
@@ -38 +38 @@ Four commitments:
-| Sheets | Each result section is a numbered sheet: `S-01 Summary`, `S-02 Line items`, `S-03 Architecture`, `S-04 Free path`, `S-05 Watch out for`, `S-06 Easy to miss`. The identifier is mono, secondary text, sentence case; the plain name is the heading |
+| Sheets | Each result section is a numbered sheet: `S-01 Summary`, `S-02 Line items`, `S-03 Architecture`, `S-04 Free path`, `S-05 Watch out for`, `S-06 Easy to miss`. The identifier is mono, secondary text, sentence case; the plain name is the heading. From "The Estimate" on, the sheets are grouped into four chapters (§20.2) and keep their ids and headings |
@@ -138,9 +138,9 @@ Content width is capped at 1440 px. Below 1024 px the input panel stacks above t
-| Sheet | Question it answers | Main element |
-|---|---|---|
-| Title block | Where did this come from and what was assumed? | Ruled strip (section 2) |
-| S-01 Summary | How much per month, and how sure is that? | PKR figure, summary label, composition bar, four key figures, baseline comparison |
-| S-02 Line items | Which services cost what? | Cost table with evidence markers, per-line bars, filters |
-| S-03 Architecture | What runs and how is it connected? | Architecture explorer (section 7) |
-| S-04 Free path | How do I run it for free, and where are the limits? | Free-tier steps with eligibility, region and limits rows |
-| S-05 Watch out for | What can go wrong? | Three risk notes, severity word plus marker, "Fix:" line |
-| S-06 Easy to miss | What is not in the total? | Unknown lines, dropped keys, notes, assumptions, fallback-rate warning |
+| Sheet | Question it answers | Main element | Chapter (§20.2) |
+|---|---|---|---|
+| Title block | Where did this come from and what was assumed? | Ruled strip (section 2) | Report header, before the chapters |
+| S-01 Summary | How much per month, and how sure is that? | PKR figure, summary label, composition bar, four key figures, baseline comparison | Cost |
+| S-02 Line items | Which services cost what? | Cost table with evidence markers, per-line bars, filters | Cost |
+| S-03 Architecture | What runs and how is it connected? | Architecture explorer (section 7) | Architecture |
+| S-04 Free path | How do I run it for free, and where are the limits? | Free-tier steps with eligibility, region and limits rows | Free path |
+| S-05 Watch out for | What can go wrong? | Three risk notes, severity word plus marker, "Fix:" line | Risks and assumptions |
+| S-06 Easy to miss | What is not in the total? | Unknown lines, dropped keys, notes, assumptions, fallback-rate warning | Risks and assumptions |
@@ -367,0 +368,3 @@ Bands: micro-interactions 100 to 180 ms; functional transitions 180 to 300 ms; e
+| Functional (planned, §20.4) | Line-items reorder (`useFlipList`) | After a filter or sort, rows move from their old place to their new one with FLIP: `transform` only, over `slow`, at most 15 rows. The DOM order changes at once, so focus and reading order are right from the first frame | Instant reorder |
+| Functional (planned, §20.4) | Chapter-strip marker | The 2 px `ink` rule appears under the current chapter with an opacity crossfade over `base`; it does not slide | Appears at once |
+| Functional (planned, §20.4) | Reading-progress rule | A 2 px rule under the chapter strip scales with scroll position (CSS scroll-driven animation, `transform: scaleX()`). Optional progressive enhancement (§20.6) | Not shown |
@@ -430,0 +434 @@ Dark `compute` (`#9fb8e6`) is close to `ink` (`#8db4ff`); the shape and word car
+| `font-display` (approved, file not yet added, §20.5) | `"Source Serif 4", "Source Serif 4 Fallback", ui-serif, Georgia, Cambria, "Times New Roman", serif`. PKR figure and chapter titles only. One subsetted WOFF2 with `tnum` and `lnum`, at most 60 kB, `font-display: optional`, one preload, and a metric-tuned `local()` fallback face |
@@ -523,0 +528 @@ Icons: a small hand-authored inline SVG set (about 14 glyphs: category markers,
+| Every width ("The Estimate", §20.3) | The chapter status strip is sticky below the header at every width, and replaces the 1440 px sheet index rail for new work. Chapter sections use `scroll-margin-top` equal to the height of the sticky layers |
@@ -602,0 +608,2 @@ Classes: **Ready** (supported by current architecture and dependencies), **Front
+R2 to R5 were accepted in practice: react-frontend Tasks 7–17 built them and §20 builds on them. This table is kept as the record of the decisions.
+
@@ -617 +624 @@ Classes: **Ready** (supported by current architecture and dependencies), **Front
-13. Bundle check: Mermaid stays lazy and is not loaded on `/`; JS budget recorded against today's 81.9 kB gzip.
+13. Bundle check: Mermaid stays lazy and is not loaded on `/`. The JS entry size is reported, not enforced: last measured 121.67 kB gzip (Vite) / 120.54 kB (Node zlib), 2026-12-10, by `src/test/dist.test.ts`. 81.9 kB was an undocumented pre-redesign figure.
@@ -626 +633,72 @@ Classes: **Ready** (supported by current architecture and dependencies), **Front
-5. Revision wording: resolved 2026-12-01 as "At 20,000 users · Revision 3" (baseline: "At 5,000 users (baseline)").
\ No newline at end of file
+5. Revision wording: resolved 2026-12-01 as "At 20,000 users · Revision 3" (baseline: "At 5,000 users (baseline)").
+
+## 20. The Estimate (next direction, approved 2026-12-11, not yet built)
+
+Source: `docs/design/redesign/BRAINSTORM-01.md`, `BRAINSTORM-02.md` and the redesign-foundations spec. Steering: `.kiro/steering/frontend-design.md`. The tokens of §10 stay; §20 changes composition, not palette.
+
+### 20.1 Direction and the known-cost-only state
+
+The report reads like a printed quotation: one dominant PKR figure, ruled rows and whitespace instead of bordered boxes. A result is partial whenever any usage item lacks a verified price, and that is the normal case today. The Cost hero therefore treats "known cost only" as a first-class state:
+- the figure, what it covers and what it leaves out are stated together;
+- unknown is a word in the amount column, on a dashed rule, and never looks like zero;
+- the wording rules of §4 and `frontend-design.md` apply unchanged, and no browser arithmetic is added.
+
+### 20.2 Chapters
+
+One report route holds four chapters, in this order, after the report header (title block, attribution, notices):
+
+| Chapter | Sheets |
+|---|---|
+| Cost | S-01 Summary, S-02 Line items |
+| Architecture | S-03 Architecture |
+| Free path | S-04 Free path |
+| Risks and assumptions | S-05 Watch out for, S-06 Easy to miss |
+
+Every chapter stays rendered, for print and shared selection. The sheets keep their ids, headings and behaviour (§6–§8).
+
+### 20.3 Chapter status strip
+
+The pattern:
+- a sticky strip at every width;
+- in-page navigation (`<nav>` with links and `aria-current`), not a tablist;
+- the current chapter marked with the 2 px `ink` rule;
+- it never writes the URL hash, which is reserved for `#select=` (§8.5).
+
+The status words, the state before any result exists, and focus and scrolling behaviour are defined in `.kiro/steering/frontend-design.md` (Chapter bar), which is the authority.
+
+### 20.4 Motion moments and planned test changes
+
+The three planned moments are in §9.3. None needs a library: they use the helpers in `frontend/src/lib/animate.ts` and the tokens in `frontend/src/lib/motion.ts`.
+
+Each change to `frontend/src/lib/motion.audit.test.ts` lands **with the stage that builds its hook**, not before. The assessment below is against the audit as it is today:
+- its `ALLOW` object holds `Map<file, count>` entries (`strokeDashoffset`, `infinite`, `lowOpacity`), plus `expressiveUse`;
+- its translate rule flags only **literal** pixel values above 8, because `clean()` replaces template parts;
+- its opacity rule counts any `{…}` block with `opacity` below 0.6, CSS included.
+
+| Hook | Applied by | Change to the audit | Deliberate-violation coverage |
+|---|---|---|---|
+| `useFlipList` | The Cost chapter stage | **None.** Run-time distances (`` `translateY(${dy}px)` ``) are not literals, so the existing rule allows them. The existing test "does not flag … data-driven movement" already covers this | Existing case "large literal translate" (`translateY(16px)`) |
+| Chapter-strip marker | The chapter-bar stage | **None,** if it is a class-based opacity transition (a `transition-[opacity]` class with the `base` token), so no keyframe or CSS rule is written with opacity below 0.6. A WAAPI keyframe from opacity 0 would need a `lowOpacity` entry instead, and is not planned | Existing cases "entrance below 0.6" and "unknown transition property" |
+| Reading-progress rule | The chapter-bar stage | **A new rule, not an exception.** Today nothing checks `animation-timeline`. Add an `ALLOW` entry in the existing `Map<file, count>` form (indicative name `scrollTimeline: new Map([["styles/index.css", 1]])`), plus a scanner that counts `animation-timeline` uses per file and requires each one to sit inside `@media (prefers-reduced-motion: no-preference)` and `@supports (animation-timeline: scroll())`. Its `@keyframes` animate only `transform`, which the existing keyframe-property rule already enforces | New cases: a use outside the media query fails, a use in another file fails, and a second use in `index.css` fails |
+
+### 20.5 Display font
+
+Source Serif 4 (Adobe, SIL OFL 1.1), for the PKR figure and chapter titles only. The rules are in `frontend-design.md`, and the approval is in `tech-stack.md` ("Approved assets"). The approval is **conditional** on the measurement recorded in the redesign-foundations spec (`design.md` §11). The file is not yet added.
+
+### 20.6 Scroll-driven animation support (checked 2026-12-11)
+
+| Browser | `animation-timeline` with `scroll()` / `view()` |
+|---|---|
+| Chrome, Edge | 115 and later |
+| Firefox | 159 and later (released 2026-10-27, on by default) |
+| Safari, macOS and iOS | 26.0 and later |
+| Samsung Internet | 23 and later |
+| Opera Mini, UC Browser, KaiOS | Not supported or unknown |
+
+Sources:
+- caniuse, https://caniuse.com/mdn-css_properties_animation-timeline;
+- web.dev, "New to the web platform in October", https://web.dev/blog/web-platform-10-2026, which calls the feature Baseline Newly available from Firefox 159.
+
+Older browser versions still in use lack it.
+
+The reading-progress rule is therefore **optional progressive enhancement**. It shows reading position only; no information or function depends on it. Without support, or under reduced motion, it is not shown and nothing else changes. The strip's `aria-current`, driven by IntersectionObserver, is the real position indicator.
\ No newline at end of file
```

### 6. Revisions to `docs/design/RESOURCE-MAP.md`

```diff
-The approved design allows transitions of 150 ms or less, no decorative motion, and none under `prefers-reduced-motion`. CSS covers that today. Choose a library only after the new design direction is approved, and measure the bundle (currently 81.9 kB gzip JS).
+Motion follows the bands in `DESIGN-SYSTEM.md` §9 (micro 100–180 ms, functional 180–300 ms, expressive about 300–500 ms, one-shot), with every duration 0 under `prefers-reduced-motion`. The project's own WAAPI and CSS helpers cover the planned motion. No animation library is approved; any addition passes the adoption gate in `.kiro/steering/tech-stack.md`. The last measured entry bundle is 121.67 kB gzip (Vite) / 120.54 kB (Node zlib), 2026-12-10, from `src/test/dist.test.ts`.
```

A new section "Approved assets" lists Source Serif 4: Adobe, https://github.com/adobe-fonts/source-serif, SIL OFL 1.1, display use only, file not yet added, measurement in the redesign-foundations design. The Authority order's item 2 replaces `.kiro/steering/design.md` (Streamlit only) with "`.kiro/steering/frontend-design.md` and the tokens in `frontend/src/styles/index.css` (the Streamlit palette in `design.md` governs `app.py` only)".

### 7. `docs/design/DESIGN-DIRECTIONS.md` and `README.md`

```diff
-Status: proposal for review, 2026-12-01. Nothing here is implemented or approved. No frontend file, token or dependency was changed. Task 7C starts only after a direction is chosen.
+Status: decision record, 2026-12-01. Direction A was chosen and built (react-frontend Tasks 7–17). Its motion limits in §8 were superseded by `DESIGN-SYSTEM.md` §9, and the next direction, "The Estimate", is in `DESIGN-SYSTEM.md` §20.
```

```diff
-A FastAPI backend in `backend/` serves the same core over JSON, for the future React frontend. It reaches the core only through `gemini_service`, so prices, rates and Gemini calls work exactly as in the Streamlit app. The Streamlit app is unchanged.
+A FastAPI backend in `backend/` serves the same core over JSON, for the React web app in `frontend/`. It reaches the core only through `gemini_service`, so prices, rates and Gemini calls work exactly as in the Streamlit app. The Streamlit app is unchanged.
```

**Applied 2026-12-11 in Tasks 3.2–3.4,** as approved by the Maintainer. The RESOURCE-MAP "Approved assets" section also states that no library in the map is approved, and marks Source Serif 4 as conditional, matching `tech-stack.md`. `git diff -U0`:

```diff
# README.md
@@ -106 +106 @@ GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite
-A FastAPI backend in `backend/` serves the same core over JSON, for the future React frontend. It reaches the core only through `gemini_service`, so prices, rates and Gemini calls work exactly as in the Streamlit app. The Streamlit app is unchanged.
+A FastAPI backend in `backend/` serves the same core over JSON, for the React web app in `frontend/`. It reaches the core only through `gemini_service`, so prices, rates and Gemini calls work exactly as in the Streamlit app. The Streamlit app is unchanged.
# docs/design/DESIGN-DIRECTIONS.md
@@ -3 +3 @@
-Status: proposal for review, 2026-12-01. Nothing here is implemented or approved. No frontend file, token or dependency was changed. Task 7C starts only after a direction is chosen.
+Status: decision record, 2026-12-01. Direction A was chosen and built (react-frontend Tasks 7–17). Its motion limits in §8 were superseded by `DESIGN-SYSTEM.md` §9, and the next direction, "The Estimate", is in `DESIGN-SYSTEM.md` §20.
# docs/design/RESOURCE-MAP.md
@@ -8 +8 @@ Checked 2026-11-30 (Task 7A audit, Task 7A.2 install). Licences were read from e
-2. The approved Spec2Cloud design system (`.kiro/steering/frontend-design.md`, `.kiro/steering/design.md`, the tokens in `frontend/src/styles/index.css`).
+2. The approved Spec2Cloud design system: `.kiro/steering/frontend-design.md` and the tokens in `frontend/src/styles/index.css`. The Streamlit palette in `.kiro/steering/design.md` governs `app.py` only.
@@ -50 +50 @@ Every one ships as copy-paste source or a shadcn registry. Copying a component b
-The approved design allows transitions of 150 ms or less, no decorative motion, and none under `prefers-reduced-motion`. CSS covers that today. Choose a library only after the new design direction is approved, and measure the bundle (currently 81.9 kB gzip JS).
+Motion follows the bands in `DESIGN-SYSTEM.md` §9 (micro 100–180 ms, functional 180–300 ms, expressive about 300–500 ms, one-shot), with every duration 0 under `prefers-reduced-motion`. The project's own WAAPI and CSS helpers cover the planned motion. No animation library is approved; any addition passes the adoption gate in `.kiro/steering/tech-stack.md`. The last measured entry bundle is 121.67 kB gzip (Vite) / 120.54 kB (Node zlib), 2026-12-10, from `src/test/dist.test.ts`.
@@ -59,0 +60,8 @@ GSAP's licence forbids use in tools that compete with Webflow's visual animation
+## Approved assets
+
+No library in this map is approved for installation. Assets are approved separately from packages, in `.kiro/steering/tech-stack.md` ("Approved assets").
+
+| Asset | Source | Licence | Use | Status |
+|---|---|---|---|---|
+| Source Serif 4 | Adobe, https://github.com/adobe-fonts/source-serif | SIL OFL 1.1 | Display only: PKR figure and chapter titles. Rules in `frontend-design.md` | Approved 2026-12-11, **conditional** on the measurement in the redesign-foundations spec (`design.md` §11). File not yet added |
+
```

### 8. Test policy: `frontend/src/styles/tokens.test.ts`

The single line `expect(css).not.toMatch(/@font-face/i);` (line 201) is replaced by a call to a pure checker. The other four lines of that test, and the "uses system font stacks only" test, are unchanged (Requirement 7.5). The test is renamed from "contains no gradient, backdrop filter or web-font download" to "contains no gradient, backdrop filter or remote font, and only the approved display family". The checkpoint lists the rename.

The checker allows two kinds of `@font-face`, and nothing else:
- **The approved face.** Family `Source Serif 4`, `url()` sources only, each a same-origin path to a `.woff2` file, `format("woff2")` if a format is given, and `font-display: optional`.
- **Metric-tuned fallback faces.** Family `Source Serif 4 Fallback` or `Source Serif 4 Fallback <name>`, `local()` sources only, and no `url()`. The overrides `size-adjust`, `ascent-override`, `descent-override` and `line-gap-override` are allowed.

```ts
/** The one approved self-hosted display family (frontend-design.md). */
const APPROVED_FONT_FAMILY = "Source Serif 4";
/** Metric-tuned fallback faces for it: local() sources only. */
const FALLBACK_FAMILY = /^Source Serif 4 Fallback(?: [A-Za-z][A-Za-z ]*)?$/;

/** Every reason the stylesheet's @font-face rules break the font rule; empty when it is fine. */
function fontFaceProblems(css: string): string[] {
  const problems: string[] = [];
  for (const [, body = ""] of css.matchAll(/@font-face\s*\{([^}]*)\}/gi)) {
    const family = /font-family\s*:\s*(["']?)([^;"']+)\1\s*;/i.exec(body)?.[2]?.trim() ?? "missing";
    const src = /src\s*:\s*([^;]+);/i.exec(body)?.[1] ?? "";
    const urls = [...src.matchAll(/url\(\s*(["']?)([^"')]+)\1\s*\)/gi)].map((m) => m[2] ?? "");
    const locals = [...src.matchAll(/local\(/gi)].length;
    if (FALLBACK_FAMILY.test(family)) {
      if (urls.length > 0) problems.push(`${family}: fallback face loads a file`);
      if (locals === 0) problems.push(`${family}: fallback face has no local() source`);
      continue;
    }
    if (family !== APPROVED_FONT_FAMILY) {
      problems.push(`family ${family}`);
      continue;
    }
    if (urls.length === 0) problems.push(`${family}: no url()`);
    if (locals > 0) problems.push(`${family}: local() in the approved face`);
    for (const url of urls) {
      if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(url)) problems.push(`${family}: remote or data src ${url}`);
      if (!/\.woff2(?:[?#].*)?$/i.test(url)) problems.push(`${family}: not woff2 ${url}`);
    }
    for (const [, format = ""] of src.matchAll(/format\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
      if (format.toLowerCase() !== "woff2") problems.push(`${family}: format ${format}`);
    }
    const display = /font-display\s*:\s*([a-z-]+)/i.exec(body)?.[1]?.toLowerCase();
    if (display !== "optional") problems.push(`${family}: font-display ${display ?? "missing"}`);
  }
  return problems;
}
```

The test becomes `expect(fontFaceProblems(css)).toEqual([]);`. It passes today, because the stylesheet has no `@font-face` (Requirement 7.6).

A new `describe` block proves the checker **accepts** valid input as well as rejecting invalid input.

**Positive cases** (each must return `[]`):

| Case | Input |
|---|---|
| P1: the complete approved face, as it will ship | `@font-face { font-family: "Source Serif 4"; font-style: normal; font-weight: 600; font-display: optional; src: url("/fonts/source-serif-4-600-latin.woff2") format("woff2"); unicode-range: U+0000-00FF, U+2013-2014, U+2019; }` |
| P2: the approved face plus its fallback face | P1, followed by `@font-face { font-family: "Source Serif 4 Fallback"; src: local("Georgia"), local("Noto Serif"); size-adjust: 104%; ascent-override: 92%; descent-override: 26%; line-gap-override: 0%; }`. The override values are placeholders; the real ones come from the Font_Measurement |
| P3: a relative path and no `format()` | `@font-face { font-family: 'Source Serif 4'; font-display: optional; src: url(./fonts/a.woff2); }` |
| P4: a second, named fallback face | `@font-face { font-family: "Source Serif 4 Fallback Noto"; src: local("Noto Serif"); size-adjust: 101%; }` |
| P5: no `@font-face` at all (today's stylesheet) | the real `index.css` |

**Negative cases** (each must return exactly the problems listed):

| Case | Expected problems |
|---|---|
| N1: `font-family: "Inter"` with a valid source | `family Inter` |
| N2: approved face, `url(https://fonts.gstatic.com/x.woff2)` | `remote or data src …` |
| N3: approved face, `url(//cdn.example.com/x.woff2)` | `remote or data src …` |
| N4: approved face, `url(data:font/woff2;base64,AAAA)` | `remote or data src …` and `not woff2 …` |
| N5: approved face, `url(/fonts/a.woff) format("woff")` | `not woff2 …` and `format woff` |
| N6: approved face with `font-display: swap` | `font-display swap` |
| N7: approved face with no `font-display` | `font-display missing` |
| N8: fallback face with `url(/fonts/x.woff2)` | `fallback face loads a file` and `fallback face has no local() source` |
| N9: two blocks, P1 then N1 | only the N1 problem, so a valid block before an invalid one doesn't mask it |

A `data:` URL is rejected because the rule requires one measured file on the app's origin, not an inlined copy.

**Implementation note (Task 4.1, 2026-12-11).** The `src` regex in the code above, `/src\s*:\s*([^;]+);/i`, is wrong for `data:` URLs.
- A data URL contains `;` (`data:font/woff2;base64,…`), so the match stopped at `url("data:font/woff2`.
- No `url()` was found, and case N4 reported `no url()` instead of the two expected problems.
- A Node check confirmed the cut-off capture.

The implemented checker uses `/src\s*:\s*((?:url\([^)]*\)|[^;])+)/i`, which consumes each `url(...)` whole before stopping at `;`. N4 now reports exactly "remote or data src" and "not woff2". The rest of the checker is as written above.

**Planned, not in Stage 0:** the single-preload rule (`index.html` has exactly one `<link rel="preload" as="font" type="font/woff2" crossorigin>`, pointing at the approved file) is checked by the stage that adds the file. That stage extends `src/test/security.test.ts`, which already reads `index.html`. That file is not a Named_Test here.

### 9. Test policy: `frontend/src/test/dist.test.ts`

Line 165 gains a failure message only. The list (line 32) is unchanged.

```diff
-    expect(deps).toEqual(APPROVED_DEPENDENCIES);
+    expect(deps, "A runtime dependency changed without passing the adoption gate (.kiro/steering/tech-stack.md, 'Dependency adoption gate')").toEqual(APPROVED_DEPENDENCIES);
```

The size report stays report-only (Requirement 9.3). These checks run only with `S2C_CHECK_DIST=1` after a build, as today.

### 10. Scroll-driven animation support (Requirement 10)

Checked 2026-12-11. This is the text for DESIGN-SYSTEM §20.6.

| Browser | `animation-timeline` with `scroll()` / `view()` | Source |
|---|---|---|
| Chrome and Edge | from 115 | caniuse, https://caniuse.com/mdn-css_properties_animation-timeline |
| Firefox | from 159 (released 2026-10-27, enabled by default) | caniuse (same page); web.dev, "New to the web platform in October", https://web.dev/blog/web-platform-10-2026 |
| Safari (macOS and iOS) | from 26.0 | caniuse (same page) |
| Samsung Internet | from 23 | caniuse (same page) |
| Opera Mini, UC Browser, KaiOS | not supported or unknown | caniuse (same page) |

web.dev reports the feature as **Baseline Newly available** from Firefox 159. "Newly available" means older versions still in use, including Firefox 158 and earlier, Safari 18 and earlier, and older Android browsers, do not support it. Budget phones common among the product's users may run older versions.

**Conclusion:**
- The Reading_Progress_Rule is **optional progressive enhancement**. It shows reading position only, and no information or function depends on it.
- In browsers without support, and under `prefers-reduced-motion: reduce`, it is not shown and nothing else changes.
- The chapter strip's `aria-current` marker, driven by IntersectionObserver, is the real position indicator.
- The rule is written inside `@supports (animation-timeline: scroll())` and `@media (prefers-reduced-motion: no-preference)`.

### 11. Font_Measurement (Requirement 4.8–4.12)

**Status: passed 2026-12-11** (second run, by the maintainer). The subset's own `GSUB` feature list contains `tnum` and `lnum`, the file is 13,008 bytes, and the Georgia fallback metrics are computed. A first run the same day failed; it is kept under "History" below. The table records the method actually used; the planned method below is kept for reference.

Planned method, entirely in a Scratch_Folder `%TEMP%\s2c-font`, deleted afterwards:

1. Download the Source Serif 4 release (variable TTF or OTF) from https://github.com/adobe-fonts/source-serif, and record its version and licence file.
2. Create a Python virtual environment in the Scratch_Folder and install `fonttools` and `brotli` there. Nothing is installed globally or in the repository.
3. Subset with `pyftsubset`:
   - `--unicodes` = Basic Latin plus `U+00A0 U+2013 U+2014 U+2019`;
   - `--layout-features="kern,tnum,lnum"`;
   - `--flavor=woff2`.

   Make two candidates: (a) the static Semibold (600), and (b) the variable roman instanced to the 400–700 weight range.
4. Read the feature list from each output file with `fontTools.ttLib` (`GSUB` `FeatureList` tags). Record whether `tnum` and `lnum` are present.
5. Record the size in bytes of each WOFF2 with those features included, against the 60 kB budget.

If a feature is missing or a candidate is over 60 kB, the record says so. The rule's budget and required features are not changed to fit (Requirement 4.12).

6. Compute the fallback metric overrides from the subset's own metrics (`head.unitsPerEm`, `OS/2` `sTypoAscender`, `sTypoDescender`, `sTypoLineGap` and the average advance width of the digits and "Rs."), against Georgia and against Noto Serif. Record `size-adjust`, `ascent-override`, `descent-override` and `line-gap-override` for each.

| Field | Value | Verified when |
|---|---|---|
| Source version and licence | Release `4.005R` ("Fonts version 4.005 (OTF, TTF, WOFF, WOFF2, Variable)", published 2023-01-20). Release assets: `source-serif-4.005_Desktop.zip`, `source-serif-4.005_WOFF.zip`, `source-serif-4.005_WOFF2.zip`. Used `source-serif-4.005_Desktop.zip` (17,634,695 bytes). Licence file `LICENSE.md`: SIL Open Font License 1.1, Reserved Font Name "Source". Source file `TTF/SourceSerif4Display-Semibold.ttf`, `head.fontRevision` 4.005 | Task 5, 2026-12-11 |
| Subset ranges and features kept | `U+0020-007E, U+00A0, U+2013, U+2014, U+2018, U+2019, U+201C, U+201D, U+2212`. Requested layout features `kern, liga, tnum, lnum, pnum, onum`, so the subset keeps the alternate digits (`*.lf`, `*.tosf`) that `tnum` and `lnum` substitute. No hinting. Only candidate (a) (static Display Semibold) was made; candidate (b) (variable 400–700) was not, by the maintainer's Task 5 instruction | Task 5 (second run) |
| `tnum` present / `lnum` present (read from the subset's `GSUB` feature list) | **Yes / Yes.** The subset's own `GSUB` feature list is `['liga', 'lnum', 'onum', 'pnum', 'tnum']` | Task 5 (second run) |
| WOFF2 size in bytes, candidate (a) / (b), with `tnum` and `lnum` | (a) 13,008 bytes (12.7 KiB), with `tnum` and `lnum`. (b) not made | Task 5 (second run) |
| Within 60 kB | Yes (13,008 < 60,000) | Task 5 (second run) |
| `font-display` value | `optional` (decided in this design) | Checked by `tokens.test.ts` when the face is added |
| Fallback overrides against Georgia: `size-adjust`, `ascent-override`, `descent-override`, `line-gap-override` | Georgia 5.590: unitsPerEm 2048; hhea ascent 1878, descent −449, lineGap 0; OS/2 `USE_TYPO_METRICS` not set. Source Serif 4 subset: unitsPerEm 1000; hhea 1036 / −335 / 0 (OS/2 typo and win metrics equal); `USE_TYPO_METRICS` not set. Advance of "0123456789": Source Serif 4 4,880 (4.8800 em), Georgia 11,218 (5.4775 em). Advance of "Cost Architecture Free path Risks and assumptions": 21,042 (21.0420 em) and 46,180 (22.5488 em). **Digits basis (PKR figure):** `size-adjust` 89.09%, `ascent-override` 116.29%, `descent-override` 37.60%, `line-gap-override` 0%. **Titles basis (chapter titles):** 93.32%, 111.02%, 35.90%, 0% | Task 5 |
| Fallback overrides against Noto Serif (same four), and whether a second fallback face is needed | **Not measured; computed only if a Noto face is added.** This is not a failure. Noto Serif is not installed on the measuring machine (no `NotoSerif*` in `C:\Windows\Fonts` or `%LOCALAPPDATA%\Microsoft\Windows\Fonts`), and no values were estimated | Task 5 |
| Residual layout shift of the PKR figure, fallback compared with the real font | Pending | Verified when the file is added (needs the rendered app; Playwright layout check) |
| Exactly one preload, for this file, with `as="font"`, `type="font/woff2"` and `crossorigin` | Pending | Verified when the file is added (`security.test.ts` extension) |
| Date and commands | 2026-12-11, second run by the maintainer in a scratch folder outside the repository, deleted afterwards. Same release (`4.005R`) and source file. Features read from `GSUB.FeatureList.FeatureRecord[].FeatureTag` of the output file. Regeneration command for Stage 1 below | Task 5 (second run) |

**Regeneration command (Stage 1),** run on `TTF/SourceSerif4Display-Semibold.ttf` from `source-serif-4.005_Desktop.zip`, release `4.005R`:

```
pyftsubset SourceSerif4Display-Semibold.ttf --unicodes="U+0020-007E,U+00A0,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2212" --layout-features="kern,liga,tnum,lnum,pnum,onum" --no-hinting --flavor=woff2 --output-file=source-serif-4-600-latin.woff2
```

Expected result: `GSUB` features `['liga', 'lnum', 'onum', 'pnum', 'tnum']`, 13,008 bytes.

**History: first run, 2026-12-11 (failed).** Run by the agent in `%TEMP%\s2c-font` (venv, fonttools 4.69.1, brotli), release list from `https://api.github.com/repos/adobe-fonts/source-serif/releases/latest`, same source file and ranges, with `--layout-features="kern,liga,tnum,lnum"`.
- Result: 10,612 bytes (10.36 KiB); `GSUB` kept only `liga` (`GPOS` kept `kern`); `tnum` and `lnum` absent. All requested code points present, none extra.
- Cause, read from the source font: the default digits `zero`–`nine` are already lining and tabular (each 488 units). The source's `tnum` lookup maps only `*.lf` to the defaults, and `lnum` maps only `*.tosf` to the defaults. Those alternates are reachable only through `pnum` and `onum`, which were not kept, so pyftsubset pruned the empty `tnum` and `lnum` lookups.
- The fix was in the subset command (keep `pnum` and `onum`), not in the rule. No font rule was changed. The Georgia metrics in the table come from this run's subset; the maintainer confirmed they stand for the second run.

**Override formulas** (per-em widths, so different unitsPerEm cancel; ascent, descent and gap from `hhea`, the metrics the browser uses when `USE_TYPO_METRICS` is not set; for Source Serif 4 the win metrics match them):
- `size-adjust = (W_ss4 / upm_ss4) / (W_fb / upm_fb)`, where W is the summed advance of the basis string;
- `ascent-override = (hhea.ascent_ss4 / upm_ss4) / size-adjust`;
- `descent-override = (|hhea.descent_ss4| / upm_ss4) / size-adjust`;
- `line-gap-override = (hhea.lineGap_ss4 / upm_ss4) / size-adjust`.

Example (digits, Georgia): (4880/1000) / (11218/2048) = 4.8800 / 5.4775 = 0.8909; 1.036 / 0.8909 = 1.1629; 0.335 / 0.8909 = 0.3760.

**Outcome.** The Font_Measurement passed: `tnum` and `lnum` are in the subset's own feature list, the file is under 60 kB with them, and the Georgia fallback metrics are computed. The Source Serif 4 row in `tech-stack.md` stays, still conditional on the two Stage 1 checks below. No font rule is changed.

**Stage 1 checks (before and when the file is added):**
1. Set `font-variant-numeric: lining-nums tabular-nums` on the PKR figure explicitly. The font's default digits are already lining and tabular, so the figure must not rely on that default.
2. Before the file is added, check the SIL OFL 1.1 Reserved Font Name ("Source") and modified-version terms for a web subset served under the original family name, and record the conclusion.

## Data Models

There are no runtime data models. The only structured data added is test-side:
- **`APPROVED_FONT_FAMILY: string`** and **`FALLBACK_FAMILY: RegExp`** in `tokens.test.ts`;
- **`fontFaceProblems(css: string): string[]`**, which returns one string per violation and is empty when the stylesheet complies;
- **the Planned_Test_Change entries** in the existing `ALLOW` map shape of `motion.audit.test.ts` (`Map<file, maxCount>`). They are recorded in DESIGN-SYSTEM §20.4 and not applied.

## Correctness Properties

None. Stage 0 changes documents, steering and two test files. It has no universal input-to-output behaviour that property-based tests could check. The font checker is verified with the example and boundary cases in §8 (see Testing Strategy).

## Error Handling

| Situation | Handling |
|---|---|
| The Maintainer rejects a Proposal_Diff | That file stays unchanged; the task records the rejection |
| The font download or `fonttools` install fails in the Scratch_Folder | Record the failure in §11 with the error. Stage 0 still completes; the font rule stands, and the file can't be added until measured |
| A feature is missing or a subset is over 60 kB | Record it truthfully; don't change the rule (Requirement 4.12) |
| A changed test fails | Stop. Fix only the checker or the test case, never the assertion's intent. Report it |
| `git diff --stat` shows a file outside the allowed set | Stop and report before the checkpoint passes |

## Testing Strategy

Property-based testing is **not appropriate** here. Stage 0 is documentation and configuration-style test policy, with no input-to-output function worth generalising. The one new function, `fontFaceProblems`, is a small parser over a fixed rule set; example cases covering each rule and its boundaries are clearer than generated input.

| Check | How |
|---|---|
| Font policy | The positive cases P1–P5 (valid input accepted) and the negative cases N1–N9 (each rule fires) in §8, plus the real stylesheet passing |
| Dependency policy | `dist.test.ts` with `S2C_CHECK_DIST=1` after a build: still 6 tests, still passing, the message visible only on failure |
| No behaviour change | typecheck, lint, full Vitest (equal to the baseline plus only the new font cases) and the full default Playwright suite (156 in 11 files), each run alone |
| Scope | `git diff --stat` and `git status --short`, compared with the allowed file list |
| Motion audit unchanged | `git diff --stat -- frontend/src/lib/motion.audit.test.ts` is empty, and its 34 cases pass |

**Expected Vitest count:**
- 2,381 passed and 1 skipped without the flag, plus 14 new font cases (P1–P5, N1–N9), with the renamed test counted once as before;
- 2,387 plus the same additions with `S2C_CHECK_DIST=1`.

The exact count is reported at the checkpoint.
