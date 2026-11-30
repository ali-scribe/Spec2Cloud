# Implementation Plan: core-package-modularization

## Overview

Split `gemini_service.py` into the flat `spec2cloud/` package described in design.md, one module per step, while `gemini_service.py` stays a working façade. Safety nets are built first and must pass against the untouched monolith before any code moves: a frozen reference copy, a frozen public-name list, and new compatibility tests. `app.py`, every existing test file, `tests/golden/`, `pricing.json`, `requirements.txt` and `.kiro/steering/` are never edited.

Run all commands from the repo root with the system Python: `python -m pytest`. Ruff and Hypothesis are not installed and must not be installed. The contents of `.env` are never read or printed.

**Baseline (before Phase 1):** 181 passed, 10 failed, 0 skipped. The 10 Known_Failures, all in `tests/test_app.py`:
- `test_preset_click_shows_full_offline_audit[Campus Carpool FYP]`, `[Lahore Food Rescue]`, `[E-Commerce MVP]`
- `test_severity_tags_use_words`
- `test_exact_model_attribution_with_fallback`
- `test_model_attribution_without_fallback`
- `test_controls_are_rendered_disabled_when_busy`
- `test_failure_marks_previous_result_as_stale`
- `test_stale_flag_clears_after_a_new_success`
- `test_theme_never_touches_session_state_across_interactions`

**Checkpoint pass criteria (used by every checkpoint below):**
- (a) Every test that passed in the Baseline still passes, compared by node ID.
- (b) The failing tests are exactly the 10 Known_Failures.
- (c) All 94 golden tests pass.
- (d) All new reference, façade and propagation tests pass.
- (e) The unchanged-files check (task 1.3) prints nothing.
- (f) `python -c "import gemini_service, app"` is not used, because importing `app` runs Streamlit `main()`. Use `python -c "import gemini_service"` and `python -m pytest tests/test_app.py -q` (AppTest) instead.

If any criterion fails, stop and fix the package code, never the tests (Req 6.4, 7.5).

## Decisions that supersede or refine design.md (review conditions)

1. **Single `_is_number` definition (supersedes design "Risks and compromises").** `_is_number` and `FALLBACK_PKR_RATE` are defined once, in `spec2cloud/pricing.py`. `spec2cloud/fx.py` imports both from `pricing.py`, so the edge is `fx -> pricing`. `pricing.py` does not import `fx.py`, so the graph stays acyclic. The `_is_number` duplication compromise and the `FALLBACK_PKR_RATE` row in design.md should be updated for consistency after approval. This task list does not edit design.md.
2. **Complete interface, including private and imported names.** The façade re-exports every top-level name of the pre-refactor module:
   - public names
   - underscore-prefixed helpers, regexes and constants
   - imported names reachable as attributes: `os`, `json`, `math`, `re`, `Path`, `lru_cache`, `Annotated`, `Literal`, `genai`, `genai_errors`, `types`, `AfterValidator`, `BaseModel`, `Field`, `ValidationError`

   All imports are explicit; there is no `import *`. Patching a private name on the façade (for example `gs._classify`) does not propagate into the package. No existing test or `app.py` does this, and the final report records it as a known limit.
3. **The five patch-sensitive names stay real definitions in `gemini_service.py`.** They are `ENV_PATH`, `load_env_file`, `get_models`, `get_api_key` and `generate_audit`. `generate_audit` passes `get_models` and `get_api_key` into `spec2cloud.gemini.run_audit`, following design Approach 4.
4. **Frozen reference location.** The frozen reference lives at `tests/reference/gemini_service_v0.py`, not `tests/_frozen_reference.py` as one design sentence suggests. It is not collected by pytest and is loaded with `importlib` under the module name `gemini_service_v0`.

## Tasks

