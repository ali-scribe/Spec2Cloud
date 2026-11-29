"""Guards for the frozen reference in tests/reference/.

The reference must stay a verbatim copy of gemini_service.py at commit
fb857ba, must not share code with the live modules, and must never read .env.
"""

import ast
import hashlib
import inspect
import shutil
import subprocess

import pytest

import frozen_public_names as frozen
import gemini_service
import reference_support as rs

BASE_COMMIT = "fb857ba5f55d9a4a0fb77ba4dceb2d0ba03699f7"
# SHA-256 of the committed blob (LF line endings). Git may check the file out
# with CRLF on Windows (core.autocrlf), so the check normalises line endings.
REFERENCE_SHA256 = "cc67f3388b317771a86ed97e356f650c9cf3b56f5924f0b9cfb80fe8265a3840"
FORBIDDEN_IMPORTS = {"spec2cloud", "gemini_service", "app", "streamlit"}


@pytest.fixture
def ref(monkeypatch, tmp_path):
    return rs.isolated_reference(monkeypatch, tmp_path)


def normalised(data: bytes) -> bytes:
    return data.replace(b"\r\n", b"\n")


def test_reference_file_hash_is_unchanged():
    data = normalised(rs.REFERENCE_FILE.read_bytes())
    assert hashlib.sha256(data).hexdigest() == REFERENCE_SHA256


def test_reference_equals_the_committed_pre_refactor_file():
    if shutil.which("git") is None:
        pytest.skip("git is not available to read the base commit")
    result = subprocess.run(
        ["git", "cat-file", "blob", f"{BASE_COMMIT}:gemini_service.py"],
        cwd=rs.ROOT,
        capture_output=True,
        check=False,
    )
    if result.returncode != 0:
        pytest.skip(f"base commit {BASE_COMMIT[:7]} is not in this clone")
    assert normalised(rs.REFERENCE_FILE.read_bytes()) == normalised(result.stdout)


def test_reference_imports_nothing_from_the_live_code():
    tree = ast.parse(rs.REFERENCE_FILE.read_text(encoding="utf-8"))
    imported = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            imported |= {alias.name.split(".")[0] for alias in node.names}
        elif isinstance(node, ast.ImportFrom):
            imported.add((node.module or "").split(".")[0])
            if node.level:
                imported.add("<relative import>")
    assert not imported & (FORBIDDEN_IMPORTS | {"<relative import>"}), imported


def test_reference_is_a_separate_module_with_its_own_objects(ref):
    assert ref is not gemini_service
    assert ref.__name__ == rs.REFERENCE_NAME
    assert ref.calculate_costs is not gemini_service.calculate_costs
    assert ref.calculate_costs.__module__ == rs.REFERENCE_NAME
    assert ref.CloudAuditResponse is not gemini_service.CloudAuditResponse
    for name in frozen.PUBLIC_FUNCTIONS:
        fn = getattr(ref, name)
        assert fn is not getattr(gemini_service, name), name
        assert fn.__module__ == rs.REFERENCE_NAME, name
        assert inspect.getsourcefile(inspect.unwrap(fn)) == str(rs.REFERENCE_FILE)


def test_reference_paths_point_at_real_pricing_and_no_env(ref):
    assert ref.PRICING_PATH.resolve() == (rs.ROOT / "pricing.json").resolve()
    assert ref.PRICING_PATH.is_file()
    assert not ref.ENV_PATH.exists()
    assert not rs.NO_ENV_FILE.exists()
    assert ref.allowed_pricing_keys() == gemini_service.allowed_pricing_keys()


def test_frozen_name_list_matches_the_reference_namespace(ref):
    names = {k for k in vars(ref) if not (k.startswith("__") and k.endswith("__"))}
    assert set(frozen.ALL_NAMES) == names
    assert len(frozen.ALL_NAMES) == len(set(frozen.ALL_NAMES))
    assert list(frozen.ALL_NAMES) == sorted(frozen.ALL_NAMES)


def test_frozen_categories_are_consistent(ref):
    groups = (
        frozen.PUBLIC_FUNCTIONS,
        frozen.CLASSES,
        frozen.IMPORTED_NAMES,
        frozen.PATCH_SENSITIVE,
    )
    for group in groups:
        assert set(group) <= set(frozen.ALL_NAMES)
    for name in frozen.PUBLIC_FUNCTIONS:
        fn = getattr(ref, name)
        assert not name.startswith("_") and callable(fn), name
        assert inspect.isfunction(inspect.unwrap(fn)), name
    for name in frozen.CLASSES:
        assert isinstance(getattr(ref, name), type), name
        assert getattr(ref, name).__module__ == rs.REFERENCE_NAME, name
    for name in frozen.IMPORTED_NAMES:
        module = getattr(getattr(ref, name), "__module__", None) or getattr(
            getattr(ref, name), "__name__", ""
        )
        assert module != rs.REFERENCE_NAME, name
