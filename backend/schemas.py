"""API request and response models.

Request models forbid unknown fields, so client-sent models, keys, prices,
rates or totals are rejected, never silently ignored. Response models reuse
the core's Pydantic models (CloudAuditResponse, CostSummary, RateInfo).
"""

import math
from typing import Annotated, Literal

import gemini_service as gs
from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator, model_validator

MAX_USAGE_ITEMS = 15  # same cap as the core's CloudAuditResponse.usage
MAX_QUANTITY = 1e12  # API input bound; keeps extreme floats out of the arithmetic

UsersField = Annotated[StrictInt, Field(ge=gs.MIN_USERS, le=gs.MAX_USERS)]


# ----------------------------------------------------------- requests ------
class AuditRequest(BaseModel):
    """Exactly one of preset (offline sample) or description (Gemini)."""

    model_config = ConfigDict(extra="forbid")

    preset: str | None = None
    description: str | None = None
    users: UsersField = gs.BASELINE_USERS

    @field_validator("preset")
    @classmethod
    def _known_preset(cls, value: str | None) -> str | None:
        if value is not None and value not in gs.PRESET_NAMES:
            raise ValueError("Unknown preset. Allowed presets: " + ", ".join(gs.PRESET_NAMES) + ".")
        return value

    @model_validator(mode="after")
    def _exactly_one(self) -> "AuditRequest":
        if (self.preset is None) == (self.description is None):
            raise ValueError("Send exactly one of 'preset' or 'description'.")
        return self


class UsageIn(gs.UsageItem):
    """A core UsageItem (same fields and validators) that rejects unknown fields."""

    model_config = ConfigDict(extra="forbid")

    @model_validator(mode="after")
    def _bounded(self) -> "UsageIn":
        if not math.isfinite(self.baseline_quantity) or self.baseline_quantity > MAX_QUANTITY:
            raise ValueError("baseline_quantity must be at most 1e12")
        return self


class CostRequest(BaseModel):
    """Usage quantities only. Prices, allowances, the rate and totals are computed here."""

    model_config = ConfigDict(extra="forbid")

    usage: Annotated[list[UsageIn], Field(min_length=1, max_length=MAX_USAGE_ITEMS)]
    users: UsersField


# ---------------------------------------------------------- responses ------
class HealthResponse(BaseModel):
    status: Literal["ok"]
    gemini_configured: bool
    pricing_last_verified: str | None


class PresetInfo(BaseModel):
    name: str
    description: str


class PresetsResponse(BaseModel):
    presets: list[PresetInfo]
    sample_label: str


class Coverage(BaseModel):
    priced_services: int
    total_services: int
    unknown_services: list[str]


class CostResult(BaseModel):
    summary: gs.CostSummary
    rate: gs.RateInfo
    coverage: Coverage


class Diagram(BaseModel):
    mermaid: str
    valid: bool
    text: list[str]


class AuditResponse(BaseModel):
    source: Literal["sample", "gemini"]
    sample_label: str | None
    model_used: str | None
    used_fallback: bool
    notices: list[str]
    audit: gs.CloudAuditResponse
    diagram: Diagram
    highest_severity: Literal["High", "Medium", "Low"]
    costs: CostResult


class ErrorDetail(BaseModel):
    loc: list[str | int]
    msg: str


class ErrorInfo(BaseModel):
    kind: str
    message: str
    details: list[ErrorDetail] = []


class ErrorBody(BaseModel):
    error: ErrorInfo