- [x] 1. Preflight and baseline record
  - [x] 1.1 Record the repository state without changing it
    - Run `git status --short`, `git log --oneline -3` and `git branch --show-current`. Confirm the tree is clean on `main` at or after `fb857ba`. If unrelated changes exist, stop and ask.
    - Record the golden fixture hashes with `git ls-files -s tests/golden` and `Get-FileHash tests/golden/*` in the working notes. Do not hash or open `.env`.
    - _Requirements: 6.6, 5.5_
  - [x] 1.2 Record the exact baseline by test name
    - Run `python -m pytest -q -rA -p no:cacheprovider` and save the pass/fail node IDs to a scratch file outside the repo (for example under `$env:TEMP`). Do not commit it.
    - Confirm 181 passed and exactly the 10 Known_Failures. If the result differs, stop and report before continuing.
    - _Requirements: 6.2, 6.3, 7.3_
  - [x] 1.3 Define the unchanged-files check used at every checkpoint
    - Command: `git diff --stat HEAD -- app.py tests/test_app.py tests/test_gemini_service.py tests/test_presets_and_generation.py tests/test_golden_regression.py tests/golden_support.py tests/golden pricing.json requirements.txt .streamlit .kiro/steering .kiro/specs/spec2cloud-mvp`. It must print nothing.
    - Also run `git status --short`. It must list only the intended new files (`spec2cloud/`, `tests/reference/`, the new `tests/test_*.py` files) and the modified `gemini_service.py`.
    - _Requirements: 2.5, 6.5, 6.6, 8.3, 8.5, 9.3_

- [x] 2. Frozen reference implementation, independent of the new package
  - [x] 2.1 Create `tests/reference/gemini_service_v0.py` as a verbatim copy of `git show HEAD:gemini_service.py`
    - Write the bytes exactly as git stores them, using `git show HEAD:gemini_service.py` piped to a file with UTF-8 and no BOM. Add no header and make no edits.
    - Add `tests/reference/README.md`, one paragraph stating that this file is a frozen pre-refactor copy, must never be edited, and is not application code.
    - Do not add `__init__.py`. The file name does not match `test_*.py`, so pytest does not collect it.
    - _Requirements: 4.12, 6.5_
  - [x] 2.2 Create `tests/reference_support.py`, a loader for the frozen reference
    - Load the file with `importlib.util.spec_from_file_location("gemini_service_v0", path)` and register it in `sys.modules` under that name only.
    - After loading:
      - Set `ref.PRICING_PATH` to the repo-root `pricing.json` and call `ref.load_pricing.cache_clear()`.
      - Set `ref.ENV_PATH` to a non-existent path, so the reference can never read the real `.env`.
    - Expose a pytest fixture `ref` that applies these settings with `monkeypatch`, so every test gets an isolated reference. Also expose helpers that convert live models to reference models via `model_dump()` and `model_validate()`.
    - Implemented as the helper `isolated_reference(monkeypatch, tmp_path)`. There is no `conftest.py`, so each test module defines a three-line `ref` fixture that calls it.
    - _Requirements: 5.5, 4.12_
  - [x] 2.3 Write `tests/test_reference_integrity.py`, guard tests for the reference
    - SHA-256 of `tests/reference/gemini_service_v0.py` equals a constant recorded in the test. Compute it once from `git show fb857ba:gemini_service.py` and record it.
    - The file equals `git show fb857ba5f55d9a4a0fb77ba4dceb2d0ba03699f7:gemini_service.py`, checked through `subprocess` when git is available and skipped with a clear reason only if git is missing.
    - An AST scan of the reference finds no `import`/`from` of `spec2cloud`, `gemini_service`, `app` or `streamlit`.
    - The loaded reference module object is not `gemini_service`. `ref.calculate_costs is not gemini_service.calculate_costs`, and `ref.calculate_costs.__module__ == "gemini_service_v0"`, which proves no shared implementation.
    - `ref.PRICING_PATH` resolves to the repo-root `pricing.json`, and `ref.ENV_PATH` does not exist.
    - _Requirements: 4.12, 5.1, 5.5_
  - [x] 2.4 Write `tests/frozen_public_names.py`, the frozen namespace list
    - Generate it once from the reference module: every key of `vars(ref)` except dunder names (`__name__`, `__doc__`, `__file__` and so on). Include underscore-prefixed names and imported names. Store it as a sorted tuple literal in the file so it is reviewable and static.
    - Store a second tuple, `PUBLIC_FUNCTIONS`: the names of callables defined in the reference whose `__module__ == "gemini_service_v0"` and whose names do not start with `_`. This tuple is used for signature checks.
    - _Requirements: 2.1, 2.3_

