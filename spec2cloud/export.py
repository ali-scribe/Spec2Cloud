"""Spec2Cloud export: money formatting and the cloud-audit.md report.

Moved verbatim from gemini_service.py in Phase 1. Unknown amounts are shown
as "unknown" with the reason, never as zero.
"""

from spec2cloud.mermaid import validate_mermaid
from spec2cloud.schemas import CloudAuditResponse, CostSummary, LineCost


# --------------------------------------------------------------- export -----
def gross_display(line: LineCost) -> str:
    """Cost before the free allowance. Unknown stays 'unknown'."""
    return fmt_usd(line.gross_cost_usd)


def net_display(line: LineCost) -> str:
    """Cost after the free allowance, with the reason spelled out."""
    if line.status == "within_free_allowance":
        return "$0.00 (within verified free allowance)"
    if line.status == "unknown_price":
        return "unknown (billable usage, price not verified)"
    if line.status == "unknown_allowance":
        return "unknown (free allowance cannot be applied)"
    return fmt_usd(line.net_cost_usd)


def fmt_usd(value: float | None) -> str:
    if value is None:
        return "unknown"
    return f"${value:.4f}" if 0 < value < 0.01 else f"${value:,.2f}"


def to_markdown(
    audit: CloudAuditResponse, summary: CostSummary, source_label: str
) -> str:
    """Build the cloud-audit.md download from already-validated data."""
    diagram, _, _ = validate_mermaid(audit.mermaid_diagram)
    prefix = "at least " if summary.has_unknown else ""
    out = [
        f"# Cloud audit: {audit.project_name}",
        f"*Source: {source_label}. Estimates only, not a quote.*",
        "",
        audit.project_summary,
        "",
        "## Architecture",
        *[f"- **{c.name}** ({c.cloud_service}): {c.purpose}" for c in audit.components],
        "",
        "```mermaid",
        diagram,
        "```",
        "",
        f"## Monthly cost estimate ({summary.users:,} monthly users)",
        "| Item | Monthly usage | Before free tier | After free tier | Status |",
        "|---|---|---|---|---|",
        *[
            f"| {x.service_name}: {x.item_label} | {x.quantity_monthly:,.0f} | "
            f"{gross_display(x)} | {net_display(x)} | {x.status} |"
            for x in summary.lines
        ],
        "",
        (
            f"**Total after free tier: {prefix}{fmt_usd(summary.net_known_usd)} "
            f"(about Rs. {summary.net_known_pkr:,.0f} at {summary.rate_pkr:g} PKR/USD)**"
        ),
        "",
        "## Free-tier path",
        *[
            f"- **{s.service_name}**: {s.alternative} Eligibility: {s.eligibility_notes} "
            f"Regions: {s.region_notes} Limits: {s.limits_and_overage}"
            for s in audit.free_tier_path
        ],
        "",
        "## Top 3 risks",
        *[
            f"- **[{r.severity}] {r.title}**: {r.explanation} Fix: {r.mitigation}"
            for r in audit.risks
        ],
        "",
        "## Assumptions",
        *[f"- {a}" for a in [*audit.assumptions, *summary.notes]],
    ]
    return "\n".join(out) + "\n"
