# Progress
## Works
- Tasks 1-12, the Task 9 bug fix and the estimation roadmap committed (HEAD 945492d, by the user).
- Task 13 (architecture explorer) implemented and verified, uncommitted: typecheck, lint, 1,997 Vitest tests (64 files, twice), 56 Playwright tests and build (JS 113.07 kB gzip, CSS 7.20 kB; Mermaid lazy) passed.
- "Diagram simplified for safety." shows from `diagram.valid` false or the core's exact replacement notice; a contract test pins the notice text to `spec2cloud/gemini.py`.
- Python: 1,800 IDs identical; 1,790 passed, same 10 known failures; 94 golden pass, 25 hashes unchanged.
- No dependencies added; backend, API, pricing, Streamlit and existing fixtures unchanged; nothing staged or committed by me.
## In progress
- Task 13 awaiting review and commit. Task 14 not started.
- Task 7.1 steering wording still needs approval.
## Broken
- Task 12.4 unticked: baseline delta and percentage withheld (no browser money arithmetic); needs a decision.
- Backend sends `diagram.valid` true for replaced Gemini diagrams (not changed; frontend relies on the notice text).
- 12 of 15 `pricing.json` items have no verified price. 10 known `tests/test_app.py` failures; Ruff not installed.
