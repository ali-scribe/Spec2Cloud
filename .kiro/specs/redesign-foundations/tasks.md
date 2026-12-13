# Implementation Plan: redesign-foundations (Stage 0)

## Overview

Stage 0 changes steering, design documents, one README sentence and two test files:
- `frontend/src/styles/tokens.test.ts`;
- `frontend/src/test/dist.test.ts`.

It adds no component, page, stylesheet, font file or package, and it does not change `frontend/src/lib/motion.audit.test.ts`.

Every steering and document change is shown to the Maintainer as its Proposal_Diff from `design.md` and is applied only in the approved form (Requirement 2). Every check runs alone, never two suites at once. Nothing is committed or pushed.

## Tasks

- [x] 1. Record the starting state
  - Done 2026-12-11, each command run alone:
    - HEAD is `8a5a4be` ("redesign brainstorms and Stage 0 spec"); `git status --short` and `git diff --stat` are empty;
    - typecheck and lint pass;
    - Vitest 2,381 passed and 1 skipped in 79 files (`tokens.test.ts` 202, `motion.audit.test.ts` 34, `dist.test.ts` 1 skipped);
    - Playwright 156 passed in 11 files, in 4.3 min; `live.spec.ts` not collected; no sleep during the run; port 5174 free afterwards.
  - Per-file baseline saved outside the repository at `%TEMP%\stage0-baseline.txt` (from `%TEMP%\s2c-vitest.json` and `%TEMP%\s2c-e2e.json`).
  - Run each of these alone in `frontend/`: `npm run typecheck`, `npm run lint`, `npm run test` (Vitest), `npm run test:e2e` (Playwright).
  - Record:
    - the totals and per-file counts (JSON reporters writing to `%TEMP%`);
    - `git status --short`;
    - `git diff --stat`.
  - Confirm the Baseline_Results: Vitest 2,381 passed and 1 skipped in 79 files; Playwright 156 passed in 11 files.
  - _Requirements: 12.1, 12.2, 12.3_

- [x] 2. Update steering
  - [x] 2.1 Apply the `frontend-design.md` Proposal_Diff
    - Done 2026-12-11. Applied the revised diff the Maintainer approved. Every status-word field name and path was checked against `src/api/types.ts` and `openapi.snapshot.json`: all names matched, and one value was corrected, since `highest_severity` is `"High"`, `"Medium"` or `"Low"`. `design.md` §1 now holds the applied `git diff -U0`, and Requirement 3 gained criteria 3.10–3.15.
    - Show design §1's diff. On approval, apply it exactly. Its content:
      - "The Estimate" direction and the known-cost-only state;
      - the font rule: Source Serif 4 only, `tnum` and `lnum`, 60 kB, `font-display: optional`, one preload, a `local()`-only metric-tuned fallback face, the fallback stack;
      - the blank-quotation landing;
      - the four chapters, with S-01 to S-06 as sub-sections;
      - the status-strip chapter bar that never writes the hash.
    - Confirm that the wording, diagram, money-arithmetic and WCAG 2.2 AA rules are unchanged, by diffing the lines below "Layout".
    - _Requirements: 2.1, 2.2, 2.3, 3.1–3.9, 4.1–4.4, 4.7, 4.13–4.15_
  - [x] 2.2 Apply the `tech-stack.md` Proposal_Diff
    - Done 2026-12-11. Applied the diff the Maintainer approved, with these changes from the draft:
      - item 1 and the Motion trigger define "time-boxed" as half a day, and the trigger's failure as rows that jump, flicker or end in the wrong order;
      - item 3 has cost rules for dev packages and fonts;
      - item 4 audits the package's own tree;
      - item 6 names the real files. `frontend/src/lib/motion.ts` exists; `index.css`, `animate.ts` and `motion.audit.test.ts` are now named alongside it.

      `design.md` §2 holds the applied diff, with its tightening table updated; Requirements 5.11 and 5.12 were reworded.
    - Show design §2's diff and its "rules tightened" table. On approval, apply it exactly. Its content:
      - "no library approved";
      - the dated "Approved assets" table holding Source Serif 4 (SIL OFL 1.1);
      - the adoption gate, including the production-tree advisory rule;
      - the Motion trigger.
    - _Requirements: 2.1, 2.3, 4.5, 5.2–5.13_
  - [x] 2.3 Apply the `vibe-rules.md` Proposal_Diff
    - Done 2026-12-11. Line 7 replaced: `frontend/` additions must pass the adoption gate; everything else (Python, tools) still needs explicit approval. `design.md` §3 and Requirement 5.1 updated to match.
    - Replace the blanket dependency rule with the gate reference (design §3).
    - _Requirements: 2.1, 2.3, 5.1_
  - [x] 2.4 Leave `security.md` and `structure.md` unchanged
    - Done 2026-12-11. `git diff --stat` on both files, against the working tree and against HEAD `4bd8adb`, is empty. Reasons, checked against the files:
      - **`security.md`:** its only origin rule is CORS (line 14). It states no CSP, font or offline rule, so allowing one same-origin font contradicts nothing. The font rule ("own origin only, never a CDN") lives in `frontend-design.md`, and gate item 7 forbids requests to other origins. Both are already enforced by `tests/e2e/security.spec.ts` line 27, which fails on any request that leaves the app origin.
      - **`structure.md`:** it lists `src/pages/` (Landing, Planner) and `src/components/` (layout, ui, planner, results) at lines 31–34. The four chapters fit inside the existing results area. Whether the report gets its own route, which would change `src/pages/`, is decided by the shell stage, which updates `structure.md` then. A future `src/assets/fonts/` folder sits inside `frontend/`, so it is not a new top-level folder under line 44's rule.
    - Run `git diff --stat` on both files, which must be empty. Record the reasons from design §4 in this task's completion note.
    - _Requirements: 11.1, 11.2, 11.3_

