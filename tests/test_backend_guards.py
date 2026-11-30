"""Import boundaries between backend/, the core and Streamlit, plus requirements drift.

- spec2cloud/ never imports fastapi, starlette, uvicorn or backend.
- backend/ never imports streamlit or app, and reaches the core only through
  gemini_service (no direct spec2cloud imports).
- requirements-backend.txt stays standalone and in step with requirements.txt.
"""

import ast
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
CORE_FORBIDDEN = {"fastapi", "starlette", "uvicorn", "backend"}
BACKEND_FORBIDDEN = {"streamlit", "app", "spec2cloud"}
BACKEND_MODULES = {
    "__init__",
    "main",
    "config",
    "schemas",
    "routes",
    "services",
    "limits",
    "errors",
}


def imported_roots(path: Path) -> set[str]:
    tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    roots = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            roots |= {alias.name.split(".")[0] for alias in node.names}
        elif isinstance(node, ast.ImportFrom):
            if node.level:
                roots.add("<relative>")
            elif node.module:
                roots.add(node.module.split(".")[0])
    return roots


def violations(folder: Path, forbidden: set[str]) -> list[tuple[str, str]]:
    found = []
    for path in sorted(folder.glob("*.py")):
        for root in sorted(imported_roots(path) & forbidden):
            found.append((path.name, root))
    return found


# ------------------------------------------------------------ imports ------
def test_core_never_imports_the_web_stack_or_backend():
    assert violations(ROOT / "spec2cloud", CORE_FORBIDDEN) == []
    assert not imported_roots(ROOT / "gemini_service.py") & CORE_FORBIDDEN
    assert not imported_roots(ROOT / "app.py") & CORE_FORBIDDEN


def test_backend_never_imports_streamlit_app_or_the_core_directly():
    assert violations(ROOT / "backend", BACKEND_FORBIDDEN | {"<relative>"}) == []


def test_backend_has_only_the_planned_modules():
    found = {p.stem for p in (ROOT / "backend").glob("*.py")}
    assert found <= BACKEND_MODULES
    assert not [p for p in (ROOT / "backend").rglob("*.py") if p.parent != ROOT / "backend"]


def test_guard_detects_a_violating_file(tmp_path):
    (tmp_path / "bad.py").write_text("import fastapi\nfrom backend import main\n", encoding="utf-8")
    (tmp_path / "ok.py").write_text("import json\n", encoding="utf-8")
    assert violations(tmp_path, CORE_FORBIDDEN) == [("bad.py", "backend"), ("bad.py", "fastapi")]
    (tmp_path / "ui.py").write_text("import streamlit as st\nimport spec2cloud.pricing\n", encoding="utf-8")
    assert violations(tmp_path, BACKEND_FORBIDDEN) == [("ui.py", "spec2cloud"), ("ui.py", "streamlit")]


def test_importing_the_backend_does_not_load_streamlit():
    code = (
        "import json, sys\n"
        "import backend.main\n"
        "print(json.dumps(sorted(m for m in ('streamlit', 'app') if m in sys.modules)))\n"
    )
    result = subprocess.run(
        [sys.executable, "-c", code], cwd=ROOT, capture_output=True, text=True, timeout=120, check=False
    )
    assert result.returncode == 0, result.stderr[-2000:]
    assert json.loads(result.stdout.strip().splitlines()[-1]) == []


def test_importing_the_core_does_not_load_the_web_stack():
    code = (
        "import json, sys\n"
        "import gemini_service\n"
        "print(json.dumps(sorted(m for m in ('fastapi', 'starlette', 'uvicorn', 'backend') if m in sys.modules)))\n"
    )
    result = subprocess.run(
        [sys.executable, "-c", code], cwd=ROOT, capture_output=True, text=True, timeout=120, check=False
    )
    assert result.returncode == 0, result.stderr[-2000:]
    assert json.loads(result.stdout.strip().splitlines()[-1]) == []


# ------------------------------------------------------ requirements -------
REQ_LINE = re.compile(r"^\s*([A-Za-z0-9][A-Za-z0-9._-]*)\s*(\[[^\]]*\])?\s*(.*)$")


def parse_requirements(path: Path) -> tuple[dict[str, str], list[str]]:
    """Return ({normalised name: specifier text}, [include lines])."""
    packages, includes = {}, []
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line:
            continue
        if line.startswith("-"):
            includes.append(line)
            continue
        match = REQ_LINE.match(line)
        assert match, f"unparsable requirement line: {raw!r}"
        packages[match.group(1).lower().replace("_", "-")] = match.group(3).replace(" ", "")
    return packages, includes


def minimum(spec: str) -> tuple[int, ...] | None:
    match = re.search(r">=([0-9][0-9.]*)", spec)
    return tuple(int(p) for p in match.group(1).split(".")) if match else None


def drift_problems(core_file: Path, backend_file: Path) -> list[str]:
    core, _ = parse_requirements(core_file)
    backend, includes = parse_requirements(backend_file)
    problems = []
    if includes:
        problems.append(f"backend file includes other files: {includes}")
    if "streamlit" in backend:
        problems.append("backend file lists streamlit")
    for name, spec in core.items():
        if name == "streamlit":
            continue
        if name not in backend:
            problems.append(f"{name} missing from backend file")
            continue
        core_min, backend_min = minimum(spec), minimum(backend[name])
        if core_min and (backend_min is None or backend_min < core_min):
            problems.append(f"{name} minimum lower than requirements.txt")
    return problems


def test_backend_requirements_are_standalone_and_in_step():
    assert drift_problems(ROOT / "requirements.txt", ROOT / "requirements-backend.txt") == []
    backend, _ = parse_requirements(ROOT / "requirements-backend.txt")
    assert set(backend) == {"google-genai", "pydantic", "requests", "fastapi", "uvicorn"}
    assert backend["fastapi"] == ">=0.165,<0.166"
    assert backend["uvicorn"] == ">=0.54,<0.56"
    assert backend["pydantic"] == ">=2.14,<3"


def test_dev_requirements_add_only_httpx():
    packages, includes = parse_requirements(ROOT / "requirements-backend-dev.txt")
    assert includes == ["-r requirements-backend.txt"]
    assert packages == {"httpx": ">=0.28,<1"}


@pytest.mark.parametrize(
    ("backend_text", "expected"),
    [
        ("-r requirements.txt\nfastapi>=0.165\n", "includes other files"),
        ("streamlit>=1.59\ngoogle-genai>=1.0\npydantic>=2.0\nrequests>=2.31\n", "lists streamlit"),
        ("google-genai>=1.0\npydantic>=2.0\n", "requests missing"),
        ("google-genai>=0.9\npydantic>=2.0\nrequests>=2.31\n", "google-genai minimum lower"),
    ],
)
def test_drift_guard_detects_problems(tmp_path, backend_text, expected):
    core = tmp_path / "requirements.txt"
    core.write_text((ROOT / "requirements.txt").read_text(encoding="utf-8"), encoding="utf-8")
    backend = tmp_path / "requirements-backend.txt"
    backend.write_text(backend_text, encoding="utf-8")
    assert any(expected in p for p in drift_problems(core, backend))
