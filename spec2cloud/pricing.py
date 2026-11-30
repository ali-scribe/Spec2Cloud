"""Spec2Cloud deterministic pricing: pricing.json access and cost calculation.

Moved verbatim from gemini_service.py in Phase 1. Gemini only recommends
services and usage; every price, free allowance and total is calculated here
from pricing.json. An unknown price is None and is never turned into zero.
This module is the single home of _is_number and FALLBACK_PKR_RATE.
"""

import json
from functools import lru_cache
from pathlib import Path

from spec2cloud.schemas import BASELINE_USERS, CostSummary, LineCost, UsageItem

# This file is one level below the repo root; pricing.json stays in the root.
PRICING_PATH = Path(__file__).parent.with_name("pricing.json")

MIN_USERS = 100
MAX_USERS = 100_000
DAYS_PER_MONTH = 30  # assumption used to move between daily quotas and monthly totals
FALLBACK_PKR_RATE = 278.0

SCALING_NOTE = (
    f"Usage figures are assumptions, not measured user data. They are stated for "
    f"{BASELINE_USERS:,} monthly users and scaled linearly with the slider. Linear "
    "scaling is a simplified estimate: real costs depend on usage patterns, caching, "
    "traffic spikes and how resources behave."
)
PERIOD_NOTE = (
    f"A month is treated as {DAYS_PER_MONTH} days and daily usage as evenly spread. "
    "Daily free quotas (for example Firestore reads) are compared per day, not averaged over the month."
)
FREE_TIER_NOTE = (
    "Free allowances apply per billing account and only in eligible regions. "
    "Free tier is not guaranteed zero-cost hosting and can change with notice."
)


# --------------------------------------------------------------- pricing ----
@lru_cache(maxsize=1)
def load_pricing() -> dict:
    with PRICING_PATH.open(encoding="utf-8") as f:
        data = json.load(f)
    if not isinstance(data.get("services"), dict) or not data["services"]:
        raise ValueError("pricing.json has no services")
    return data


def allowed_pricing_keys(pricing: dict | None = None) -> list[str]:
    """All valid 'service.item' keys. Gemini must pick from these."""
    pricing = pricing or load_pricing()
    return [
        f"{svc}.{item}"
        for svc, v in pricing["services"].items()
        for item in v["usage_items"]
    ]


def _is_number(value: object) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool)


def _to_native_period(quantity: float, given: str, native: str) -> float:
    """Convert a quantity to the pricing item's own period (day or month)."""
    if given == native:
        return quantity
    return quantity / DAYS_PER_MONTH if native == "day" else quantity * DAYS_PER_MONTH


def calculate_costs(
    usage: list[UsageItem],
    users: int = BASELINE_USERS,
    rate_pkr: float = FALLBACK_PKR_RATE,
    pricing: dict | None = None,
) -> CostSummary:
    """Deterministic monthly cost. Unknown prices stay None, never zero."""
    if not _is_number(users) or users <= 0:
        raise ValueError("users must be a positive number")
    if not _is_number(rate_pkr) or rate_pkr <= 0:
        raise ValueError("rate_pkr must be a positive number")
    pricing = pricing or load_pricing()
    services = pricing["services"]
    scale = users / BASELINE_USERS

    totals: dict[str, float] = {}  # pricing_key -> usage in the item's native period
    names: dict[str, str] = {}
    dropped: list[str] = []
    for u in usage:
        svc_key, _, item_key = u.pricing_key.partition(".")
        item = services.get(svc_key, {}).get("usage_items", {}).get(item_key)
        if item is None:
            if u.pricing_key not in dropped:
                dropped.append(u.pricing_key)
            continue
        # Same key twice is merged first so its free allowance is applied only once.
        native = _to_native_period(u.baseline_quantity, u.period, item["period"])
        totals[u.pricing_key] = totals.get(u.pricing_key, 0.0) + native
        names.setdefault(u.pricing_key, u.service_name)

    lines: list[LineCost] = []
    for key, base_native in totals.items():
        svc_key, _, item_key = key.partition(".")
        svc, item = services[svc_key], services[svc_key]["usage_items"][item_key]
        mult = DAYS_PER_MONTH if item["period"] == "day" else 1
        qty_native = base_native * scale
        qty_month = qty_native * mult
        price = item.get("price_usd")
        unit_size = item.get("unit_size") or 1
        allowance = item.get("free_allowance")

        gross = qty_month / unit_size * price if _is_number(price) else None
        if allowance is None:
            free_native: float | None = 0.0
        elif _is_number(allowance):
            free_native = float(allowance)
        else:
            free_native = None  # text allowance that cannot be applied numerically

        free_month = free_native * mult if free_native is not None else None
        paid_native = (
            max(0.0, qty_native - free_native) if free_native is not None else None
        )
        paid_month = paid_native * mult if paid_native is not None else None

        if paid_native is None:
            net, status = None, "unknown_allowance"
        elif paid_native == 0:
            net, status = (
                0.0,
                "within_free_allowance",
            )  # nothing billable, whatever the price
        elif _is_number(price):
            net, status = paid_month / unit_size * price, "paid"
        else:
            net, status = None, "unknown_price"

        lines.append(
            LineCost(
                service_name=names[key] or svc["name"],
                pricing_key=key,
                item_label=item["unit"],
                usage_unit=item["unit"],
                quantity_monthly=qty_month,
                free_allowance_monthly=free_month,
                paid_quantity_monthly=paid_month,
                gross_cost_usd=gross,
                net_cost_usd=net,
                status=status,
            )
        )

    gross_known = sum(x.gross_cost_usd for x in lines if x.gross_cost_usd is not None)
    net_known = sum(x.net_cost_usd for x in lines if x.net_cost_usd is not None)
    unknown = sum(1 for x in lines if x.net_cost_usd is None)
    notes = [SCALING_NOTE, PERIOD_NOTE, FREE_TIER_NOTE]
    if unknown:
        notes.append(
            f"{unknown} line(s) have no verified price. The total is a minimum, not a full bill."
        )
    if dropped:
        notes.append("Ignored unknown pricing keys: " + ", ".join(dropped))
    return CostSummary(
        users=int(users),
        rate_pkr=float(rate_pkr),
        lines=lines,
        dropped_keys=dropped,
        gross_known_usd=gross_known,
        net_known_usd=net_known,
        unknown_line_count=unknown,
        net_known_pkr=net_known * rate_pkr,
        gross_known_pkr=gross_known * rate_pkr,
        has_unknown=unknown > 0,
        notes=notes,
    )


# ------------------------------------------------------- display helpers ----
def service_coverage(summary: CostSummary) -> tuple[int, int, list[str]]:
    """(priced services, total services, names of services with an unknown line)."""
    by_service: dict[str, bool] = {}
    names: dict[str, str] = {}
    for line in summary.lines:
        key = line.pricing_key.split(".", 1)[0]
        known = line.net_cost_usd is not None
        by_service[key] = by_service.get(key, True) and known
        names.setdefault(key, load_pricing()["services"].get(key, {}).get("name", key))
    unknown = [names[k] for k, ok in by_service.items() if not ok]
    return sum(by_service.values()), len(by_service), unknown


def pricing_source_line() -> str:
    """Where prices come from and the date recorded in pricing.json (never invented)."""
    date = load_pricing().get("last_verified")
    when = f"recorded as checked on {date}" if date else "no check date recorded"
    return f"Prices and free allowances from pricing.json ({when}), based on Google Cloud pricing pages."
