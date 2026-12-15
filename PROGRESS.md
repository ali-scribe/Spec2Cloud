# Progress
## Works
- HEAD 6685967 on main ("Stage 1: Brand, favicon and public asset checks (Tasks 6 and 7)"); redesign-type-and-brand Tasks 1-9 and 11 done and ticked; Task 10 skipped by maintainer on 2026-12-15.
- Verified 2026-12-15, each run alone:
  - typecheck and lint exit 0;
  - Playwright 156 passed in 11 files;
  - full Vitest (S2C_CHECK_DIST=1, build passes): 2,421 passed, 0 failed, 0 skipped in 81 files.
- Per-file changes from Stage 0 baseline (79 files, 2,382 total): tokens.test.ts +19 (Stage 0 +14, Stage 1 +5); security.test.ts +2; Brand.test.tsx new +6; publicAssets.test.ts new +7; dist.test.ts +5 (not new tests, first run with S2C_CHECK_DIST=1). Stage 1 net new cases: +20. No test deleted or weakened.
- Estimate Serif row in tech-stack.md: approved 2026-12-15; box measurement skipped, recorded as "Not measured" in the row and in redesign-type-and-brand design section 11.
- Uncommitted: tasks.md, design.md, tech-stack.md, PROGRESS.md.
## In progress
- Stage 1 complete. Stage 2 (chapter strip and sections) not started.
## Broken
- pricing.json prices only 3 of 14 usage items. Ruff not installed.
