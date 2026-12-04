# Progress
## Works
- Tasks 1-11, the Task 9 bug fix and the estimation roadmap committed (HEAD e2cf2b9, by the user).
- Task 12 done except 12.4's delta text, uncommitted: composition bar (3 views), full S-02 table, useReprice (debounce, abort, stale-proof), useBaseline, BulletGraph, MoneyFigure, Revision via markRepriced.
- Frontend: typecheck (3 projects), lint, 1,434 Vitest tests (58 files, two runs), 48 Playwright tests (axe, both themes, 360/1280 px; no proxy errors) and build (JS 106.62 kB gzip, CSS 6.83 kB) pass.
- Python: 1,800 IDs identical; 1,790 passed, same 10 known failures; 94 golden pass, 25 hashes unchanged.
- No dependencies added; nothing staged or committed by me.
## In progress
- Waiting for review of Task 12 before Task 13. Task 7.1 steering wording still needs approval.
## Broken
- 12.4 unticked: the baseline delta and percentage (Req 6.6, 19.3) are withheld because they would be browser arithmetic; needs a decision.
- 12 of 15 `pricing.json` items have no verified price. Mermaid 12.4 theme variables unverified (Task 13). 10 known `tests/test_app.py` failures; Ruff not installed.
