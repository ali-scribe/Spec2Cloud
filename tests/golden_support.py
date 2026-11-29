"""Shared builders for the golden regression fixtures (Phase 0).

The fixtures freeze the output of the existing pricing engine and Markdown
export. Nothing here calls Gemini or the network, and the exchange rate is
fixed so results are deterministic.
"""

import json
from pathlib import Path

import gemini_service as gs

GOLDEN_DIR = Path(__file__).parent / "golden"
RATE_PKR = 278.0
USER_COUNTS = [100, 5_000, 20_000, 100_000]
PRESETS = list(gs.PRESET_NAMES)


def slug(name: str) -> str:
    return name.lower().replace(" ", "-")


def stem(preset: str, users: int) -> str:
    return f"{slug(preset)}__{users}"


def json_path(preset: str, users: int) -> Path:
    return GOLDEN_DIR / f"{stem(preset, users)}.json"


def md_path(preset: str, users: int) -> Path:
    return GOLDEN_DIR / f"{stem(preset, users)}.md"


def build_summary(preset: str, users: int) -> gs.CostSummary:
    audit = gs.get_preset(preset)
    return gs.calculate_costs(audit.usage, users=users, rate_pkr=RATE_PKR)


def build_json(preset: str, users: int) -> dict:
    """Structured pricing snapshot, converted to plain JSON types."""
    audit = gs.get_preset(preset)
    summary = build_summary(preset, users)
    priced, total, unknown = gs.service_coverage(summary)
    data = {
        "preset": preset,
        "users": users,
        "rate_pkr": RATE_PKR,
        "summary": summary.model_dump(),
        "line_display": [
            {
                "pricing_key": x.pricing_key,
                "gross": gs.gross_display(x),
                "net": gs.net_display(x),
            }
            for x in summary.lines
        ],
        "coverage": {
            "priced_services": priced,
            "total_services": total,
            "services_with_unknown_lines": unknown,
        },
        "highest_severity": gs.highest_severity(audit),
    }
    return json.loads(json.dumps(data))


def build_markdown(preset: str, users: int) -> str:
    audit = gs.get_preset(preset)
    return gs.to_markdown(audit, build_summary(preset, users), gs.SAMPLE_LABEL)
