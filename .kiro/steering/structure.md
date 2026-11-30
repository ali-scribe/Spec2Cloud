---
inclusion: always
---
# Structure

```
Spec2Cloud/
  app.py               Streamlit UI
  gemini_service.py    compatibility façade over spec2cloud/ (imported by app.py and tests)
  spec2cloud/          core package, no Streamlit dependency
    schemas.py         Pydantic models and validators
    pricing.py         pricing.json access and cost calculation
    mermaid.py         diagram validation and safe fallback
    export.py          money formatting and cloud-audit.md
    presets.py         the three offline presets
    fx.py              USD to PKR rate and labelled fallback
    settings.py        model IDs, input limits, environment reading
    gemini.py          prompt, Gemini call, fallback, error messages
  pricing.json         prices and free allowances
  requirements.txt     runtime dependencies only
  tests/               pytest tests for pricing math and fallbacks
  .kiro/               steering, specs, hooks, agents
  PROGRESS.md          status, updated by the Stop hook
```

## Rules
- Exactly four application files plus the `spec2cloud/` core package; ask before adding a module outside these. Reason: small surface, fast reviews.
- `spec2cloud/` never imports `streamlit`, `app` or `gemini_service`. `tests/test_package_guards.py` enforces this.
- Tests go in `tests/test_*.py`, named after the function they check.
- Python: `snake_case` functions, `PascalCase` Pydantic models, type hints on public functions.
- Pricing keys in `pricing.json` and Gemini output use `snake_case` (for example `cloud_run_requests`).
- Constants such as the three offline presets sit at the top of the file that uses them.