- [x] 3. Compatibility tests written first and passing against the untouched monolith
  - Shared fake client, error builders and environment isolation live in `tests/compat_support.py` (added in task 3).
  - [x] 3.1 Write `tests/test_facade_surface.py` with façade contract tests
    - Every name in the frozen list exists on `gemini_service`, and `from gemini_service import X` returns the same object as `gemini_service.X`.
    - For every name in `PUBLIC_FUNCTIONS`: `inspect.signature(getattr(gemini_service, n))` equals `inspect.signature(getattr(ref, n))`, compared as strings.
    - Constants equal the reference values for every non-callable, non-module frozen name whose value is a `str`, `int`, `float`, `tuple`, `list`, `dict`, `set` or `frozenset`. This covers `PRESET_NAMES`, `PRESET_DESCRIPTIONS`, `FALLBACK_DIAGRAM`, the notes, `SYSTEM_PROMPT`, the model IDs and `_PRESET_DATA`.
    - For every Pydantic model (`Component`, `UsageItem`, `FreeTierStep`, `Risk`, `CloudAuditResponse`, `LineCost`, `CostSummary`, `RateInfo`, `GenerationResult`): `model_json_schema()` equals the reference. The heavy-bounds check from `test_schema_sent_to_gemini_has_no_heavy_constraints` also holds for the façade schema.
    - `gemini_service.genai is google.genai`, `gemini_service.types is google.genai.types`, `gemini_service.genai_errors is google.genai.errors`, and `gemini_service.os is os`.
    - `gemini_service.load_pricing.cache_clear` exists, and `gemini_service.PRESETS` equals the reference presets by `model_dump()`.
    - `gemini_service.PRICING_PATH.resolve()` equals the repo-root `pricing.json`. `gemini_service.ENV_PATH` equals `<repo root>/.env` as a path value only. The test asserts only path equality and never opens the file.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 4.5, 4.6, 4.8, 4.9, 4.10, 5.1, 5.2_
  - [x] 3.2 Write `tests/test_patch_propagation.py` with dedicated `ENV_PATH` and `load_env_file` propagation tests
    - Use an autouse fixture that sets `gs.ENV_PATH` to a missing `tmp_path` file and removes `GEMINI_API_KEY`, `GEMINI_MODEL` and `GEMINI_FALLBACK_MODEL`, mirroring the existing fixtures. Values in temp files are dummy, non-secret strings.
    - `ENV_PATH` propagation, over a parametrized set of at least 20 deterministic temp `.env` contents (plain, quoted, commented, blank lines, whitespace, `=` in values):
      - After `setattr(gs, "ENV_PATH", tmp)`, `gs.get_models()` returns the models from that file.
      - `gs.get_api_key()` returns the key from that file, with the placeholder `your-api-key-here` mapping to `None`.
      - `gs.generate_audit(DESC, client=FakeClient(...))` uses the file's model as primary.
      - Results equal the reference fed the same file.
    - Missing file means no real `.env`: with `gs.ENV_PATH` set to a missing path, spy on `pathlib.Path.is_file` and `Path.read_text` through `monkeypatch`. Assert that no call receives the repo-root `.env` path during `get_models()`, `get_api_key()` and `generate_audit(DESC)` (expected: `missing_key`).
    - Call-time lookup: change `gs.ENV_PATH` between two calls and assert that the second call reads the new file. `gs.load_env_file()` with no argument reads `gs.ENV_PATH`, and an explicit path argument wins over `ENV_PATH`.
    - `load_env_file` propagation:
      - With `setattr(gs, "load_env_file", spy)`, `get_models()` calls `spy` once with no arguments, `get_api_key()` calls it once, and `generate_audit(DESC)` with no client calls it twice (models then key), matching the reference call order.
      - A spy that sets an environment variable changes the returned model or key.
      - With a spy installed, the file-read spy sees no reads at all.
    - `os.environ.setdefault` semantics: a variable already in the real environment is not overridden by the file, and new keys are added.
    - Monkeypatch undo: after the test, `gs.ENV_PATH` and `gs.load_env_file` are the original objects again (checked in a follow-up test through identity with values captured at import).
    - Tag the tests with `Feature: core-package-modularization, Property 7: ENV_PATH patch propagation` and `Property 8: load_env_file patch propagation`.
    - _Requirements: 3.1, 3.2, 3.8, 5.2, 5.5_
  - [x] 3.3 Write `tests/test_settings_and_generation_compat.py` with `get_models`, `get_api_key` and `generate_audit` compatibility tests
    - `get_models` and `get_api_key` against the reference, parametrized over: environment variables unset, set, empty, whitespace-only, with surrounding whitespace, and the placeholder key. Also explicit keys `None`, `""`, `"   "` and `"  k  "`. Results must be identical.
    - `generate_audit` input validation: `""`, a short description and `MAX_DESCRIPTION_CHARS + 1` characters raise kind `input` before any `load_env_file`, `get_models`, `get_api_key` or `genai.Client` call (spies record zero calls). `missing_key` is raised only when `client is None`.
    - Fallback matrix with a fake client in the existing test style, run through both `gs.generate_audit` and `ref.generate_audit`:
      - success
      - 429 then success
      - 429 twice
      - 404 then success
      - 503 twice
      - same primary and fallback model
      - fallback `""`
      - 401, 403, 500 and network `ConnectionError` (no fallback)
      - unparsed output and dict output
      - all unknown pricing keys
      - unsafe diagram

      Compare `model_used`, `used_fallback`, `notices`, the audit `model_dump()`, and for errors `kind`, `message`, `model` and the number and order of models called.
    - Injected parameters: `model`, `fallback_model` and `client` pass through unchanged, and `api_key` explicit beats the environment.
    - `gs.genai.Client` patching: with no client and a dummy key from a temp `ENV_PATH` file, `monkeypatch.setattr(gs.genai, "Client", fake_factory)` makes `generate_audit` build its client from `fake_factory`. Assert the factory receives `api_key` equal to the dummy value and `http_options.timeout == REQUEST_TIMEOUT_MS`. Make no network call.
    - `requests.get` patching: `get_usd_pkr_rate()` uses the patched `requests.get` for a success payload, an HTTP error and a `ConnectionError`. Results equal the reference.
    - _Requirements: 3.4, 3.5, 3.6, 4.4, 4.6, 4.7_
  - [x] 3.4 Write `tests/test_reference_equivalence.py` with deterministic model-based equivalence tests (no Hypothesis)
    - Use seeded `random.Random(seed)` with `pytest.mark.parametrize` over at least 100 seeds per property. Each test carries its design property tag.
    - Property 1, `calculate_costs`: random usage lists from real `pricing.json` keys plus unknown keys and duplicates, both periods, quantities including 0 and large values, users 1 to 200,000, rates 1 to 500. The test table from `tests/test_gemini_service.py` runs as an explicit `pricing=` argument. `model_dump()` equals the reference, and no line with a `null` `price_usd` has a non-`None` gross cost.
    - Property 2, `parse_rate_payload` and `fallback_rate`: random payload shapes (missing keys, wrong types, `bool`, `nan`, `inf`, negative, 0, strings).
    - Property 3, `build_prompt`: random descriptions including braces, `%`, tags, newlines, Unicode and 4,000-character strings.
    - Property 4, `_classify` and `_message_for`: generated `ClientError`/`ServerError` codes and statuses, `ConnectionError`, `TimeoutError`, `OSError` and `ValueError`.
    - Property 5, `validate_mermaid`: random valid and invalid diagrams (reserved IDs, `click`, oversized graphs, chains, edge labels, `;` separators, fences), plus `strip_mermaid_fences` and `diagram_as_text` on the result.
    - Property 6, `to_markdown`: presets and random schema-valid audits with summaries including unknown lines. Output must be byte-identical. Also `fmt_usd`, `gross_display`, `net_display`, `service_coverage`, `highest_severity` and `pricing_source_line`.
    - Presets: `PRESET_NAMES`, `PRESET_DESCRIPTIONS` and every `get_preset(name).model_dump()` equal the reference.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.7, 4.9, 4.10, 4.11_
  - [x] 3.5 Checkpoint: the new tests pass against the untouched monolith
    - Run `python -m pytest -q`. All new tests pass, the Baseline criteria (a) to (c) hold, and `gemini_service.py` is still byte-identical to HEAD (`git diff --stat -- gemini_service.py` prints nothing).
    - This proves the safety nets are meaningful before any code moves. Ask the user if questions arise.
    - _Requirements: 6.1, 6.2, 6.3, 7.5_

