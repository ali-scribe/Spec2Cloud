"""Glue between the API and the core. No arithmetic or pricing logic here.

Everything is called through the gemini_service module at call time, so the
same monkeypatching that the Streamlit tests use also applies to the API.
"""

import threading
import time

import gemini_service as gs

from backend.schemas import AuditResponse, Coverage, CostResult, Diagram


class RateCache:
    """Caches gs.get_usd_pkr_rate() for ttl seconds per process.

    The core already returns the labelled 278.0 fallback on any failure; that
    result is cached for the same hour, as app.py's st.cache_data does.
    """

    def __init__(self, ttl_seconds: float, clock=time.monotonic):
        self._ttl = ttl_seconds
        self._clock = clock
        self._lock = threading.Lock()
        self._value: gs.RateInfo | None = None
        self._fetched_at = 0.0

    def get(self) -> gs.RateInfo:
        with self._lock:
            now = self._clock()
            if self._value is None or now - self._fetched_at >= self._ttl:
                self._value = gs.get_usd_pkr_rate()
                self._fetched_at = now
            return self._value


def _audit_response(
    audit: gs.CloudAuditResponse,
    *,
    source: str,
    sample_label: str | None,
    model_used: str | None,
    used_fallback: bool,
    notices: list[str],
    users: int,
    rates: RateCache,
) -> AuditResponse:
    """Shared result builder: safe diagram, diagram text, severity and costs from the core."""
    safe, valid, _reason = gs.validate_mermaid(audit.mermaid_diagram)
    audit = audit.model_copy(update={"mermaid_diagram": safe})
    return AuditResponse(
        source=source,
        sample_label=sample_label,
        model_used=model_used,
        used_fallback=used_fallback,
        notices=notices,
        audit=audit,
        diagram=Diagram(mermaid=safe, valid=valid, text=gs.diagram_as_text(safe)),
        highest_severity=gs.highest_severity(audit),
        costs=build_costs(audit.usage, users, rates),
    )


def preset_result(name: str, users: int, rates: RateCache) -> AuditResponse:
    """An offline preset. Never calls Gemini."""
    return _audit_response(
        gs.get_preset(name),
        source="sample",
        sample_label=gs.SAMPLE_LABEL,
        model_used=None,
        used_fallback=False,
        notices=[],
        users=users,
        rates=rates,
    )


def gemini_result(description: str, users: int, rates: RateCache) -> AuditResponse:
    """A Gemini plan. Models and key come only from the server (gs.get_models/get_api_key).

    gs.generate_audit is called with the description alone, so the client can
    never choose a model, a fallback or a key. AuditError propagates to errors.py.
    """
    result = gs.generate_audit(description)
    return _audit_response(
        result.audit,
        source="gemini",
        sample_label=None,
        model_used=result.model_used,
        used_fallback=result.used_fallback,
        notices=list(result.notices),
        users=users,
        rates=rates,
    )


def build_costs(usage: list, users: int, rates: RateCache) -> CostResult:
    """Price usage on the server: core calculate_costs at the cached rate, plus coverage."""
    rate = rates.get()
    summary = gs.calculate_costs(usage, users=users, rate_pkr=rate.rate)
    priced, total, unknown = gs.service_coverage(summary)
    return CostResult(
        summary=summary,
        rate=rate,
        coverage=Coverage(priced_services=priced, total_services=total, unknown_services=unknown),
    )
