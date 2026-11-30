# Progress
## Works
- Phase 3 tasks 1-4 committed (94d1f4e). Tasks 5 and 6 done, uncommitted: `src/api` typed client, guards, OpenAPI snapshot and 38 captured fixtures; `src/lib` pure presentation modules (format, costs, comparison, severity, audit, model, errors, limits).
- Formatters match Python on all 12 `tests/golden` cases (line USD texts, status texts, cloud-audit.md totals).
- Frontend: typecheck, lint, 606 Vitest tests and build pass (JS 81.9 kB gzip, unchanged; `src/lib` not yet imported by the app).
- Python: 1,800 IDs identical; 1,790 passed, 10 known failures, 0 skipped; 94 golden pass, 25 hashes unchanged; protected files unchanged vs HEAD.
## In progress
- Waiting for review of task 6 before task 7 (layout, theme, landing page).
## Broken
- 10 known `tests/test_app.py` failures (pre-existing).
- Ruff not installed, so Python lint is unverified.
