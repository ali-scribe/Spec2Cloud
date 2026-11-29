# Frozen reference (do not edit)

`gemini_service_v0.py` is a verbatim copy of `gemini_service.py` as committed in
`fb857ba5f55d9a4a0fb77ba4dceb2d0ba03699f7`, before the Phase 1 package split. Tests load it
under the module name `gemini_service_v0` and compare the refactored code against it. It is
not application code, imports nothing from `spec2cloud` or `gemini_service`, and is never
collected by pytest. `tests/test_reference_integrity.py` fails if it is edited.
