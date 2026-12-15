# Implementation Plan: redesign-type-and-brand

## Overview

Stage 1 of "The Estimate": the Estimate Serif display font, one type token, the Brand component and a new favicon. Order: approved diffs to steering and the font test first, then the font build, then the stylesheet and `index.html`, then the tests that check them, then the mark and favicon, then documents and the measurement record.

Rules for every task: no commit or push; no build, Playwright, full Vitest suite or browser-driving script; run only the named test files, each alone; every diff to a steering file, document or test is shown and approved before it is applied; no change to the Header, pages, report components, backend, `package.json`, `package-lock.json` or the redesign-foundations spec. Write files with the edit tools (UTF-8) and check non-ASCII characters afterwards.

## Tasks

- [x] 1. Apply the approved family-name changes to steering
  - [x] 1.1 Show the Proposal_Diff for `.kiro/steering/frontend-design.md` (design §10): Display_Family and Fallback_Face names and the status line only; apply after approval
    - Confirm with `git diff` that no other line of the font rule changed (budget, features, loading, use limits, self-hosting).
    - _Requirements: 5.1, 5.4, 5.5_
  - [x] 1.2 Show the Proposal_Diff for the Approved assets row in `.kiro/steering/tech-stack.md`, with the size and date left as `[pending]` until Task 3 has run; apply after approval
    - Only that row changes. The final values are filled in Task 8.2 through a second approved diff.
    - _Requirements: 5.2, 5.4, 5.5_

- [x] 2. Rename the approved family in `frontend/src/styles/tokens.test.ts`
  - [x] 2.1 Show the Proposal_Diff (design §10): `APPROVED_FONT_FAMILY`, `FALLBACK_FAMILY`, the family names and URLs in P1–P4 and N1–N9, and the P5 title; add N10 (the old reserved name is reported); apply after approval
    - No expected problem is removed; every case keeps its assertion.
    - Run `npx vitest run src/styles/tokens.test.ts` alone; it passes, because `index.css` has no `@font-face` yet.
    - _Requirements: 5.3, 5.4, 5.6, 6.4_

- [x] 3. Build the font in the Scratch_Folder
  - [x] 3.1 Create `%TEMP%\s2c-type-brand` with a venv; install `fonttools` and `brotli` there only; download `source-serif-4.005_Desktop.zip` (release 4.005R) and extract it
    - Record the asset name, the fonttools and brotli versions, and that `LICENSE.md` is present.
    - _Requirements: 2.1, 2.2_
  - [x] 3.2 Subset `TTF/SourceSerif4Display-Semibold.ttf` with the recorded command (design §1 step 3)
    - _Requirements: 2.3_
  - [x] 3.3 Write `rename.py` in the Scratch_Folder and rename the name records (design §1 step 4), saving `estimate-serif-600-latin.woff2`
    - IDs 1, 3, 4, 6, 16 and 17 rewritten on every platform and language present; IDs 0, 7, 13 and 14 compared byte-for-byte and left unchanged.
    - _Requirements: 3.1, 3.2, 3.3, 3.5_
  - [x] 3.4 Write and run `verify.py` (design §1 step 5) on the renamed file
    - Report every name record, the `GSUB` feature list, `tnum`/`lnum`, the size in bytes and KiB against 60 kB, and the code points.
    - If any check fails, copy nothing, report, and stop (no rule change).
    - _Requirements: 2.4, 2.5, 2.6, 3.4, 3.7_
  - [x] 3.5 Copy the font to `frontend/public/fonts/estimate-serif-600-latin.woff2` and `LICENSE.md` unchanged to `frontend/public/fonts/OFL.txt`; delete the Scratch_Folder and confirm it no longer exists
    - Fill the Font_Build record in design §8.
    - _Requirements: 2.7, 2.8, 4.1, 4.2_

