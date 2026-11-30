"""Spec2Cloud response schema: Pydantic models, validators and severity ranking.

Moved verbatim from gemini_service.py in Phase 1. Gemini output is validated
against CloudAuditResponse; LineCost and CostSummary hold the priced result.
"""

import math
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, Field

BASELINE_USERS = (
    5000  # illustrative baseline: usage in a response is for this many users
)


# ---------------------------------------------------------------- schema ----
# Limits are enforced by Python validators instead of JSON-schema keywords
# (maxLength, minItems, minimum). Gemini rejects schemas with many such bounds
# ("too many states for serving"), and AfterValidator does not appear in the
# schema sent to the API. Over-long text is trimmed; invalid data is rejected.
def _text(limit: int):
    return AfterValidator(lambda v: v.strip()[:limit])


def _items(limit: int, minimum: int = 1):
    def check(v: list) -> list:
        if len(v) < minimum:
            raise ValueError(f"needs at least {minimum} item(s)")
        return v[:limit]

    return AfterValidator(check)


def _quantity(v: float) -> float:
    if not math.isfinite(v) or v < 0:
        raise ValueError("quantity must be a finite number of 0 or more")
    return v


def _exactly_three(v: list) -> list:
    if len(v) != 3:
        raise ValueError("exactly 3 risks are required")
    return v


Text60 = Annotated[str, _text(60)]
Text80 = Annotated[str, _text(80)]
Text100 = Annotated[str, _text(100)]
Text300 = Annotated[str, _text(300)]


class Component(BaseModel):
    name: Text60 = Field(description="Short name, e.g. Backend API.")
    purpose: Text300 = Field(description="One plain sentence on what it does.")
    cloud_service: Text80 = Field(description="Cloud service, e.g. Cloud Run.")
    category: Literal[
        "compute", "database", "storage", "networking", "security", "other"
    ]


class UsageItem(BaseModel):
    service_name: Text80
    pricing_key: Text80 = Field(
        description="One allowed key, e.g. cloud_run_requests.requests."
    )
    baseline_quantity: Annotated[float, AfterValidator(_quantity)] = Field(
        description=f"Usage for {BASELINE_USERS} monthly users in the given period."
    )
    period: Literal["day", "month"]
    usage_unit: Text60
    assumption: Text300 = Field(description="Why this quantity. No prices.")


class FreeTierStep(BaseModel):
    service_name: Text80
    alternative: Text300
    eligibility_notes: Text300
    region_notes: Text300
    limits_and_overage: Text300


class Risk(BaseModel):
    severity: Literal["High", "Medium", "Low"]
    title: Text100
    explanation: Text300
    mitigation: Text300 = Field(description="One concrete fix.")


class CloudAuditResponse(BaseModel):
    project_name: Text80
    project_summary: Annotated[str, _text(500)]
    mermaid_diagram: Annotated[str, _text(2000)] = Field(
        description="Plain Mermaid graph TD, no code fences, max 12 nodes."
    )
    components: Annotated[list[Component], _items(12)]
    usage: Annotated[list[UsageItem], _items(15)]
    free_tier_path: Annotated[list[FreeTierStep], _items(8)]
    risks: Annotated[list[Risk], AfterValidator(_exactly_three)] = Field(
        description="Exactly 3 risks."
    )
    assumptions: Annotated[list[Annotated[str, _text(300)]], _items(10, minimum=0)]


class LineCost(BaseModel):
    service_name: str
    pricing_key: str
    item_label: str
    usage_unit: str
    quantity_monthly: float
    free_allowance_monthly: float | None
    paid_quantity_monthly: float | None
    gross_cost_usd: float | None  # before free allowance; None = unknown
    net_cost_usd: float | None  # after free allowance; None = unknown
    status: Literal[
        "paid", "within_free_allowance", "unknown_price", "unknown_allowance"
    ]


class CostSummary(BaseModel):
    users: int
    rate_pkr: float
    lines: list[LineCost]
    dropped_keys: list[str]
    gross_known_usd: float  # sum of known gross lines only
    net_known_usd: float  # sum of known net lines only
    unknown_line_count: int  # lines whose net cost is unknown
    net_known_pkr: float
    gross_known_pkr: float
    has_unknown: bool
    notes: list[str]


# ------------------------------------------------------------- severity ----
SEVERITY_ORDER = {"High": 3, "Medium": 2, "Low": 1}


def highest_severity(audit: CloudAuditResponse) -> str:
    return max(audit.risks, key=lambda r: SEVERITY_ORDER[r.severity]).severity
