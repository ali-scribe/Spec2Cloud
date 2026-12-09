# Progress
## Works
- Tasks 1-15, 7.1 and 12.4 committed (HEAD f34a4ff). Task 16 (16.1-16.3) and the D-7 reprice fix complete, uncommitted.
- 16.3 checkpoint (each command alone): typecheck, lint, Vitest 2,368 passed (77 files, motion audit included), Playwright 96 passed, build JS 121.67 kB gzip, CSS 7.29 kB with no unused motion utilities; Mermaid not in the entry.
- Python: 1,800 IDs identical; 1,790 passed, same 10 known `tests/test_app.py` failures, 0 skipped; 94 golden pass, 25 hashes unchanged.
- Protected files unchanged against fa5f85d; `git diff --check` clean; no lint or TypeScript suppressions; no dependencies added.
## In progress
- Task 16 and the D-7 fix awaiting review and commit. Task 17 not started.
## Broken
- Vitest and Playwright time out when run at the same time on this machine; run them one at a time.
- 12 of 15 `pricing.json` items have no verified price. Ruff not installed.
