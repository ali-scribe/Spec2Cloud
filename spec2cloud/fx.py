"""Spec2Cloud exchange rate: live USD to PKR rate with a labelled fallback.

Moved verbatim from gemini_service.py in Phase 1. The live rate is used only
when the API reports "success" and a positive PKR rate; otherwise the
fallback rate is returned and labelled as not live.
"""

import math

from pydantic import BaseModel

from spec2cloud.pricing import FALLBACK_PKR_RATE, _is_number

# ---------------------------------------------------------- exchange rate ----
RATE_URL = "https://open.er-api.com/v6/latest/USD"


class RateInfo(BaseModel):
    rate: float
    live: bool
    label: str


def parse_rate_payload(payload: object) -> RateInfo | None:
    """Accept the API answer only if result is success and PKR is a positive number."""
    if not isinstance(payload, dict) or payload.get("result") != "success":
        return None
    rates = payload.get("rates")
    pkr = rates.get("PKR") if isinstance(rates, dict) else None
    if not _is_number(pkr) or not math.isfinite(pkr) or pkr <= 0:
        return None
    updated = str(payload.get("time_last_update_utc") or "time not given")[:40]
    return RateInfo(
        rate=float(pkr),
        live=True,
        label=f"live rate from open.er-api.com, updated {updated}",
    )


def fallback_rate() -> RateInfo:
    return RateInfo(
        rate=FALLBACK_PKR_RATE,
        live=False,
        label=f"fallback rate {FALLBACK_PKR_RATE:g}, not live",
    )


def get_usd_pkr_rate(timeout: float = 4.0) -> RateInfo:
    """Live USD to PKR rate, or the labelled fallback on any problem."""
    import requests  # local import keeps the offline presets free of network code

    try:
        response = requests.get(RATE_URL, timeout=timeout)
        response.raise_for_status()
        info = parse_rate_payload(response.json())
    except (requests.RequestException, ValueError):
        info = None
    return info or fallback_rate()
