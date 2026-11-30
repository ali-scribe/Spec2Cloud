# Progress

## Works
- Phase 1 done: `gemini_service.py` is a 184-line façade over `spec2cloud/` (8 modules); last run 1,454 passed, 10 known failures, 0 skipped, no baseline pass lost.
- 94 golden pass, fixture hashes unchanged; 112 package guards pass; frozen reference unchanged.
- Docs updated to the as-built design: README structure, `structure.md`, `tech-stack.md`, MVP `requirements.md`, `design.md` (As built notes D1-D8); `git diff --check` clean.

## In progress
- Waiting for approval to commit (tasks 4-15 and docs uncommitted).

## Broken
- 10 known `tests/test_app.py` failures (pre-existing; `st.session_state['users']` set after the slider exists).
- Ruff not installed, so lint is unverified (compile and unused-import scan clean).
- Patching re-exported names on the façade does not reach code inside `spec2cloud/` (documented; no current test relies on it).