- [x] 4. Package skeleton and guard tests
  - [x] 4.1 Create `spec2cloud/__init__.py` with a one-line docstring and no imports or re-exports
    - Run `python -c "import spec2cloud"` and `python -c "import gemini_service"`.
    - _Requirements: 1.1, 1.4, 1.5_
  - [x] 4.2 Write `tests/test_package_guards.py` with structure guards
    - An AST scan of every `spec2cloud/*.py` file finds no import of `streamlit`, `app` or `gemini_service`.
    - The package is flat: no subdirectory under `spec2cloud/` contains `.py` files.
    - The intra-package import graph built from the AST is acyclic.
    - No duplicated helpers: across `spec2cloud/*.py`, each top-level `def`, `class` and `NAME =` assignment is defined in exactly one module. This covers `_is_number`, `FALLBACK_PKR_RATE`, `BASELINE_USERS` and `DAYS_PER_MONTH`. Names re-imported with `from .x import y` are not definitions. The frozen reference is outside `spec2cloud/` and exempt.
    - Each re-exported façade object is the identical object in its owning `spec2cloud` module (`gs.X is spec2cloud.<module>.X`), checked for every frozen name except the five patch-sensitive wrappers and the stdlib or third-party imported names. The five wrappers have `__module__ == "gemini_service"`, and `ENV_PATH` is defined in `gemini_service.py`.
    - Every guard test skips with a message only while its module does not yet exist, and the final checkpoint requires that no guard is skipped.
    - _Requirements: 1.2, 1.4, 2.3, 9.4_

