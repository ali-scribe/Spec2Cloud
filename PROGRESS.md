# Progress
## Works
- Tasks 1-14, the Task 9 bug fix and the estimation roadmap committed (HEAD 776c436).
- Task 15 (landing page) implemented, uncommitted; Requirement 2.6 fixed: no sample request at load, loading only after a user scroll, focus into the preview or "Explore a sample".
- After the 2.6 fix: typecheck, lint, 2,259 Vitest tests (72 files), landing E2E 22 and shell E2E 18 passed at 360 and 1280 px.
- Before the fix: full Playwright 80 passed, build JS 119.54 kB gzip, CSS 7.34 kB; Python 1,790 passed, same 10 known failures, 94 golden, 25 hashes unchanged.
- No dependencies added; backend, API, pricing, Streamlit, fixtures and ui components unchanged; nothing staged or committed by me.
## In progress
- Task 15 awaiting review and commit. Task 16 not started.
- Task 7.1 closed: steering wording approved; landing line in `frontend-design.md` updated (one line), Tasks 7 and 7.1 ticked, uncommitted.
- Task 12.4 done, uncommitted (Approach A): BulletGraph shows the API-based delta text, no percentage anywhere; Requirement 19.3 and the 12.4 acceptance updated; Tasks 12 and 12.4 ticked. Vitest 2,276 passed (72 files), typecheck, lint and results E2E 12 passed.
## Broken
- 12 of 15 `pricing.json` items have no verified price. 10 known `tests/test_app.py` failures; Ruff not installed.