- [x] 3. Update the design documents and README
  - [x] 3.1 Revise `docs/design/DESIGN-SYSTEM.md`
    - Done 2026-12-11. Applied the diff the Maintainer approved, with these changes:
      - §20.3 points to `frontend-design.md` (Chapter bar) for the status words, the pre-result state and focus;
      - the chapter-strip marker crossfades its opacity and does not slide;
      - §20.6 says "older browser versions still in use";
      - a line under §17 says R2 to R5 were accepted in practice;
      - the §6.2 Chapter column is kept.
    - §20.4 was checked against `motion.audit.test.ts`. Run-time FLIP distances need no exception, because only literal pixel values are flagged. The reading-progress rule needs a new rule, since nothing checks `animation-timeline` today; its name is marked indicative.
    - `design.md` §5 and Requirements 8.3–8.6 were updated to match.
    - Show the changes from design §5 as a Proposal_Diff. On approval, apply:
      - the status line;
      - the §2 note;
      - the §6.2 chapter column;
      - the planned §9.3 rows;
      - the §10.2 `font-display` row;
      - the §13 note;
      - the line 617 bundle text.
    - Add the new §20:
      - 20.1 direction and the known-cost-only state;
      - 20.2 chapters;
      - 20.3 the status strip;
      - 20.4 motion moments and the three Planned_Test_Changes, with their deliberate-violation cases;
      - 20.5 the font rule, linking this spec's Font_Measurement;
      - 20.6 scroll-driven animation support, with the sources and the progressive-enhancement statement from design §10.
    - Leave the §17 R1 history row unchanged.
    - _Requirements: 2.1, 4.6, 6.1, 6.2, 6.3, 6.5, 6.8, 6.9, 8.2–8.9, 10.1, 10.2, 10.3_
  - [x] 3.2 Revise `docs/design/RESOURCE-MAP.md`
    - Done 2026-12-11, Maintainer-approved. Three hunks:
      - line 8: authority item 2 names `frontend-design.md` and the tokens, with the Streamlit `design.md` scoped to `app.py`;
      - line 50: the motion bands, no library approved, and the measured bundle with its date and method; "150 ms" and "81.9 kB" are gone;
      - a new "Approved assets" section before "MCP": no library approved, Source Serif 4 conditional, file not yet added.
    - Show and apply design §6:
      - replace line 50 (motion bands, no library approved, the measured bundle with its date and method);
      - add the "Approved assets" section;
      - correct authority-order item 2.
    - _Requirements: 2.1, 6.4, 6.5, 6.6, 6.8_
  - [x] 3.3 Update the `docs/design/DESIGN-DIRECTIONS.md` status line
    - Done 2026-12-11, Maintainer-approved. Line 3 only: it is now a decision record, Direction A was built, its §8 motion limits are superseded, and it points to §20. §8 itself is unchanged.
    - Apply design §7's one-line diff. No other line changes.
    - _Requirements: 2.1, 6.2, 6.8_
  - [x] 3.4 Correct the README "future React frontend" sentence
    - Done 2026-12-11, Maintainer-approved. `git diff -U0 README.md` shows exactly one changed line (106): "for the future React frontend" became "for the React web app in `frontend/`". CRLF line endings are kept. This is the recorded exception to react-frontend Requirement 12.3.
    - Apply design §7's one-line diff to `README.md` line 106. Confirm that `git diff -U0 README.md` shows exactly one changed line.
    - _Requirements: 2.1, 6.7, 6.8_

