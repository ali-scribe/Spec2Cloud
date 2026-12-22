# Implementation Plan: redesign-shell-and-cost

## Overview

Stages 2 and 3: Brand in the header, four chapters, the chapter strip, the Cost statement, the smooth line-items reorder, and chapter titles in Estimate Serif. Order: pure data modules first, then structure, then the strip, then the statement, then motion, then fonts, then tests/docs, then the checkpoint. Every diff to a steering file, document or existing test is shown and approved before it is applied; every task runs only the test files it changes or adds, alone; nothing is committed.

## Tasks

- [x] 1. Brand in the header
  - [x] 1.1 Replace the header wordmark text with `<Brand />` inside the existing link (design §1); change nothing else in `Header.tsx` or `Brand.tsx`
    - Run `npx vitest run src/components/layout/Header.test.tsx` alone; add a case in the same run asserting the link keeps the name "Spec2Cloud", `href="/"`, and that the banner holds no heading (show the test diff first).
    - _Requirements: 1.1–1.5, 12.1_

- [x] 2. Chapter data module
  - [x] 2.1 Create `components/results/chapters.ts` (`CHAPTERS`, `chapterDomId`, `chapterOf`, `chapterStatuses`, `NO_RESULT_STATUS`, moved plural helper) per design §2; `sheets.ts` imports the helper so the rail keeps its words
    - Run `npx vitest run src/components/layout/SheetIndexRail.test.tsx` alone (unchanged expectations) and the new `src/components/results/chapters.test.ts` alone (chapter partition and order for all captured audits, status words from view fields only, no-result statuses). Show the new file before adding it.
    - _Requirements: 2.1–2.2, 4.1–4.6, 4.9, 12.3_

- [x] 3. Chapter sections and heading levels
  - [x] 3.1 Create `components/results/Chapter.tsx` (section, `data-chapter`, `tabIndex=-1`, level-2 `data-chapter-heading` title); group the six sheets into four `Chapter` wrappers in `ResultsWorkspace`, strip placement unchanged relative to title block, notices, error and reprice notes
    - _Requirements: 2.1–2.4, 2.9–2.12_
  - [x] 3.2 Change `Sheet`'s heading to `<h3>`, add the `flat` prop, and mark S-01/S-02 `flat`; step the inner sheet headings (`SheetFreePath`, `SheetRisks`, `ComponentList`, `ComponentDetailPanel`, `DiagramExplorer`, `CompositionBar`) one level deeper
    - _Requirements: 2.5–2.8, 8.1–8.2_
  - [x] 3.3 Show the diffs re-pointing `ResultsWorkspace.test.tsx`, `ReportSheets.test.tsx`, `DiagramExplorer.test.tsx`, `ComponentList`/`ComponentDetailPanel` tests and `CompositionBar.test.tsx` to the new levels and chapter ancestry (no assertion deleted or weakened); apply after approval, then run each changed file alone
    - Also update `src/pages/PlannerPage.test.tsx` region-name expectations only where a level changed (same diff).
    - _Requirements: 2.5–2.8, 12.1, 12.2, 12.5_

- [x] 4. Chapter strip
  - [x] 4.1 Create `components/results/ChapterStrip.tsx` (nav, links with "Name: status" accessible names, plain-text no-result state, `aria-current`, class-based marker with `transition-[opacity]` and the base duration, sticky bar with `--s2c-strip-h` via ResizeObserver, exported `useCurrentChapter`) per design §4; render it in `ResultsWorkspace` above the chapters whenever a result exists, and in `PlannerPage` above the empty/loading title block otherwise
    - _Requirements: 3.1–3.11, 4.6–4.7, 5.1–5.5, 5.7_
  - [x] 4.2 Add the scroll rules and the strip-height consumption to `styles/index.css` (design §7), removing the now-redundant `scroll-mt-4` classes from `Sheet` and the S-02 rows
    - _Requirements: 5.8–5.9_
  - [x] 4.3 Show the diff updating `tokens.test.ts` with the scroll-rules case (margin for chapters, sheets and rows; padding for `html`); apply after approval, then run it alone
    - _Requirements: 5.8–5.9, 12.1_
  - [x] 4.4 Add `components/results/ChapterStrip.test.tsx` and `Chapter.test.tsx` (links and their names, plain-text state with "No result yet" and no digit, exactly one `aria-current`, no `tablist`/`tab` roles, activation focuses the chapter and writes no hash, instant scroll under reduced motion, marker classes) and show both files before adding them; run each alone, plus `src/pages/PlannerPage.test.tsx` re-run for the pre-result strip text
    - _Requirements: 3.1–3.11, 4.6, 5.1–5.6, 12.3_

- [x] 5. The statement
  - [x] 5.1 Create `components/results/statement.ts` (`LedgerRow`, `buildLedger`) per design §5; no money arithmetic, amounts restated from `CostView` strings only
    - Run the new `src/components/results/statement.test.ts` alone (partition of pricing keys per captured audit, one group per key, amounts are the restated `costs.pkr` / "within allowance" / "unknown", Not-priced row exactly when `has_unknown`). Show the file first.
    - _Requirements: 7.1–7.8, 12.3_
  - [x] 5.2 Rebuild `SheetSummary` as the statement: evidence state (Badge "Partial"/"Complete" plus "{priced} of {total} services priced"), the figure paragraph now styled from CSS, ledger `dl` with `data-ledger-row`/`data-amount` and the dashed rule on the unknown amount, key figures as ruled rows, `BulletGraph` and `CompositionBar` unchanged, `Sheet id="S-01" flat`; `SheetLineItems` moves into `Sheet id="S-02" flat` with `data-flip-id` on its row pairs and a keyed local `RowPair` component
    - _Requirements: 6.1–6.13, 7.9–7.10, 8.1–8.7_
  - [x] 5.3 Show the diffs re-pointing `SheetSummary`-related assertions in `ResultsWorkspace.test.tsx` and `PlannerPage.test.tsx` (dimming, `aria-busy`, figure and notice attributes kept; ledger assertions added); apply after approval, then run each alone
    - _Requirements: 6.5–6.12, 12.1, 12.2, 12.5_