- [x] 5. Extract `spec2cloud/schemas.py`
  - [x] 5.1 Move the schema code verbatim from `gemini_service.py`
    - Move `BASELINE_USERS`, the schema rationale comment block, `_text`, `_items`, `_quantity`, `_exactly_three`, `Text60/80/100/300`, the models `Component`, `UsageItem`, `FreeTierStep`, `Risk`, `CloudAuditResponse`, `LineCost` and `CostSummary`, then `SEVERITY_ORDER` and `highest_severity`.
    - In `gemini_service.py`, delete the moved definitions and add one explicit `from spec2cloud.schemas import (...)` that includes the private names. Keep the remaining code unchanged.
    - _Requirements: 1.1, 1.3, 4.8, 4.12, 7.1_
  - [x] 5.2 Checkpoint after schemas
    - Run `python -c "import spec2cloud.schemas, gemini_service"` and `python -m pytest -q`. Apply pass criteria (a) to (e). Ask the user if questions arise.
    - _Requirements: 7.2, 7.3, 7.5_

- [x] 6. Extract `spec2cloud/mermaid.py`
  - [x] 6.1 Move the Mermaid code verbatim
    - Move `MAX_MERMAID_NODES`, `MAX_MERMAID_EDGES`, `FALLBACK_DIAGRAM`, `_HEADER_RE`, `_NODE_TOKEN_RE`, `_ARROW_RE`, `_RESERVED_IDS`, `_BAD_LABEL_CHARS`, `strip_mermaid_fences`, `_clean_label`, `validate_mermaid`, `_SAFE_NODE_RE`, `_SAFE_EDGE_RE` and `diagram_as_text`.
    - The module imports only `re`. Update the façade imports explicitly.
    - _Requirements: 1.1, 1.3, 4.10, 4.12, 7.1_
  - [x] 6.2 Checkpoint after Mermaid
    - Run `python -c "import spec2cloud.mermaid, gemini_service"`, then `python -m pytest tests/test_gemini_service.py tests/test_reference_equivalence.py -q`, then the full suite. Apply criteria (a) to (e).
    - _Requirements: 7.2, 7.3, 7.5_

- [x] 7. Extract `spec2cloud/pricing.py`, the single owner of `_is_number` and the shared pricing constants
  - [x] 7.1 Move the pricing code verbatim
    - Move `MIN_USERS`, `MAX_USERS`, `DAYS_PER_MONTH`, `FALLBACK_PKR_RATE`, `SCALING_NOTE`, `PERIOD_NOTE`, `FREE_TIER_NOTE`, `load_pricing` (same `@lru_cache(maxsize=1)` object), `allowed_pricing_keys`, `_is_number`, `_to_native_period`, `calculate_costs`, `service_coverage` and `pricing_source_line`.
    - The only allowed edit is the path. Implemented as `PRICING_PATH = Path(__file__).parent.with_name("pricing.json")`, which gives a value equal to the old `Path(__file__).with_name("pricing.json")` at the repo root (checked). Import `BASELINE_USERS`, `UsageItem`, `LineCost` and `CostSummary` from `spec2cloud.schemas`.
    - `SCALING_NOTE` keeps its f-string over `BASELINE_USERS`, so its value stays identical.
    - Update the façade imports. The façade's `PRICING_PATH` is the package value, not a second definition.
    - _Requirements: 1.1, 1.3, 4.1, 4.2, 4.3, 4.12, 5.1, 5.4, 7.1_
  - [x] 7.2 Checkpoint after pricing
    - Run `python -c "import spec2cloud.pricing, gemini_service"`, then `python -m pytest tests/test_golden_regression.py -q` (94 pass), then the full suite.
    - Apply criteria (a) to (e). Also run `git diff --stat -- tests/golden`, which must print nothing.
    - _Requirements: 6.1, 6.6, 6.7, 7.2, 7.3, 7.5_

