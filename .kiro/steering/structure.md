---
inclusion: always
---
# Structure

```
Spec2Cloud/
  app.py               Streamlit UI
  gemini_service.py    Gemini, schemas, pricing math
  pricing.json         prices and free allowances
  requirements.txt     runtime dependencies only
  tests/               pytest tests for pricing math and fallbacks
  .kiro/               steering, specs, hooks, agents
  PROGRESS.md          status, updated by the Stop hook
```

## Rules
- Exactly four application files. New code goes into an existing one; ask before adding a module. Reason: small surface, fast reviews.
- Tests go in `tests/test_*.py`, named after the function they check.
- Python: `snake_case` functions, `PascalCase` Pydantic models, type hints on public functions.
- Pricing keys in `pricing.json` and Gemini output use `snake_case` (for example `cloud_run_requests`).
- Constants such as the three offline presets sit at the top of the file that uses them.
