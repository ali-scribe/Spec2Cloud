"""Monkeypatching gemini_service.ENV_PATH and gemini_service.load_env_file.

Existing tests isolate themselves from the real .env by patching these two
names on the gemini_service module. These tests prove the patches reach
get_models, get_api_key and generate_audit, before and after the package split.

Feature: core-package-modularization, Property 7: ENV_PATH patch propagation
Feature: core-package-modularization, Property 8: load_env_file patch propagation

All .env files here are temporary and hold dummy, non-secret values.
"""

import os
import pathlib

import pytest

import compat_support as cs
import gemini_service as gs
import reference_support as rs

ORIGINAL_ENV_PATH = gs.ENV_PATH
ORIGINAL_LOAD_ENV_FILE = gs.load_env_file
GOOD = gs.get_preset("Campus Carpool FYP").model_dump()

ENV_FILES = {
    "plain": b"GEMINI_MODEL=m-a\nGEMINI_FALLBACK_MODEL=m-b\nGEMINI_API_KEY=dummy-key-1\n",
    "double_quoted": b'GEMINI_MODEL="m-dq"\nGEMINI_API_KEY="dummy-dq"\n',
    "single_quoted": b"GEMINI_MODEL='m-sq'\nGEMINI_FALLBACK_MODEL='fb-sq'\n",
    "comments": b"# comment\nGEMINI_MODEL=m-c\n  # indented comment\n",
    "blank_lines": b"\n\nGEMINI_FALLBACK_MODEL=fb-only\n\n",
    "whitespace": b"  GEMINI_MODEL =  m-ws  \n GEMINI_API_KEY= dummy-ws \n",
    "tabs": b"\tGEMINI_MODEL\t=\tm-tab\t\n",
    "equals_in_value": b"GEMINI_API_KEY=abc=def==\n",
    "placeholder_key": b"GEMINI_API_KEY=your-api-key-here\n",
    "quoted_placeholder": b'GEMINI_API_KEY="your-api-key-here"\n',
    "empty_values": b"GEMINI_MODEL=\nGEMINI_FALLBACK_MODEL=\nGEMINI_API_KEY=\n",
    "whitespace_values": b"GEMINI_MODEL=   \nGEMINI_API_KEY=   \n",
    "no_equals_line": b"NOT_A_PAIR\nGEMINI_MODEL=m-after\n",
    "duplicate_keys": b"GEMINI_MODEL=first\nGEMINI_MODEL=second\n",
    "crlf": b"GEMINI_MODEL=m-crlf\r\nGEMINI_API_KEY=dummy-crlf\r\n",
    "inline_hash": b"GEMINI_MODEL=m-x # note\n",
    "unicode": "GEMINI_MODEL=modèl-ü\n".encode(),
    "empty_file": b"",
    "only_comments": b"# a\n# GEMINI_MODEL=commented\n",
    "quoted_spaces": b'GEMINI_MODEL="  spaced  "\n',
    "mixed_quotes": b"GEMINI_MODEL=\"m-mixed'\n",
    "sentinel": b"S2C_TEST_SENTINEL=present\nGEMINI_MODEL=m-s\n",
    "no_trailing_newline": b"GEMINI_API_KEY=dummy-last",
}

# Hand-checked expectations for a few cases (the rest are compared with the
# frozen reference). Format: (models, api_key).
EXPECTED = {
    "plain": (("m-a", "m-b"), "dummy-key-1"),
    "placeholder_key": ((gs.DEFAULT_MODEL, gs.DEFAULT_FALLBACK_MODEL), None),
    "duplicate_keys": (("first", gs.DEFAULT_FALLBACK_MODEL), None),
    "quoted_spaces": (("spaced", gs.DEFAULT_FALLBACK_MODEL), None),
    "empty_file": ((gs.DEFAULT_MODEL, gs.DEFAULT_FALLBACK_MODEL), None),
}


@pytest.fixture(autouse=True)
def isolated(monkeypatch, tmp_path):
    """Like the existing autouse fixtures: point ENV_PATH at a missing file."""
    monkeypatch.setattr(gs, "ENV_PATH", tmp_path / "missing.env")
    yield from cs.env_guard()


@pytest.fixture
def ref(monkeypatch, tmp_path):
    return rs.isolated_reference(monkeypatch, tmp_path)


def write_env(tmp_path, name: str, data: bytes) -> pathlib.Path:
    path = tmp_path / f"{name}.env"
    path.write_bytes(data)
    return path


def same_path(a, b) -> bool:
    return os.path.normcase(os.path.abspath(a)) == os.path.normcase(os.path.abspath(b))