- [x] 4. Change the two named tests
  - [x] 4.1 Replace the font assertion in `frontend/src/styles/tokens.test.ts`
    - Done 2026-12-11, diff reviewed by the Maintainer.
      - Line 201 `not.toMatch(/@font-face/i)` became `expect(fontFaceProblems(css)).toEqual([])`, and the test was renamed. Its other four expectations and the system-font-stack test are unchanged.
      - Added `APPROVED_FONT_FAMILY`, `FALLBACK_FAMILY` and `fontFaceProblems()`, plus the 14 cases P1–P5 and N1–N9.
      - One deviation from design §8, recorded there: the `src` regex now reads `url(...)` whole, so a `;` inside a `data:` URL no longer cuts the descriptor short (N4).
      - Run alone: `npx vitest run src/styles/tokens.test.ts`, 216 passed (202 + 14).
      - The file keeps its original ending, with no final newline.
    - Replace only line 201 (`expect(css).not.toMatch(/@font-face/i);`) with `expect(fontFaceProblems(css)).toEqual([]);`.
    - Add `APPROVED_FONT_FAMILY`, `FALLBACK_FAMILY` and `fontFaceProblems()` exactly as in design §8.
    - Rename that test as design §8 states, and keep its other four expectations and the "uses system font stacks only" test unchanged.
    - Add a `describe` block with the positive cases P1–P5 (each `[]`) and the negative cases N1–N9 (each with its exact problems).
    - Run `npx vitest run src/styles/tokens.test.ts` alone. It must pass against today's `index.css`.
    - _Requirements: 7.1–7.9_
  - [x] 4.2 Add the adoption-gate failure message in `frontend/src/test/dist.test.ts`
    - Done 2026-12-11, diff reviewed by the Maintainer.
      - Only the dependency assertion changed: it gained the adoption-gate message. `APPROVED_DEPENDENCIES` is unchanged.
      - `npm run build` passes, including the typecheck.
      - With `S2C_CHECK_DIST=1`, `dist.test.ts` run alone: 6 passed.
      - Lint, full Vitest and Playwright are left to the Maintainer and the Task 6 checkpoint.
    - Add only the message on line 165, as in design §9. `APPROVED_DEPENDENCIES` stays the same four packages, and the size report stays report-only.
    - Run `npm run build`, then `S2C_CHECK_DIST=1` Vitest on this file alone: 6 passed.
    - _Requirements: 9.1, 9.2, 9.3_

- [x] 5. Measure the Source Serif 4 subset outside the repository
  - Create `%TEMP%\s2c-font` and a Python virtual environment inside it (`python -m venv %TEMP%\s2c-font\.venv`). Run every download and every install there only: nothing global, nothing in the repository.
  - Follow design §11 in that folder:
    1. download the release and record its version and licence;
    2. install `fonttools` and `brotli` into that virtual environment;
    3. make subset candidates (a) static Semibold and (b) variable roman 400–700, with `kern,tnum,lnum`, as WOFF2;
    4. read each subset's `GSUB` feature list for `tnum` and `lnum`;
    5. record each size in bytes against 60 kB;
    6. compute the fallback overrides against Georgia and Noto Serif.
  - Fill the Font_Measurement table in `design.md` §11. Record missing features or an over-budget size truthfully, without changing the rule.
  - The Source Serif 4 row in `tech-stack.md`'s "Approved assets" table, added in Task 2.2, is **conditional**. It stands only if all of these pass:
    - `tnum` and `lnum` are present in the subset's own `GSUB` feature list;
    - the size is under 60 kB with those features included;
    - the fallback metrics against Georgia and Noto Serif are computed.

    If any condition fails, show a Proposal_Diff that withdraws the row and states why, apply it once approved, and do not loosen any font rule (budget, features, family or loading rules).
  - Delete the scratch folder, including its virtual environment, and confirm that `Test-Path %TEMP%\s2c-font` is false.
  - Confirm that `git status --short` shows no font file or tool in the repository, and that `git diff --stat -- frontend/package.json frontend/package-lock.json` is empty.
  - _Requirements: 1.3, 1.4, 1.6, 4.8–4.12, 4.16–4.19, 5.13_