- [x] 6. Smooth reorder
  - [x] 6.1 Add `useFlipList` to `lib/animate.ts` (design §6): cells-of-row animation, `MAX_FLIP_ITEMS` cap, `slow` token, standard easing, cancellation on newer passes and unmount, reduced-motion refusal through `play()`
    - _Requirements: 9.1–9.6, 9.8, 9.11–9.12_
  - [x] 6.2 Wire the hook into `SheetLineItems` with the ordered `pricing_key` list; keep filters, sorting, `aria-sort` and DOM order changing at once
    - _Requirements: 9.1, 9.7, 9.9–9.10_
  - [x] 6.3 Add `lib/useFlipList.test.ts` (animates only moved ids, animates a row and its open details together, cap over 15 animates none, reduced motion animates none, unmount cancels, node identity across reorders) and extend `SheetLineItems.test.tsx` with the sort-stability case (expansion and selection stay with their key; a sort opens or selects no different line); show both diffs before applying, then run each alone, plus `src/lib/motion.audit.test.ts` unchanged and alone
    - _Requirements: 9.3–9.6, 9.9–9.15, 12.3_

- [x] 7. Chapter titles and the figure rule in CSS
  - [x] 7.1 Add the Titles fallback face, `--font-display-title`, the `[data-chapter-heading]` rule and the `[data-figure="pkr"]` size block with its 640 px step-down and `overflow-wrap` to `styles/index.css` (design §7); take the `text-figure`/`text-display` classes off the figure paragraph
    - _Requirements: 10.1–10.7, 15.1–15.3_
  - [x] 7.2 Show the diff updating `tokens.test.ts` (three faces, titles stack, two one-use cases by named selector, chapter-heading rule case, figure size pair and media query, fallback-face coverage for the titles face); apply after approval, then run it alone
    - _Requirements: 10.8, 12.1, 12.2, 15.4_

- [ ] 8. Steering and document diffs
  - [ ] 8.1 Show the `frontend-design.md` diff (titles fallback line and token, one strip status line) and the `DESIGN-SYSTEM.md` diff (§9.3 rows, §10 token row, §20 status); apply after approval; `tech-stack.md` unchanged
    - _Requirements: 11.1–11.5_

- [ ] 9. End-to-end cases
  - [ ] 9.1 Show the diffs for `tests/e2e/results.spec.ts` (chapter heading order at level 2, sheet headings at level 3, ledger "unknown" word, 360 px figure with the longest captured amount), `demo.spec.ts`, `a11y.spec.ts` and `motion.spec.ts` (strip landmark and marker settle, reorder leaves nothing running) and any `selection.spec.ts`/keyboard case whose region name or level changed; apply after approval. Do not run Playwright here
    - _Requirements: 12.4, 13.1–13.5, 15.4_

- [ ] 10. Static checks
  - [ ] 10.1 Run `npm run typecheck` and `npm run lint` alone; fix only problems in files this spec changed
    - _Requirements: 14.1–14.3_

- [ ] 11. Checkpoint
  - [ ] 11.1 State the expected totals first (Vitest 2,421 passed in 81 files plus this stage's cases; Playwright 156 in 11 files plus this stage's cases), then run, each alone: `npm run build`, full Vitest with `S2C_CHECK_DIST=1`, and `npm run test:e2e`
    - _Requirements: 14.4_
  - [ ] 11.2 Compare per-file Vitest counts with the Stage_1_Baseline (Stage 0 per-file file plus Stage 1 deltas), list every changed file with before and after, and write the table to `.kiro/specs/redesign-shell-and-cost/baseline-vitest.md` with the expected pre-change totals recorded at its top
    - _Requirements: 14.5, 14.9_
  - [ ] 11.3 List every changed and added file and test; confirm with `git status` that nothing outside this spec's scope changed and that `frontend/package.json` and `package-lock.json` are untouched; update `PROGRESS.md`; do not commit
    - _Requirements: 14.6–14.8, 1.5, 12.5_

## Notes

- Tasks 1–7 each stop for the Maintainer's approval of every test or steering diff before it is applied; component and stylesheet changes follow the approved spec directly.
- Task 9's e2e diffs are approved here but run only at the checkpoint, per the run rules.
- No task changes `motion.audit.test.ts`; Task 6.3 merely re-runs it.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1"] },
    { "id": 1, "tasks": ["3.1", "3.2", "3.3"] },
    { "id": 2, "tasks": ["4.1", "4.2", "4.3", "4.4"] },
    { "id": 3, "tasks": ["5.1", "5.2", "5.3"] },
    { "id": 4, "tasks": ["6.1", "6.2", "6.3"] },
    { "id": 5, "tasks": ["7.1", "7.2", "8.1"] },
    { "id": 6, "tasks": ["9.1", "10.1"] },
    { "id": 7, "tasks": ["11.1", "11.2", "11.3"] }
  ]
}
```
