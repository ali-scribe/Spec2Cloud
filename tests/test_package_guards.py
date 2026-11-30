"""Structure guards for the spec2cloud package (Phase 1).

During the extraction, checks that need a package module skip until that
module exists. Once every module is extracted (task 13), no test here may skip.
"""

import ast
import importlib
import json
import subprocess
import sys
from pathlib import Path

import pytest

import frozen_public_names as frozen
import gemini_service

ROOT = Path(__file__).resolve().parents[1]
PKG = ROOT / "spec2cloud"
FACADE_FILE = ROOT / "gemini_service.py"
FORBIDDEN_IMPORTS = {"streamlit", "app", "gemini_service"}

# Where every non-imported, non-façade name of the old module lives (design.md
# name map, with _is_number and FALLBACK_PKR_RATE owned by pricing).
OWNERS = {
    "schemas": (
        "BASELINE_USERS",
        "_text",
        "_items",
        "_quantity",
        "_exactly_three",
        "Text60",
        "Text80",
        "Text100",
        "Text300",
        "Component",
        "UsageItem",
        "FreeTierStep",
        "Risk",
        "CloudAuditResponse",
        "LineCost",
        "CostSummary",
        "SEVERITY_ORDER",
        "highest_severity",
    ),
    "mermaid": (
        "MAX_MERMAID_NODES",
        "MAX_MERMAID_EDGES",
        "FALLBACK_DIAGRAM",
        "_HEADER_RE",
        "_NODE_TOKEN_RE",
        "_ARROW_RE",
        "_RESERVED_IDS",
        "_BAD_LABEL_CHARS",
        "strip_mermaid_fences",
        "_clean_label",
        "validate_mermaid",
        "_SAFE_NODE_RE",
        "_SAFE_EDGE_RE",
        "diagram_as_text",
    ),
    "pricing": (
        "PRICING_PATH",
        "MIN_USERS",
        "MAX_USERS",
        "DAYS_PER_MONTH",
        "FALLBACK_PKR_RATE",
        "SCALING_NOTE",
        "PERIOD_NOTE",
        "FREE_TIER_NOTE",
        "load_pricing",
        "allowed_pricing_keys",
        "_is_number",
        "_to_native_period",
        "calculate_costs",
        "service_coverage",
        "pricing_source_line",
    ),
    "export": ("gross_display", "net_display", "fmt_usd", "to_markdown"),
    "presets": (
        "SAMPLE_LABEL",
        "PRESET_ASSUMPTION",
        "_u",
        "_risk",
        "_STEP_CLOUD_RUN",
        "_STEP_FIRESTORE",
        "_STEP_STORAGE",
        "_STEP_SECRETS",
        "_PRESET_DATA",
        "PRESET_NAMES",
        "PRESET_DESCRIPTIONS",
        "PRESETS",
        "get_preset",
    ),
    "fx": ("RATE_URL", "RateInfo", "parse_rate_payload", "fallback_rate", "get_usd_pkr_rate"),
    "settings": (
        "DEFAULT_MODEL",
        "DEFAULT_FALLBACK_MODEL",
        "MIN_DESCRIPTION_CHARS",
        "MAX_DESCRIPTION_CHARS",
        "REQUEST_TIMEOUT_MS",
    ),
    "gemini": (
        "AuditError",
        "GenerationResult",
        "FALLBACK_KINDS",
        "QUOTA_HONESTY",
        "OFFLINE_HINT",
        "SYSTEM_PROMPT",
        "build_prompt",
        "_classify",
        "_message_for",
        "_call_model",
        "_finish",
    ),
}
# New package-only functions from design.md (not part of the old namespace).
EXTRA_DEFINITIONS = {
    "settings": ("read_env_file", "models_from_environ", "api_key_from_environ"),
    "gemini": ("run_audit",),
}
# Upper bound of sibling imports per module (design.md graph, plus fx -> pricing
# for the single _is_number). Every module may import less.
ALLOWED_IMPORTS = {
    "schemas": set(),
    "mermaid": {"schemas"},
    "pricing": {"schemas"},
    "export": {"schemas", "mermaid", "pricing"},
    "presets": {"schemas", "mermaid", "pricing"},
    "fx": {"pricing"},
    "settings": set(),
    "gemini": {"schemas", "mermaid", "pricing", "settings"},
}
MODULES = tuple(OWNERS)
NAME_TO_MODULE = {name: module for module, names in OWNERS.items() for name in names}


def module_file(name: str) -> Path:
    return PKG / f"{name}.py"


def require(name: str):
    if not module_file(name).is_file():
        pytest.skip(f"spec2cloud/{name}.py is not extracted yet")
    return importlib.import_module(f"spec2cloud.{name}")


def package_files() -> list[Path]:
    return sorted(PKG.glob("*.py"))


def parse(path: Path) -> ast.Module:
    return ast.parse(path.read_text(encoding="utf-8"), filename=str(path))


def top_level_definitions(tree: ast.Module) -> set[str]:
    names = set()
    for node in tree.body:
        if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef | ast.ClassDef):
            names.add(node.name)
        elif isinstance(node, ast.Assign):
            for target in node.targets:
                names |= {n.id for n in ast.walk(target) if isinstance(n, ast.Name)}
        elif isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name):
            names.add(node.target.id)
    return {n for n in names if not (n.startswith("__") and n.endswith("__"))}


def imported_roots(tree: ast.Module) -> set[str]:
    roots = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            roots |= {alias.name.split(".")[0] for alias in node.names}
        elif isinstance(node, ast.ImportFrom) and node.level == 0 and node.module:
            roots.add(node.module.split(".")[0])
    return roots


