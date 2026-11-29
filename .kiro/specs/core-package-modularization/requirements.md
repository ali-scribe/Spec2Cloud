# Requirements Document

## Introduction

This is Phase 1 of the Streamlit-to-React/FastAPI migration of Spec2Cloud. It is a purely structural refactor. The monolithic `gemini_service.py` (about 1,500 lines) is split into a small Python package of single-responsibility modules. `app.py`, all existing tests, and all observable behavior stay unchanged. No features are added and no bugs are fixed.

The result lets a later FastAPI layer import the core logic without Streamlit and without a 1,500-line module.

Out of scope: FastAPI, React, Vite, authentication, databases, new pricing data, changes to `pricing.json`, changes to Gemini model IDs, removal of Streamlit, and any frontend change.

## Glossary

- **Core_Package**: The new Python package that holds the logic currently in `gemini_service.py`.
- **Facade**: The top-level `gemini_service` module, kept so `import gemini_service as gs` and `from gemini_service import ...` continue to work.
- **Public_Name**: Any name (function, class, constant, module attribute) currently defined or imported at the top level of `gemini_service.py` and used by `app.py`, the tests, or both.
- **Settings_State**: The module-level values and functions that control environment loading, namely `ENV_PATH` and `load_env_file`, together with `get_models`, `get_api_key` and the code in `generate_audit` that reads them.
- **Repo_Root**: The directory that contains `app.py`, `pricing.json` and `.env`.
- **Baseline**: The test result before Phase 1: 181 passed, 10 failed, 0 skipped.
- **Known_Failures**: The 10 tests in `tests/test_app.py` that fail in the Baseline: `test_preset_click_shows_full_offline_audit` (3 presets), `test_severity_tags_use_words`, `test_exact_model_attribution_with_fallback`, `test_model_attribution_without_fallback`, `test_controls_are_rendered_disabled_when_busy`, `test_failure_marks_previous_result_as_stale`, `test_stale_flag_clears_after_a_new_success`, `test_theme_never_touches_session_state_across_interactions`.
- **Golden_Tests**: The 94 tests in `tests/test_golden_regression.py`, which use `tests/golden_support.py` and the fixtures in `tests/golden/` committed in `fb857ba5f55d9a4a0fb77ba4dceb2d0ba03699f7`.
- **Golden_Fixtures**: The files in `tests/golden/`.
- **Maintainer**: The developer preparing the backend for FastAPI.
- **Steering_Files**: The files under `.kiro/steering/` and the MVP spec at `.kiro/specs/spec2cloud-mvp/requirements.md`.

## Requirements

### Requirement 1: Modular separation of responsibilities

**User Story:** As a Maintainer, I want each responsibility of `gemini_service.py` in its own module, so that a FastAPI layer can import the core logic without the whole monolith.

#### Acceptance Criteria

1. THE Core_Package SHALL separate the following responsibilities into distinct modules: schemas (Pydantic models and validators), pricing, Mermaid handling, presets, Markdown export and display formatting, exchange rate (FX), Gemini generation (prompt, SDK calls, fallback, error classification), and settings and environment handling.
2. THE Core_Package SHALL contain no import of `streamlit` in any module.
3. THE Core_Package SHALL place the display helpers (`diagram_as_text`, `highest_severity`, `service_coverage`, `pricing_source_line`) in the module whose responsibility they belong to, as decided in the design phase.
4. THE Core_Package SHALL use a flat structure with no more than one level of package nesting.
5. THE Core_Package SHALL introduce no abstract base classes, registries, dependency-injection containers, or other abstractions that the current code does not already use.
6. IF the design phase proposes a module structure that differs from the responsibilities listed in criterion 1, THEN THE design document SHALL state the justification for the difference.

### Requirement 2: Backward-compatible imports

**User Story:** As a Maintainer, I want existing imports to keep working, so that `app.py` and the tests need no change during this phase.

#### Acceptance Criteria

1. THE Facade SHALL expose every Public_Name with its current name, signature, and value.
2. WHEN `import gemini_service as gs` is executed, THE Facade SHALL provide every `gs.` attribute that `app.py` uses, including `generate_audit`, `get_models`, `get_api_key`, `get_usd_pkr_rate`, `calculate_costs`, `validate_mermaid`, `diagram_as_text`, `service_coverage`, `to_markdown`, `get_preset`, `PRESET_NAMES`, `PRESET_DESCRIPTIONS`, `SAMPLE_LABEL`, `BASELINE_USERS`, `MIN_USERS`, `MAX_USERS`, `MAX_DESCRIPTION_CHARS`, `AuditError`, `CloudAuditResponse`, `fmt_usd`, `gross_display`, `net_display`, `highest_severity`, and `pricing_source_line`.
3. WHEN `from gemini_service import <Public_Name>` is executed, THE Facade SHALL return the same object that `gs.<Public_Name>` returns.
4. THE Facade SHALL expose `genai` as the `google.genai` module object.
5. THE application SHALL run `app.py` without modification.
6. IF `app.py` requires a change to work with the Core_Package, THEN THE Maintainer SHALL document the minimal change and obtain explicit user approval before making it.