class FileSpy:
    """Records Path.is_file and Path.read_text calls; refuses to read the real .env."""

    def __init__(self, monkeypatch):
        self.calls: list[tuple[str, pathlib.Path]] = []
        is_file, read_text = pathlib.Path.is_file, pathlib.Path.read_text

        def spy_is_file(path, *a, **k):
            self.calls.append(("is_file", path))
            return is_file(path, *a, **k)

        def spy_read_text(path, *a, **k):
            self.calls.append(("read_text", path))
            if same_path(path, cs.REAL_ENV):
                raise AssertionError("the real .env must never be read in tests")
            return read_text(path, *a, **k)

        monkeypatch.setattr(pathlib.Path, "is_file", spy_is_file)
        monkeypatch.setattr(pathlib.Path, "read_text", spy_read_text)

    def touched(self, path) -> bool:
        return any(same_path(p, path) for _, p in self.calls)

    def env_reads(self) -> list:
        return [(op, p) for op, p in self.calls if str(p).endswith(".env")]


def config(module):
    return module.get_models(), module.get_api_key()


# ------------------------------------------------ ENV_PATH propagation ------
@pytest.mark.parametrize("case", list(ENV_FILES))
def test_env_path_patch_reaches_get_models_and_get_api_key(
    ref, monkeypatch, tmp_path, case
):
    path = write_env(tmp_path, case, ENV_FILES[case])
    monkeypatch.setattr(gs, "ENV_PATH", path)
    live = config(gs)
    cs.clear_env()
    monkeypatch.setattr(ref, "ENV_PATH", path)
    assert live == config(ref)
    if case in EXPECTED:
        assert live == EXPECTED[case]


@pytest.mark.parametrize("case", list(ENV_FILES))
def test_env_path_patch_reaches_generate_audit(ref, monkeypatch, tmp_path, case):
    path = write_env(tmp_path, case, ENV_FILES[case])
    monkeypatch.setattr(gs, "ENV_PATH", path)
    live = cs.call_generate(gs, cs.DESC, [GOOD])
    expected_primary = gs.get_models()[0]
    cs.clear_env()
    monkeypatch.setattr(ref, "ENV_PATH", path)
    assert live == cs.call_generate(ref, cs.DESC, [GOOD])
    assert live[1] == [expected_primary]
    if case == "plain":
        assert live[1] == ["m-a"]


def test_missing_env_path_never_consults_the_real_env(monkeypatch):
    spy = FileSpy(monkeypatch)
    assert gs.get_models() == (gs.DEFAULT_MODEL, gs.DEFAULT_FALLBACK_MODEL)
    assert gs.get_api_key() is None
    with pytest.raises(gs.AuditError) as err:
        gs.generate_audit(cs.DESC)
    assert err.value.kind == "missing_key"
    assert spy.touched(gs.ENV_PATH)  # the patched path was checked...
    assert not spy.touched(cs.REAL_ENV)  # ...and the real .env never was
    assert not [c for c in spy.calls if c[0] == "read_text"]


def test_env_path_is_looked_up_at_call_time(monkeypatch, tmp_path):
    first = write_env(tmp_path, "first", b"GEMINI_MODEL=model-first\n")
    second = write_env(tmp_path, "second", b"GEMINI_MODEL=model-second\n")
    monkeypatch.setattr(gs, "ENV_PATH", first)
    assert gs.get_models()[0] == "model-first"
    cs.clear_env()
    monkeypatch.setattr(gs, "ENV_PATH", second)
    assert gs.get_models()[0] == "model-second"
    cs.clear_env()
    assert cs.call_generate(gs, cs.DESC, [GOOD])[1] == ["model-second"]


def test_load_env_file_defaults_to_env_path_and_explicit_path_wins(
    monkeypatch, tmp_path
):
    default = write_env(tmp_path, "default", b"S2C_TEST_SENTINEL=from-default\n")
    explicit = write_env(tmp_path, "explicit", b"S2C_TEST_SENTINEL=from-explicit\n")
    monkeypatch.setattr(gs, "ENV_PATH", default)
    assert gs.load_env_file() is None
    assert os.environ["S2C_TEST_SENTINEL"] == "from-default"
    cs.clear_env()
    assert gs.load_env_file(explicit) is None
    assert os.environ["S2C_TEST_SENTINEL"] == "from-explicit"


def test_load_env_file_keeps_setdefault_semantics(ref, monkeypatch, tmp_path):
    path = write_env(
        tmp_path, "mixed", b"GEMINI_MODEL=from-file\nS2C_TEST_OTHER=added\n"
    )
    results = []
    for module in (gs, ref):
        cs.clear_env()
        os.environ["GEMINI_MODEL"] = "from-real-environment"
        monkeypatch.setattr(module, "ENV_PATH", path)
        results.append((module.get_models(), os.environ.get("S2C_TEST_OTHER")))
    assert results[0] == results[1]
    assert results[0] == (("from-real-environment", gs.DEFAULT_FALLBACK_MODEL), "added")


