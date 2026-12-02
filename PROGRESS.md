# Progress
## Works
- Phase 3 tasks 1-6 committed (HEAD 349a767). Tasks 7.2-7.4 and 8 done (uncommitted): tokens, motion, steering; inline SVG icons, markers and 20 UI primitives in `frontend/src/components/ui/`, `LiveRegion` in `components/layout/`.
- Frontend: typecheck, lint, 885 Vitest tests (35 files) and build pass; JS 81.9 kB gzip unchanged, CSS 5.16 kB gzip.
- Python: 1,800 IDs identical; 1,790 passed, same 10 known failures; 94 golden pass, 25 hashes unchanged; protected files unchanged.
- No dependencies added; nothing staged or committed.
## In progress
- Waiting for review of Task 8 before Task 9. Task 7.1 steering wording still needs explicit approval.
## Broken
- Theme toggle not built yet (Task 9); expand/collapse not animated yet (Task 16).
- Mermaid 12.4 theme variable names not verified (Task 13).
- 10 known `tests/test_app.py` failures; Ruff not installed.