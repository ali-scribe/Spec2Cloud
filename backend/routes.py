"""The API endpoints. Every value comes from the core through gemini_service."""

import gemini_service as gs
from fastapi import APIRouter, Request

from backend import services
from backend.errors import ApiError
from backend.limits import GEMINI_BUCKET, GEMINI_LIMIT_MESSAGE, client_key, retry_after_header
from backend.schemas import (
    AuditRequest,
    AuditResponse,
    CostRequest,
    CostResult,
    ErrorBody,
    HealthResponse,
    PresetInfo,
    PresetsResponse,
)

router = APIRouter(prefix="/api")


def _errors(*statuses: int) -> dict:
    return {status: {"model": ErrorBody} for status in statuses}


@router.get("/health", response_model=HealthResponse, responses=_errors(500))
def health() -> HealthResponse:
    """Liveness and whether a Gemini key is configured. No network calls."""
    return HealthResponse(
        status="ok",
        gemini_configured=bool(gs.get_api_key()),
        pricing_last_verified=gs.load_pricing().get("last_verified"),
    )


@router.get("/presets", response_model=PresetsResponse, responses=_errors(429, 500))
def presets() -> PresetsResponse:
    """The offline presets, in their fixed order. No Gemini or network call."""
    return PresetsResponse(
        presets=[
            PresetInfo(name=name, description=gs.PRESET_DESCRIPTIONS[name])
            for name in gs.PRESET_NAMES
        ],
        sample_label=gs.SAMPLE_LABEL,
    )


@router.post(
    "/audits", response_model=AuditResponse, responses=_errors(413, 422, 429, 500, 502, 503)
)
def audits(body: AuditRequest, request: Request) -> AuditResponse:
    """A full plan from an offline preset (no Gemini) or a description (Gemini)."""
    rates = request.app.state.rate_cache
    if body.preset is not None:
        return services.preset_result(body.preset, body.users, rates)
    settings = request.app.state.settings
    wait = request.app.state.limiter.check(
        GEMINI_BUCKET,
        client_key(request.scope, settings),
        settings.rate_limit_audits,
        settings.rate_limit_window_s,
    )
    # Request-schema validation (AuditRequest) has already run, so malformed bodies
    # never reach this limit. The core checks the description length later, inside
    # services.gemini_result; a too-short or too-long description still uses one
    # Gemini-limit slot (by design: the core's validation is not duplicated here).
    if wait is not None:
        raise ApiError(429, "rate_limited", GEMINI_LIMIT_MESSAGE, retry_after_header(wait))
    return services.gemini_result(body.description, body.users, rates)


@router.post("/costs", response_model=CostResult, responses=_errors(413, 422, 429, 500))
def costs(body: CostRequest, request: Request) -> CostResult:
    """Reprice usage quantities for a user count. Never calls Gemini."""
    return services.build_costs(body.usage, body.users, request.app.state.rate_cache)