### Requirement 3: Monkeypatch compatibility

**User Story:** As a Maintainer, I want the existing test patches to keep taking effect, so that the tests keep verifying the real behavior without being rewritten.

#### Acceptance Criteria

1. WHEN a test sets `gs.ENV_PATH` with `monkeypatch.setattr`, THE `get_models`, `get_api_key` and `generate_audit` functions SHALL read the `.env` file at the patched path.
2. WHEN a test replaces `gs.load_env_file` with `monkeypatch.setattr`, THE `get_models`, `get_api_key` and `generate_audit` functions SHALL call the replacement and SHALL NOT read the `.env` file.
3. WHEN a test replaces `gs.generate_audit` or `gs.get_usd_pkr_rate` with `monkeypatch.setattr`, THE `app.py` module SHALL call the replacement through its `gs.` reference.
4. WHEN a test replaces `gs.genai.Client` with `monkeypatch.setattr`, THE `generate_audit` function SHALL construct its client from the replacement.
5. WHEN a test replaces `requests.get` with `monkeypatch.setattr`, THE `get_usd_pkr_rate` function SHALL call the replacement.
6. WHEN a test calls `gs.generate_audit`, `gs.build_prompt`, `gs.load_pricing`, `gs.PRESETS` or `gs.GenerationResult` with fake clients or fixtures, THE Facade SHALL return results identical to the Baseline.
7. THE design document SHALL identify the Settings_State as the compatibility risk, present the viable options for keeping the patches effective with their trade-offs, and recommend one for user approval.
8. THE existing tests SHALL pass with the same results as the Baseline, without edits to patch targets or test code.

### Requirement 4: Strict behavior preservation

**User Story:** As a Maintainer, I want the moved code to behave exactly as before, so that the refactor introduces no regressions.

#### Acceptance Criteria

1. THE Core_Package SHALL keep the pricing formulas and free-allowance logic of `calculate_costs` unchanged.
2. THE Core_Package SHALL keep the line cost status classification (`paid`, `within_free_allowance`, `unknown_price`, `unknown_allowance`) unchanged.
3. IF a price is unknown, THEN THE Core_Package SHALL report the cost as unknown and SHALL NOT report it as zero.
4. THE Core_Package SHALL keep the USD/PKR rate behavior of `get_usd_pkr_rate`, `parse_rate_payload` and `fallback_rate` unchanged.
5. THE Core_Package SHALL keep `SYSTEM_PROMPT` text and `build_prompt` output text identical to the Baseline for the same inputs.
6. THE Core_Package SHALL keep model selection, model fallback order, and the default model constants unchanged.
7. THE Core_Package SHALL keep `_classify` error mapping and the user-facing messages from `_message_for` unchanged.
8. THE Core_Package SHALL keep Pydantic field constraints and validators unchanged, and THE schema sent to Gemini SHALL contain no JSON-schema bounds beyond those in the Baseline.
9. THE Core_Package SHALL keep preset names, descriptions, and values unchanged.
10. THE Core_Package SHALL keep Mermaid validation rules and `FALLBACK_DIAGRAM` unchanged.
11. THE `to_markdown` function SHALL produce output byte-for-byte identical to the Baseline for the same inputs.
12. THE Core_Package SHALL contain code moved from `gemini_service.py` with only the modifications that imports and module boundaries require.
13. THE Core_Package SHALL include no unrelated bug fix, rename, or cleanup.

### Requirement 5: File-location invariants and secret safety

**User Story:** As a Maintainer, I want data and secret files to stay where they are, so that moving code does not change which files are read.

#### Acceptance Criteria

1. THE Core_Package SHALL resolve `pricing.json` to the file at the Repo_Root, the same file as in the Baseline.
2. THE Core_Package SHALL resolve the default `ENV_PATH` to the `.env` file at the Repo_Root, the same file as in the Baseline.
3. THE `pricing.json` and `.env` files SHALL remain at the Repo_Root.
4. WHEN code is moved into a subdirectory, THE Core_Package SHALL compute those paths so they do not resolve relative to the subdirectory.
5. THE Maintainer SHALL NOT read, print, log, or commit the contents of `.env` during this phase.

