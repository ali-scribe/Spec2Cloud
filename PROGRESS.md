# Progress
## Works
- HEAD e554b07 on main; redesign-foundations Stage 0 Tasks 1-5 committed; Task 6 checkpoint passed (uncommitted tick in tasks.md).
- Verified 2026-12-12, each run alone: typecheck and lint exit 0; Vitest 2,395 passed + 1 skipped (baseline 2,381 + 14 font cases); Playwright 156 passed in 11 files; motion.audit.test.ts unchanged, 34 passed.
- package.json and package-lock.json unchanged since 8a5a4be; %TEMP%\s2c-font absent; Source Serif 4 row kept, conditional on two Stage 1 checks (design section 11).
- Changed tests: 1 renamed (tokens.test.ts font assertion), 14 added (P1-P5, N1-N9), 1 assertion message (dist.test.ts). None deleted or weakened. README line 106 is the recorded exception to react-frontend Req 12.3.
## In progress
- Stage 0 complete. Stage 1 (adding the font file and chapter UI) not started.
## Broken
- .kiro/hooks/update-progress.json is disabled ("enabled": false, commit c6a26df); outside the Stage 0 allowed-file list.
- tech-stack.md Commands section refers to .venv, which does not exist on this machine.
- pricing.json prices only 3 of 14 usage items. Ruff not installed.