- [x] 8. Extract `spec2cloud/export.py`
  - [x] 8.1 Move `gross_display`, `net_display`, `fmt_usd` and `to_markdown` verbatim
    - Import `validate_mermaid` from `spec2cloud.mermaid` and the models from `spec2cloud.schemas`. Update the façade imports.
    - _Requirements: 1.1, 4.11, 4.12, 7.1_
  - [x] 8.2 Checkpoint after export
    - Run the golden tests (Markdown byte identity), the Property 6 tests and the full suite. Apply criteria (a) to (e).
    - _Requirements: 4.11, 7.2, 7.3, 7.5_

- [x] 9. Extract `spec2cloud/presets.py`
  - [x] 9.1 Move the preset code verbatim
    - Done outside the agent session (files written 9:21:13) and adopted by the user. Verified verbatim by the byte-level check.
    - Move `SAMPLE_LABEL`, `PRESET_ASSUMPTION`, `_u`, `_risk`, `_STEP_CLOUD_RUN`, `_STEP_FIRESTORE`, `_STEP_STORAGE`, `_STEP_SECRETS`, `_PRESET_DATA`, `PRESET_NAMES`, `PRESET_DESCRIPTIONS`, `PRESETS` and `get_preset`.
    - Import `BASELINE_USERS` and `CloudAuditResponse` from `spec2cloud.schemas`. Do not change any preset text or value. Update the façade imports.
    - _Requirements: 1.1, 4.9, 4.12, 7.1_
  - [x] 9.2 Checkpoint after presets
    - Run `python -m pytest tests/test_presets_and_generation.py tests/test_golden_regression.py tests/test_app.py -q`, then the full suite. Apply criteria (a) to (e). The preset-click AppTest failures stay exactly as in the Baseline.
    - _Requirements: 7.2, 7.3, 7.5_

- [x] 10. Extract `spec2cloud/fx.py`
  - [x] 10.1 Move `RATE_URL`, `RateInfo`, `parse_rate_payload`, `fallback_rate` and `get_usd_pkr_rate` verbatim
    - Import `_is_number` and `FALLBACK_PKR_RATE` from `spec2cloud.pricing`. Define no second copy. `pricing.py` must not import `fx.py`.
    - Keep the local `import requests` inside `get_usd_pkr_rate` exactly as today. Update the façade imports.
    - _Requirements: 1.1, 3.5, 4.4, 4.12, 7.1_
  - [x] 10.2 Checkpoint after FX
    - Run the Property 2 tests, the `requests.get` patching tests, the package guard tests (single `_is_number`, acyclic graph) and the full suite. Apply criteria (a) to (e).
    - _Requirements: 3.5, 7.2, 7.3, 7.5_

- [x] 11. Extract `spec2cloud/settings.py` and keep the patch-sensitive wrappers in the façade
  - [x] 11.1 Create `spec2cloud/settings.py` per design
    - Move `DEFAULT_MODEL`, `DEFAULT_FALLBACK_MODEL`, `MIN_DESCRIPTION_CHARS`, `MAX_DESCRIPTION_CHARS` and `REQUEST_TIMEOUT_MS` verbatim, keeping the comments that record the model-ID check date.
    - Add `read_env_file(path)`, `models_from_environ()` and `api_key_from_environ(explicit=None)`. Their bodies are the existing `load_env_file`, `get_models` and `get_api_key` bodies with the `load_env_file()` call and the `path or ENV_PATH` lookup removed.
    - The module defines no `ENV_PATH`.
    - _Requirements: 1.1, 4.6, 4.12, 5.2, 7.1_
  - [x] 11.2 Replace the façade's `load_env_file`, `get_models` and `get_api_key` bodies with the thin wrappers from design.md
    - `ENV_PATH = Path(__file__).with_name(".env")` stays defined in `gemini_service.py`. The wrappers resolve `ENV_PATH` and `load_env_file` from `gemini_service` globals at call time.
    - Keep the docstrings and the exact signatures, which the `inspect.signature` test checks.
    - Deviation from the design snippet: `get_api_key` calls `load_env_file()` only when no explicit key is given, as the original did. The design's wrapper called it first, which would have changed the loader call count that `test_patch_propagation` checks.
    - _Requirements: 3.1, 3.2, 5.2, 2.1_
  - [x] 11.3 Checkpoint after settings
    - Run `python -m pytest tests/test_patch_propagation.py tests/test_settings_and_generation_compat.py tests/test_presets_and_generation.py -q`, then the full suite. Apply criteria (a) to (e).
    - _Requirements: 3.1, 3.2, 3.8, 7.2, 7.3, 7.5_

