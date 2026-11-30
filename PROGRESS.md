# Progress

## Works
- Phase 3 tasks 1-4 done, including review corrections: `border-strong` token (dark #667c78, light #75899e) for control boundaries, 3.20-4.18:1 on every background; `typecheck` covers both tsconfigs and `build` reuses it.
- Frontend: typecheck, lint, 60 Vitest tests (routes + tokens/contrast) and build all pass (JS 81.9 kB gzip, CSS 2.6 kB).
- Python: 1,800 IDs identical; 1,790 passed, 10 known failures, 0 skipped, identical by test name; 94 golden pass, 25 hashes unchanged; protected files unchanged vs fa5f85d.

## In progress
- Waiting for review of the task 4 corrections, then task 5 (API types, client, contract test, fixtures).

## Broken
- 10 known `tests/test_app.py` failures (pre-existing; `st.session_state['users']` set after the slider exists).
- `npm run check` runs the typecheck twice (directly and inside `build`); harmless, slightly slower.
- Ruff not installed, so Python lint is unverified.