### Requirement 6: Test verification

**User Story:** As a Maintainer, I want the full test suite to prove nothing changed, so that I can trust the refactor.

#### Acceptance Criteria

1. WHEN the full suite is run after the refactor, THE Golden_Tests SHALL all pass (94 of 94).
2. WHEN the full suite is run after the refactor, THE tests that passed in the Baseline SHALL all pass (181 of 181).
3. WHEN the full suite is run after the refactor, THE failing tests SHALL be exactly the Known_Failures, compared by test name against the Baseline.
4. IF a test outside the Known_Failures fails, THEN THE Maintainer SHALL treat the refactor as incomplete and fix the Core_Package, not the test.
5. THE Maintainer SHALL NOT skip, weaken, delete, or rewrite any existing test.
6. THE Golden_Fixtures SHALL remain byte-identical to commit `fb857ba5f55d9a4a0fb77ba4dceb2d0ba03699f7`, verified with `git diff` and `git status`.
7. THE Maintainer SHALL NOT regenerate the Golden_Fixtures.
8. WHEN `app.py` is imported after the refactor, THE application SHALL load the Core_Package through the Facade without error.
9. WHERE Ruff is already installed in the environment, THE Maintainer SHALL run it on the changed files.
10. THE Maintainer SHALL NOT install Ruff or any other tool.

### Requirement 7: Incremental delivery

**User Story:** As a Maintainer, I want the extraction in small verified steps, so that any regression is traceable to one step.

#### Acceptance Criteria

1. THE implementation SHALL extract one responsibility per step.
2. WHEN a step is complete, THE application SHALL import and run with `app.py` unchanged.
3. WHEN a step is complete, THE Maintainer SHALL run the tests relevant to the extracted responsibility and compare results with the Baseline.
4. WHEN the final step is complete, THE Maintainer SHALL run the full suite and compare results with the Baseline.
5. IF a step produces a result that differs from the Baseline, THEN THE Maintainer SHALL stop and resolve the difference before starting the next step.

### Requirement 8: Scope constraints

**User Story:** As a Maintainer, I want the phase limited to the structural split, so that later phases start from a clean base.

#### Acceptance Criteria

1. THE implementation SHALL NOT add or install any dependency.
2. THE implementation SHALL NOT add FastAPI, React, or Vite code or configuration.
3. THE implementation SHALL keep Streamlit and `app.py` in place.
4. THE implementation SHALL NOT modify any frontend file.
5. THE implementation SHALL NOT modify `pricing.json`.
6. THE implementation SHALL NOT add authentication, a database, or new pricing data.
7. THE implementation SHALL keep every Gemini model ID unchanged.
8. THE implementation SHALL NOT introduce design patterns beyond those the module split requires.

### Requirement 9: Steering alignment

**User Story:** As a Maintainer, I want steering conflicts surfaced and resolved with approval, so that the new package structure does not contradict project rules.

#### Acceptance Criteria

1. THE design document SHALL list each conflict between the Core_Package structure and the Steering_Files, naming the file and the statement. The known conflicts are: `.kiro/steering/structure.md` ("Exactly four application files", "ask before adding a module", and its four-file tree), the "File responsibilities" section of `.kiro/steering/tech-stack.md`, and the file restriction in the non-functional requirements of `.kiro/specs/spec2cloud-mvp/requirements.md`.
2. THE design document SHALL propose the smallest wording change that resolves each conflict.
3. THE Maintainer SHALL NOT edit any Steering_File until the user approves the proposed changes.
4. THE Maintainer SHALL present a short plan and obtain user approval before touching more than three files, as `vibe-rules.md` requires.
5. THE Maintainer SHALL obtain user approval before deleting or renaming any file or changing any public API.
6. THE Maintainer SHALL defer the full React-migration steering changes to a later phase.

### Requirement 10: Final report

**User Story:** As a Maintainer, I want a final report, so that I can review what changed and what remains.

#### Acceptance Criteria

1. WHEN the final step is complete, THE Maintainer SHALL produce a report that states the final package structure.
2. THE report SHALL list the files created and the files modified.
3. THE report SHALL state the responsibility of each module.
4. THE report SHALL explain how backward compatibility and monkeypatch compatibility were preserved.
5. THE report SHALL compare the final test results with the Baseline by count and by the names of the failing tests.
6. THE report SHALL state the result of the Golden_Fixtures integrity check.
7. THE report SHALL list any compromise and any remaining issue.
