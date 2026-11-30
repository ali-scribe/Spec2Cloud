# Progress

## Works
- Phase 2 done: FastAPI backend in `backend/` (7 modules) with /api/health, /api/presets, /api/audits, /api/costs over `gemini_service`; final review approved.
- Review cleanups applied (comments and formatting only): errors.py line wrap, main.py import spacing, limits.py and design.md max_keys wording, routes.py Gemini-limit comment.
- After cleanups: 1,790 passed, 10 known failures, 0 skipped, identical by test name to the final Phase 2 run; 94 golden pass, 25 hashes unchanged; `git diff --check` clean.

## In progress
- Waiting for approval to commit (nothing committed or pushed).

## Broken
- 10 known `tests/test_app.py` failures (pre-existing; `st.session_state['users']` set after the slider exists).
- Ruff not installed, so lint is unverified; no lockfile.
- Rate limits are in memory, per process (run one Uvicorn worker); description-length errors use a Gemini-limit slot (by decision).