# ------------------------------------------- load_env_file propagation ------
class LoaderSpy:
    def __init__(self, sets: dict | None = None):
        self.calls: list[tuple] = []
        self.sets = sets or {}

    def __call__(self, *args, **kwargs):
        self.calls.append((args, kwargs))
        for key, value in self.sets.items():
            os.environ.setdefault(key, value)


def loader_call_counts(module, monkeypatch) -> dict:
    counts = {}
    scenarios = {
        "get_models": lambda: module.get_models(),
        "get_api_key": lambda: module.get_api_key(),
        "get_api_key_explicit": lambda: module.get_api_key("  explicit  "),
        "generate_no_client": lambda: module.generate_audit(cs.DESC),
        "generate_with_client": lambda: module.generate_audit(
            cs.DESC, client=cs.FakeClient(GOOD)
        ),
    }
    for name, run in scenarios.items():
        spy = LoaderSpy()
        monkeypatch.setattr(module, "load_env_file", spy)
        try:
            run()
        except module.AuditError as err:
            assert err.kind == "missing_key", name
        counts[name] = spy.calls
    return counts


def test_load_env_file_patch_is_the_loader_used(ref, monkeypatch):
    live = loader_call_counts(gs, monkeypatch)
    assert live == {
        "get_models": [((), {})],
        "get_api_key": [((), {})],
        "get_api_key_explicit": [],  # an explicit key returns before any .env lookup
        "generate_no_client": [((), {}), ((), {})],  # models, then key
        "generate_with_client": [((), {})],  # models only; no key needed
    }
    assert live == loader_call_counts(ref, monkeypatch)


def test_load_env_file_patch_values_are_used(ref, monkeypatch):
    sets = {"GEMINI_MODEL": "from-spy", "GEMINI_API_KEY": "spy-dummy-key"}
    for module in (gs, ref):
        cs.clear_env()
        monkeypatch.setattr(module, "load_env_file", LoaderSpy(sets))
        assert module.get_models() == ("from-spy", gs.DEFAULT_FALLBACK_MODEL)
        assert module.get_api_key() == "spy-dummy-key"
        cs.clear_env()
        assert cs.call_generate(module, cs.DESC, [GOOD])[1] == ["from-spy"]


def test_patched_loader_means_no_env_file_is_read(monkeypatch, tmp_path):
    existing = write_env(tmp_path, "would-be-read", b"GEMINI_MODEL=from-file\n")
    monkeypatch.setattr(gs, "ENV_PATH", existing)
    monkeypatch.setattr(gs, "load_env_file", LoaderSpy())
    spy = FileSpy(monkeypatch)
    assert gs.get_models() == (gs.DEFAULT_MODEL, gs.DEFAULT_FALLBACK_MODEL)
    assert gs.get_api_key() is None
    cs.call_generate(gs, cs.DESC, [GOOD])
    with pytest.raises(gs.AuditError):
        gs.generate_audit(cs.DESC)
    assert spy.env_reads() == []
    assert not spy.touched(existing)


def test_generate_audit_reads_models_then_key_through_module_names(ref, monkeypatch):
    for module in (gs, ref):
        order = []
        real_models, real_key = module.get_models, module.get_api_key

        def models(real=real_models):
            order.append("get_models")
            return real()

        def key(explicit=None, real=real_key):
            order.append("get_api_key")
            return real(explicit)

        monkeypatch.setattr(module, "get_models", models)
        monkeypatch.setattr(module, "get_api_key", key)
        with pytest.raises(module.AuditError) as err:
            module.generate_audit(cs.DESC)
        assert err.value.kind == "missing_key"
        assert order == ["get_models", "get_api_key"], module.__name__


# ---------------------------------------------------------------- undo -----
def test_monkeypatch_undo_restores_the_original_objects(tmp_path):
    before_path, before_loader = gs.ENV_PATH, gs.load_env_file
    assert before_loader is ORIGINAL_LOAD_ENV_FILE
    assert ORIGINAL_ENV_PATH == rs.ROOT / ".env"  # path value only, never opened
    with pytest.MonkeyPatch.context() as mp:
        mp.setattr(gs, "ENV_PATH", tmp_path / "other.env")
        mp.setattr(gs, "load_env_file", LoaderSpy())
        assert gs.ENV_PATH == tmp_path / "other.env"
        assert isinstance(gs.load_env_file, LoaderSpy)
    assert gs.ENV_PATH is before_path
    assert gs.load_env_file is before_loader