- [x] 4. Add the font faces, token, figure rule and preload
  - [x] 4.1 Add the two `@font-face` rules after `@import "tailwindcss"`, `--font-display` in `@theme` (and reword the "system font stacks only" comment), and the `[data-figure="pkr"]` rule in `@layer base` in `frontend/src/styles/index.css` (design §2)
    - No other rule in the file changes; no new size token.
    - _Requirements: 6.1, 6.2, 6.3, 6.5, 8.1, 8.2, 8.3, 8.4, 10.1, 10.2_
  - [x] 4.2 Add the single font preload to `frontend/index.html` (design §3); keep the icon link unchanged
    - _Requirements: 7.1, 12.4_
  - [x] 4.3 Show the Proposal_Diff adding the three stylesheet cases to `tokens.test.ts` (design §10: the face and fallback values, the PKR figure rule, one use of `var(--font-display)`); apply after approval
    - Run `npx vitest run src/styles/tokens.test.ts` alone; P5 now checks the real faces.
    - _Requirements: 6.4, 8.1, 8.3, 5.6_

- [x] 5. Add the single-preload check to `frontend/src/test/security.test.ts`
  - [x] 5.1 Show the Proposal_Diff adding `fontPreloadProblems()`, the "source scan" test and the "unsafe font preloads" violation test (design §4); apply after approval
    - Violation cases: no preload, two preloads, missing `crossorigin`, missing `as="font"`, missing `type`, a different `href`.
    - Run `npx vitest run src/test/security.test.ts` alone.
    - _Requirements: 7.2, 7.3_

- [x] 6. Add the Brand component
  - [x] 6.1 Create `frontend/src/components/layout/Brand.tsx` with `Brand` and `LOGOMARK_PATHS` (design §6); do not import it anywhere else
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7_
  - [x] 6.2 Show and add `frontend/src/components/layout/Brand.test.tsx` (design §6 checks); run it alone
    - _Requirements: 11.8_

- [x] 7. Replace the favicon and add the public-asset tests
  - [x] 7.1 Replace `frontend/public/favicon.svg` with the Logomark favicon (design §7)
    - _Requirements: 12.1, 12.2, 12.3_
  - [x] 7.2 Show and add `frontend/src/test/publicAssets.test.ts` (Node environment): the favicon checks (design §7) and the font and licence file checks (design §8), including the WOFF2 directory read and the name and feature byte search; run it alone
    - Include deliberate-violation cases for the favicon checker (a gradient, an external `href`, an off-token colour) so the checks are proven to fire.
    - _Requirements: 12.5, 2.5, 3.5, 3.6, 4.1, 4.2_

- [x] 8. Notices and documents
  - [x] 8.1 Create `THIRD_PARTY_NOTICES.md` (design §9), with the copyright line copied exactly from `OFL.txt`
    - _Requirements: 4.3, 4.4_
  - [x] 8.2 Show the Proposal_Diffs that fill the measured size and date in the `tech-stack.md` row, and update the `font-display` row and §20.5 of `docs/design/DESIGN-SYSTEM.md` and the asset row of `docs/design/RESOURCE-MAP.md` (design §10); apply after approval
    - _Requirements: 5.2, 5.4, 5.7_

- [x] 9. Run the static checks
  - [x] 9.1 Run `npm run typecheck` and then `npm run lint` in `frontend/`, each alone; fix only problems in files this spec changed
    - _Requirements: 13.2, 13.3_

- [ ] 10. ~~Record the box measurement~~ Skipped by the maintainer on 2026-12-15 (no DevTools reading taken; design section 11 records the skip)
  - [ ] 10.1 Ask the Maintainer for the Box_Measurement in Chrome DevTools (design §11 method); write no script and run no build
    - _Requirements: 9.1, 9.2_
  - [ ] 10.2 Record the Maintainer's numbers in design §11 as given; if the boxes differ, report the difference and change nothing without approval
    - _Requirements: 9.3, 9.4_

- [x] 11. Checkpoint
  - [x] 11.1 List every changed and added file; confirm with `git status --short --untracked-files=all` that no other file changed, that `git diff --stat -- frontend/package.json frontend/package-lock.json` is empty, that the redesign-foundations spec is unchanged, and that `%TEMP%\s2c-type-brand` does not exist
    - List each changed and added test by file and name, and state that none was deleted or weakened.
    - Update `PROGRESS.md`. Do not commit.
    - _Requirements: 5.8, 13.1, 13.4, 13.5, 13.6_

## Notes

- Task 3 needs network access, and runs only in the Scratch_Folder.
- Task 2.1 must be applied before Task 4.1; otherwise the existing check reports the new family as unapproved.
- The Maintainer runs the full Vitest suite and Playwright after Task 11.
