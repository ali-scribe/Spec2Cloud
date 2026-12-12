# Progress
## Works
- HEAD 16483eb on main ("Stage 0: docs and stale statements (Tasks 3.2 to 3.4)"); redesign-foundations Tasks 1-3 done and committed.
- Task 4 done and ticked (4, 4.1, 4.2), uncommitted; src regex fix recorded in design.md section 8. tokens.test.ts has fontFaceProblems() and 14 cases (P1-P5, N1-N9); dist.test.ts dependency assertion names the adoption gate.
- Verified, each run alone: tokens.test.ts 216 passed; npm run build passes (includes typecheck); S2C_CHECK_DIST=1 dist.test.ts 6 passed. git diff --check clean.
- Design deviation found and fixed: the src regex cut data: URLs at ";", so N4 failed; url(...) is now read whole.
## In progress
- Lint, full Vitest and Playwright not run (user runs them; expect Vitest 2,395 passed + 1 skipped).
- Task 5 done and ticked: Font_Measurement passed (second run keeps pnum,onum; 13,008 bytes, tnum and lnum present); first failed run kept as history in design.md section 11; tech-stack.md Source Serif 4 Status cell updated as approved. Task 6 not started.
## Broken
- tech-stack.md Commands section refers to .venv, which does not exist on this machine (outside Stage 0 scope).
- pricing.json prices only 3 of 14 usage items. Ruff not installed.