def sibling_imports(tree: ast.Module) -> set[str]:
    """spec2cloud modules imported by this module (absolute or relative)."""
    found = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom):
            parts = (node.module or "").split(".") if node.module else []
            if node.level == 1:
                found |= {parts[0]} if parts else {a.name for a in node.names}
            elif node.level == 0 and parts and parts[0] == "spec2cloud":
                found |= {parts[1]} if len(parts) > 1 else {a.name for a in node.names}
        elif isinstance(node, ast.Import):
            for alias in node.names:
                parts = alias.name.split(".")
                if parts[0] == "spec2cloud" and len(parts) > 1:
                    found.add(parts[1])
    return found


# ------------------------------------------------------------ the plan -----
def test_package_exists_and_imports():
    assert (PKG / "__init__.py").is_file()
    package = importlib.import_module("spec2cloud")
    assert Path(package.__file__).resolve() == (PKG / "__init__.py").resolve()


def test_ownership_plan_covers_every_frozen_name_exactly_once():
    owned = [name for names in OWNERS.values() for name in names]
    assert len(owned) == len(set(owned))
    groups = [set(owned), set(frozen.PATCH_SENSITIVE), set(frozen.IMPORTED_NAMES)]
    assert sum(len(g) for g in groups) == len(frozen.ALL_NAMES)
    assert set().union(*groups) == set(frozen.ALL_NAMES)
    assert set(OWNERS) == set(ALLOWED_IMPORTS)


# ------------------------------------------------------- structure ---------
def test_package_is_flat_and_has_only_planned_modules():
    nested = [p for p in PKG.rglob("*.py") if p.parent != PKG]
    assert nested == []
    assert {p.stem for p in package_files()} <= {"__init__", *MODULES}


def test_init_has_no_imports_or_definitions():
    tree = parse(PKG / "__init__.py")
    assert imported_roots(tree) == set() and sibling_imports(tree) == set()
    assert top_level_definitions(tree) == set()


@pytest.mark.parametrize("path", package_files(), ids=lambda p: p.name)
def test_package_never_imports_ui_or_the_facade(path):
    tree = parse(path)
    assert not imported_roots(tree) & FORBIDDEN_IMPORTS
    deep = [n for n in ast.walk(tree) if isinstance(n, ast.ImportFrom) and n.level > 1]
    assert deep == [], "relative imports must stay inside spec2cloud/"


def test_package_imports_follow_the_planned_graph():
    for path in package_files():
        if path.stem == "__init__":
            continue
        imports = sibling_imports(parse(path))
        assert path.stem not in imports, f"{path.name} imports itself"
        assert imports <= ALLOWED_IMPORTS[path.stem], (path.name, imports)


def test_package_import_graph_is_acyclic():
    graph = {p.stem: sibling_imports(parse(p)) for p in package_files()}
    state: dict[str, str] = {}

    def visit(node, trail):
        if state.get(node) == "done":
            return
        assert state.get(node) != "active", "import cycle: " + " -> ".join(trail + [node])
        state[node] = "active"
        for nxt in sorted(graph.get(node, ())):
            visit(nxt, trail + [node])
        state[node] = "done"

    for node in sorted(graph):
        visit(node, [])


def test_no_name_is_defined_in_two_package_modules():
    seen: dict[str, str] = {}
    duplicates = []
    for path in package_files():
        for name in top_level_definitions(parse(path)):
            if name in seen:
                duplicates.append((name, seen[name], path.name))
            seen[name] = path.name
    assert duplicates == []  # e.g. one _is_number, one FALLBACK_PKR_RATE


@pytest.mark.parametrize("module", MODULES)
def test_module_defines_exactly_its_planned_names(module):
    require(module)
    defined = top_level_definitions(parse(module_file(module)))
    assert defined == set(OWNERS[module]) | set(EXTRA_DEFINITIONS.get(module, ()))


# ------------------------------------------------------------ façade -------
@pytest.mark.parametrize("name", sorted(NAME_TO_MODULE))
def test_facade_reexports_the_package_object(name):
    owner = require(NAME_TO_MODULE[name])
    assert getattr(gemini_service, name) is getattr(owner, name)
    assert name not in top_level_definitions(parse(FACADE_FILE)), "still defined in the façade"


def test_patch_sensitive_names_are_defined_in_the_facade():
    defined = top_level_definitions(parse(FACADE_FILE))
    assert set(frozen.PATCH_SENSITIVE) <= defined
    for name in ("load_env_file", "get_models", "get_api_key", "generate_audit"):
        assert getattr(gemini_service, name).__module__ == "gemini_service", name
    assert gemini_service.ENV_PATH == ROOT / ".env"  # path value only, never opened


def test_facade_defines_only_the_patch_sensitive_names():
    missing = [m for m in MODULES if not module_file(m).is_file()]
    if missing:
        pytest.skip("not every module is extracted yet: " + ", ".join(missing))
    assert top_level_definitions(parse(FACADE_FILE)) == set(frozen.PATCH_SENSITIVE)


# ----------------------------------------------------------- runtime -------
def test_importing_the_package_loads_no_ui_or_facade():
    modules = ["spec2cloud"] + [f"spec2cloud.{m}" for m in MODULES if module_file(m).is_file()]
    code = (
        "import importlib, json, sys\n"
        f"for name in {modules!r}:\n"
        "    importlib.import_module(name)\n"
        "print(json.dumps(sorted(m for m in ('streamlit', 'gemini_service', 'app')"
        " if m in sys.modules)))\n"
    )
    result = subprocess.run(
        [sys.executable, "-c", code],
        cwd=ROOT,
        capture_output=True,
        text=True,
        timeout=120,
        check=False,
    )
    assert result.returncode == 0, result.stderr[-2000:]
    assert json.loads(result.stdout.strip().splitlines()[-1]) == []
