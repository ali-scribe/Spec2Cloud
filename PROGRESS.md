# Progress
## Works
- Tasks 1-16 committed (HEAD 17ed37c). Task 17 (17.1-17.7) done, uncommitted; all react-frontend tasks ticked.
- Final F: typecheck, lint, build pass; Vitest 2,387 passed in 79 files with S2C_CHECK_DIST=1; Playwright 156 passed in 11 files.
- Final P: 1,800 IDs and results identical to the baseline by test name (1,790 passed, the 10 known test_app failures); 94 golden; 25 hashes unchanged; protected files unchanged against fa5f85d.
- Entry JS 121.67 kB gzip (Vite); Mermaid only in lazy chunks; the only browser money arithmetic is the delta in lib/comparison.ts.
## In progress
- Nothing. All Phase 3 work awaits review and commit.
## Broken
- `docs/design/RESOURCE-MAP.md` is out of date: it still cites the 150 ms transition cap and the 81.9 kB bundle (now 121.67 kB).
- Vitest and Playwright time out when run at the same time; run one at a time.
- 12 of 15 `pricing.json` items have no verified price. Ruff not installed.