- [x] 12. Extract `spec2cloud/gemini.py`, with `run_audit` using injected callables
  - [x] 12.1 Move the Gemini code verbatim
    - Move `AuditError`, `GenerationResult`, `FALLBACK_KINDS`, `QUOTA_HONESTY`, `OFFLINE_HINT`, `SYSTEM_PROMPT`, `build_prompt`, `_classify`, `_message_for`, `_call_model` and `_finish`.
    - Keep `from google import genai`, `from google.genai import errors as genai_errors` and `from google.genai import types` in this module. Import from `schemas`, `mermaid`, `pricing` and `settings` only.
    - Add `run_audit(description, api_key=None, client=None, model=None, fallback_model=None, *, get_models, get_api_key)`. Its body is the current `generate_audit` body with only the two lookups replaced by the injected callables. `genai.Client` stays referenced through the `genai` module attribute, so patching `gs.genai.Client` is honored.
    - _Requirements: 1.1, 3.4, 3.6, 4.5, 4.6, 4.7, 4.12, 7.1_
  - [x] 12.2 Replace the façade's `generate_audit` body with the delegating wrapper from design.md
    - The wrapper keeps the exact signature and docstring, and passes the `get_models` and `get_api_key` names resolved in `gemini_service` globals at call time.
    - Re-export `genai`, `types` and `genai_errors` from `spec2cloud.gemini`.
    - _Requirements: 2.1, 2.4, 3.1, 3.2, 3.4_
  - [x] 12.3 Checkpoint after Gemini
    - Run the generation and compatibility tests, the propagation tests, the Property 3 and 4 tests and the full suite. Apply criteria (a) to (e).
    - _Requirements: 3.6, 7.2, 7.3, 7.5_

- [x] 13. Final façade tidy-up (no behavior change)
  - [x] 13.1 Make `gemini_service.py` contain only the following
    - The module docstring, updated to say it is the façade and why the five names stay here.
    - The explicit re-export imports, grouped per package module, with `# noqa: F401` where a name is re-exported only.
    - The stdlib and third-party imported names from the frozen list (`os`, `json`, `math`, `re`, `Path`, `lru_cache`, `Annotated`, `Literal`, `AfterValidator`, `BaseModel`, `Field`, `ValidationError`).
    - `ENV_PATH` and the four wrapper functions.
    - Remove nothing that is in the frozen name list.
    - _Requirements: 2.1, 2.3, 4.13_
  - [x] 13.2 Confirm no guard test is skipped and every frozen name resolves
    - Run `python -m pytest tests/test_package_guards.py tests/test_facade_surface.py -q -rs`. The output shows 0 skipped.
    - _Requirements: 1.2, 2.1, 2.3_

- [x] 14. Final verification
  - [x] 14.1 Run the full suite and compare it with the Baseline by node ID
    - Run `python -m pytest -q -rA -p no:cacheprovider` and diff the pass/fail sets against the task 1.2 record. All 181 Baseline passes still pass, the only failures are the 10 Known_Failures, and the new tests all pass. Report the new totals.
    - _Requirements: 6.1, 6.2, 6.3, 7.4_
  - [x] 14.2 Check fixture and unchanged-file integrity
    - `git diff --stat HEAD -- tests/golden` prints nothing, and `git status --porcelain tests/golden` prints nothing.
    - The unchanged-files check from task 1.3 prints nothing.
    - The golden hashes equal the task 1.1 record.
    - _Requirements: 6.6, 6.7, 2.5, 9.3_
  - [x] 14.3 Run the application smoke checks
    - Run `python -c "import gemini_service, spec2cloud.schemas, spec2cloud.mermaid, spec2cloud.pricing, spec2cloud.export, spec2cloud.presets, spec2cloud.fx, spec2cloud.settings, spec2cloud.gemini"`.
    - `tests/test_app.py` runs `app.py` through Streamlit AppTest with outcomes identical to the Baseline.
    - Optionally the user runs `streamlit run app.py` manually. Do not start it from the agent.
    - _Requirements: 6.8, 2.5, 7.2_
  - [x] 14.4 Run Ruff only if available
    - Check with `python -c "import importlib.util as u; print(bool(u.find_spec('ruff')))"` and `Get-Command ruff`. If either finds Ruff, run `ruff check` and `ruff format --check` on `gemini_service.py`, `spec2cloud/` and the new test files. Otherwise report "Ruff not installed, not run". Never install it.
    - _Requirements: 6.9, 6.10, 8.1_