- [x] 6. Checkpoint: verify Stage 0 changed no behaviour
  - Done 2026-12-12 at HEAD `e554b07`, clean working tree, each check run alone, no sleep events (Kernel-Power 42/107) during the runs:
    - `npm run typecheck` exit 0; `npm run lint` exit 0;
    - `npm run test`: 78 files passed and 1 skipped (79); 2,395 tests passed and 1 skipped, which is the Task 1 baseline (2,381 + 1 skipped) plus exactly 14;
    - `npm run test:e2e`: 156 passed in 11 spec files (5.3 min);
    - `motion.audit.test.ts` unchanged since `8a5a4be`, 34 of 34 passed when run alone;
    - `git diff --stat 8a5a4be -- frontend/package.json frontend/package-lock.json` empty; `%TEMP%\s2c-font` absent;
    - the Source Serif 4 row is kept, matching the passed Font_Measurement (§11), still conditional on the two Stage 1 checks;
    - `git diff --stat 8a5a4be` lists the allowed files plus `.kiro/hooks/update-progress.json` (`"enabled": false`), changed in the Maintainer's commit `c6a26df`, not by a Stage 0 task; no untracked files.
  - Changed tests: `tokens.test.ts` renamed "contains no gradient, backdrop filter or web-font download" to "contains no gradient, backdrop filter or remote font, and only the approved display family" (assertion `not.toMatch(/@font-face/i)` became `fontFaceProblems(css)` equals `[]`); added describe "the font checker accepts the approved face and rejects everything else" with "%s has no problems" (P1–P5) and "%s is reported" (N1–N9); `dist.test.ts` "the runtime dependencies are the four approved packages" gained the adoption-gate failure message, list unchanged. No test was deleted or weakened. README exception to react-frontend Requirement 12.3: line 106 only, recorded in Task 3.4 and design D6.
  - Run each check alone in `frontend/`:
    - `npm run typecheck` and `npm run lint` pass;
    - `npm run test` equals the baseline from Task 1 plus exactly the 14 new font cases;
    - `npm run test:e2e` passes 156 tests in 11 files.
  - Confirm `motion.audit.test.ts` is unchanged and its 34 cases pass.
  - Confirm `git diff --stat -- frontend/package.json frontend/package-lock.json` is empty, and that the scratch folder `%TEMP%\s2c-font` no longer exists.
  - Confirm the Source Serif 4 approved-assets row matches the Font_Measurement result: it is kept only if every condition passed, otherwise it is withdrawn with its reason.
  - Confirm that `git diff --stat` lists only:
    - `.kiro/steering/frontend-design.md`, `tech-stack.md`, `vibe-rules.md`;
    - `docs/design/DESIGN-SYSTEM.md`, `RESOURCE-MAP.md`, `DESIGN-DIRECTIONS.md`;
    - `README.md`, `PROGRESS.md`;
    - `.kiro/specs/redesign-foundations/*`;
    - `frontend/src/styles/tokens.test.ts`, `frontend/src/test/dist.test.ts`.

    Run `git status --short` and confirm there are no new untracked files outside the spec folder.
  - The report must:
    - list every changed test by file and test name: one renamed test, 14 added cases, one changed assertion message;
    - state that no test was deleted or weakened;
    - record the README exception to react-frontend Requirement 12.3.
  - Update `PROGRESS.md`. Do not commit or push.
  - _Requirements: 1.1, 1.2, 1.4, 1.5, 1.6, 4.17, 4.18, 12.1–12.7_

## Notes

- Tasks 2.1–3.4 each stop for the Maintainer's approval of their Proposal_Diff before applying it.
- Task 5 needs network access to download the font and `fonttools`, and runs only in the scratch folder.
- No task changes `motion.audit.test.ts`. Its exceptions land with the stages that build each hook (design §5, §20.4).

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3", "3.4"] },
    { "id": 3, "tasks": ["4.1", "4.2", "5"] },
    { "id": 4, "tasks": ["6"] }
  ]
}
```
