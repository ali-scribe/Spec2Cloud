"""Spec2Cloud Mermaid safety: fence stripping, validation and plain-text view.

Moved verbatim from gemini_service.py in Phase 1. validate_mermaid rebuilds
the diagram from parsed nodes and edges, so no free-form model text reaches
the renderer; any problem returns FALLBACK_DIAGRAM.
"""

import re

MAX_MERMAID_NODES = 15
MAX_MERMAID_EDGES = 30
FALLBACK_DIAGRAM = (
    "graph TD\n"
    'A["User browser"]\n'
    'B["Web app"]\n'
    'C["Backend API"]\n'
    'D["Database"]\n'
    'E["File storage"]\n'
    "A --> B\n"
    "B --> C\n"
    "C --> D\n"
    "C --> E"
)


# --------------------------------------------------------------- mermaid ----
_HEADER_RE = re.compile(r"^(graph|flowchart)\s+(TD|TB|LR|RL|BT)$", re.IGNORECASE)
# A node id, optionally with a label in [..], ["..."], (..), ((..)), {..} or ([..]).
_NODE_TOKEN_RE = re.compile(
    r"^([A-Za-z][A-Za-z0-9_]{0,29})\s*"
    r'(?:\[\(?"?([^\[\]"]{0,80})"?\)?\]|[({]{1,2}\[?"?([^(){}\[\]"]{0,80})"?\]?[)}]{1,2})?$'
)
_ARROW_RE = re.compile(r"\s*-->\s*(?:\|([^|]{0,40})\|\s*)?")
_RESERVED_IDS = {
    "end",
    "graph",
    "subgraph",
    "click",
    "style",
    "class",
    "classdef",
    "linkstyle",
    "default",
}
_BAD_LABEL_CHARS = re.compile(r"[^A-Za-z0-9 ./&+:,_()\-]")


def strip_mermaid_fences(text: str) -> str:
    """Remove accidental markdown fences and a stray leading 'mermaid' word."""
    text = (text or "").strip()
    if "\n" not in text and "\\n" in text:
        text = text.replace("\\n", "\n")
    lines = [ln for ln in text.splitlines() if not ln.strip().startswith("```")]
    while lines and not lines[0].strip():
        lines.pop(0)
    if lines and lines[0].strip().lower() == "mermaid":
        lines.pop(0)
    return "\n".join(lines).strip()


def _clean_label(label: str | None, fallback: str) -> str:
    cleaned = _BAD_LABEL_CHARS.sub(" ", label or "")
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned or fallback


def validate_mermaid(source: str) -> tuple[str, bool, str]:
    """Return (safe_diagram, is_original_valid, reason).

    The output is rebuilt from parsed nodes and edges, so no free-form text
    from the model reaches the renderer. Any problem returns FALLBACK_DIAGRAM.
    """
    text = strip_mermaid_fences(source)
    # Statements may be split by new lines or by ';' (Gemini often uses both).
    lines = [s.strip() for ln in text.splitlines() for s in ln.split(";") if s.strip()]
    if not lines or not _HEADER_RE.match(lines[0]):
        return FALLBACK_DIAGRAM, False, "diagram must start with 'graph TD'"
    # The header is always rewritten as 'graph TD'; the direction is normalised.

    labels: dict[str, str] = {}
    order: list[str] = []
    edges: list[tuple[str, str, str]] = []

    def register(node_id: str, label: str | None) -> bool:
        if node_id.lower() in _RESERVED_IDS:
            return False
        if node_id not in labels:
            labels[node_id] = _clean_label(label, node_id)
            order.append(node_id)
        elif label:
            labels[node_id] = _clean_label(label, labels[node_id])
        return True

    for line in lines[1:]:
        # "A[x] --> B --> C" splits into [node, edge_label, node, edge_label, node].
        parts = _ARROW_RE.split(line)
        nodes = []
        for token in parts[0::2]:
            match = _NODE_TOKEN_RE.match(token.strip())
            if not match:
                return FALLBACK_DIAGRAM, False, "unsupported syntax in diagram"
            node_id, square, other = match.groups()
            if not register(node_id, square if square is not None else other):
                return FALLBACK_DIAGRAM, False, "reserved word used as node id"
            nodes.append(node_id)
        edge_labels = parts[1::2]
        for i, edge_text in enumerate(edge_labels):
            edges.append((nodes[i], nodes[i + 1], _clean_label(edge_text, "")))

    if not order or not edges:
        return FALLBACK_DIAGRAM, False, "diagram has no connections"
    if len(order) > MAX_MERMAID_NODES or len(edges) > MAX_MERMAID_EDGES:
        return FALLBACK_DIAGRAM, False, "diagram is too large"

    out = ["graph TD"] + [f'{n}["{labels[n]}"]' for n in order]
    for a, b, edge_text in edges:
        out.append(f"{a} -->|{edge_text}| {b}" if edge_text else f"{a} --> {b}")
    return "\n".join(out), True, "ok"


# ------------------------------------------------------------ diagram text ----
_SAFE_NODE_RE = re.compile(r'^([A-Za-z]\w*)\["([^"]*)"\]$')
_SAFE_EDGE_RE = re.compile(r"^([A-Za-z]\w*) -->(?:\|([^|]*)\|)? ([A-Za-z]\w*)$")


def diagram_as_text(safe_diagram: str) -> list[str]:
    """Readable 'A -> B' lines from a diagram already rebuilt by validate_mermaid."""
    labels: dict[str, str] = {}
    lines: list[str] = []
    for raw in safe_diagram.splitlines()[1:]:
        node = _SAFE_NODE_RE.match(raw)
        if node:
            labels[node.group(1)] = node.group(2)
            continue
        edge = _SAFE_EDGE_RE.match(raw)
        if edge:
            a, text, b = edge.groups()
            via = f" ({text})" if text else ""
            lines.append(f"{labels.get(a, a)} → {labels.get(b, b)}{via}")
    return lines
