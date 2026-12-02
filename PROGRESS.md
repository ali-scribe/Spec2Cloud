# Progress
## Works
- Phase 3 tasks 1-8 committed (HEAD b85c1f3, by the user). Task 9 done, uncommitted: useTheme/ThemeToggle, useHealth, AppShell, Header, Footer, skip link, Playwright config and shell e2e.
- Frontend: typecheck, lint, 931 Vitest tests (41 files), build (JS 86.29 kB gzip, CSS 5.45 kB) and 18 Playwright tests (Chromium, 360 and 1280 px) pass; no real API call in e2e.
- Python: 1,800 IDs identical; 1,790 passed, same 10 known failures; 94 golden pass, 25 hashes unchanged; protected files unchanged.
- No dependencies added; nothing staged or committed.
## In progress
- Bugfix spec `task9-health-dedup-e2e-typecheck` written (StrictMode health tests; strict E2E typecheck without @types/node); waiting for "go". Task 10 not started. Task 7.1 steering wording still needs explicit approval.
## Broken
- E2E files are not covered by `npm run typecheck` (`node:fs` needs @types/node, not installed).
- Mermaid 12.4 theme variable names not verified (Task 13).
- 10 known `tests/test_app.py` failures; Ruff not installed.
