# Progress
## Works
- Tasks 1-13, the Task 9 bug fix and the estimation roadmap committed (HEAD 2451ccd).
- Task 14 (shared selection) implemented and verified, uncommitted: typecheck, lint, 2,212 Vitest tests (67 files), Playwright (70 before the announcement fix; selection/results/planner 44 after) and build (JS 115.36 kB gzip, CSS 7.23 kB; Mermaid lazy) passed.
- A hash-restored selection is announced after "Plan ready" in one live-region message, once under StrictMode.
- Hash `#select=line|component|node:<key>` via replaceState only; services never in the URL; read once for the first result; exact matches only.
- Python: 1,800 IDs identical; 1,790 passed, same 10 known failures; 94 golden pass, 25 hashes unchanged.
- No dependencies added; backend, API, pricing, Streamlit and fixtures unchanged; nothing staged or committed by me.
## In progress
- Task 14 awaiting review and commit. Task 15 not started.
- Task 7.1 steering wording still needs approval.
## Broken
- Task 12.4 unticked: baseline delta and percentage withheld (no browser money arithmetic); needs a decision.
- 12 of 15 `pricing.json` items have no verified price. 10 known `tests/test_app.py` failures; Ruff not installed.