- [x] 15. Final report (no file edits)
  - [x] 15.1 Write the final report in chat
    - The final package structure and each module's responsibility.
    - Files created and modified.
    - How public, private and imported-name compatibility and monkeypatch compatibility were preserved, including the private-name patching limit.
    - Test totals and failing names against the Baseline.
    - Golden fixture integrity.
    - Compromises and remaining issues: the 10 Known_Failures, design.md wording that needs a consistency update for `_is_number` and `FALLBACK_PKR_RATE`, README and steering text still describing `gemini_service.py` as the monolith.
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7_
  - [x] 15.2 Present the steering change proposals from design.md for separate approval
    - List the exact proposed wording for `.kiro/steering/structure.md`, `.kiro/steering/tech-stack.md` and the non-functional section of `.kiro/specs/spec2cloud-mvp/requirements.md`. Do not edit any of them.
    - _Requirements: 9.1, 9.2, 9.3, 9.6_
  - [x] 15.3 Do not commit
    - Report the exact `git status --short` output and ask the user whether to commit, and how to split the commits.
    - _Requirements: 9.5_

## Task Dependency Graph

Strictly sequential: each task starts only after the previous checkpoint passes, so there are no parallel waves.

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2"] },
    { "id": 3, "tasks": ["2.3", "2.4"] },
    { "id": 4, "tasks": ["3.1", "3.2", "3.3", "3.4"] },
    { "id": 5, "tasks": ["3.5"] },
    { "id": 6, "tasks": ["4.1"] },
    { "id": 7, "tasks": ["4.2"] },
    { "id": 8, "tasks": ["5.1"] },
    { "id": 9, "tasks": ["5.2"] },
    { "id": 10, "tasks": ["6.1"] },
    { "id": 11, "tasks": ["6.2"] },
    { "id": 12, "tasks": ["7.1"] },
    { "id": 13, "tasks": ["7.2"] },
    { "id": 14, "tasks": ["8.1"] },
    { "id": 15, "tasks": ["8.2"] },
    { "id": 16, "tasks": ["9.1"] },
    { "id": 17, "tasks": ["9.2"] },
    { "id": 18, "tasks": ["10.1"] },
    { "id": 19, "tasks": ["10.2"] },
    { "id": 20, "tasks": ["11.1"] },
    { "id": 21, "tasks": ["11.2"] },
    { "id": 22, "tasks": ["11.3"] },
    { "id": 23, "tasks": ["12.1"] },
    { "id": 24, "tasks": ["12.2"] },
    { "id": 25, "tasks": ["12.3"] },
    { "id": 26, "tasks": ["13.1"] },
    { "id": 27, "tasks": ["13.2"] },
    { "id": 28, "tasks": ["14.1", "14.2", "14.3", "14.4"] },
    { "id": 29, "tasks": ["15.1", "15.2", "15.3"] }
  ]
}
```
## Notes

- All test tasks are required. None are optional, because the review conditions demand them.
- Each extraction task touches `gemini_service.py` plus one new package module, which stays within the three-file rule of `vibe-rules.md`. The upfront test tasks (2 and 3) create several new test files; this task list is the plan approved for them.
- Requirement 9.5 is respected. No file is deleted or renamed, and the public API keeps every name, signature and value, verified by tasks 3.1 and 13.2.
- Out of scope: FastAPI, React and Vite, removing Streamlit, editing `pricing.json`, model IDs or steering files, installing any package, and fixing the 10 Known_Failures.
- Implementation does not start until the user approves this task list.