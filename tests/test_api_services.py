"""backend.services: the cached exchange rate and the costs builder."""

import threading
import time

import pytest

import gemini_service as gs
from backend.services import RateCache, build_costs

from api_support import FakeClock


@pytest.fixture
def fetches(monkeypatch):
    calls = []

    def fake_rate(*args, **kwargs):
        calls.append(1)
        return gs.RateInfo(rate=280.0 + len(calls), live=True, label=f"live #{len(calls)}")

    monkeypatch.setattr(gs, "get_usd_pkr_rate", fake_rate)
    return calls


def test_rate_is_fetched_once_per_hour(fetches):
    clock = FakeClock(0.0)
    cache = RateCache(3_600, clock=clock)
    first = cache.get()
    clock.advance(3_599)
    assert cache.get() is first and len(fetches) == 1
    clock.advance(1)
    second = cache.get()
    assert len(fetches) == 2 and second.rate == 282.0 and second.label == "live #2"


def test_fallback_rate_is_cached_and_stays_labelled(monkeypatch):
    calls = []
    monkeypatch.setattr(gs, "get_usd_pkr_rate", lambda *a, **k: calls.append(1) or gs.fallback_rate())
    cache = RateCache(3_600, clock=FakeClock(0.0))
    for _ in range(5):
        rate = cache.get()
    assert len(calls) == 1
    assert (rate.rate, rate.live) == (278.0, False) and "not live" in rate.label


def test_concurrent_gets_fetch_once(monkeypatch):
    calls = []

    def slow_rate(*args, **kwargs):
        calls.append(1)
        time.sleep(0.05)
        return gs.fallback_rate()

    monkeypatch.setattr(gs, "get_usd_pkr_rate", slow_rate)
    cache = RateCache(3_600)
    results = []
    threads = [threading.Thread(target=lambda: results.append(cache.get())) for _ in range(10)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert len(calls) == 1 and len(results) == 10
    assert all(r is results[0] for r in results)


@pytest.mark.parametrize("name", gs.PRESET_NAMES)
@pytest.mark.parametrize("users", [100, 5_000, 20_000, 100_000])
def test_build_costs_equals_the_core(fetches, name, users):
    cache = RateCache(3_600, clock=FakeClock(0.0))
    usage = gs.get_preset(name).usage
    result = build_costs(usage, users, cache)
    rate = cache.get()
    assert result.rate == rate and len(fetches) == 1
    expected = gs.calculate_costs(usage, users=users, rate_pkr=rate.rate)
    assert result.summary.model_dump() == expected.model_dump()
    priced, total, unknown = gs.service_coverage(expected)
    assert result.coverage.model_dump() == {
        "priced_services": priced,
        "total_services": total,
        "unknown_services": unknown,
    }


def test_build_costs_uses_the_core_at_call_time(monkeypatch, fetches):
    calls = []
    real = gs.calculate_costs

    def spy(usage, users, rate_pkr):
        calls.append((users, rate_pkr))
        return real(usage, users=users, rate_pkr=rate_pkr)

    monkeypatch.setattr(gs, "calculate_costs", spy)
    build_costs(gs.get_preset("E-Commerce MVP").usage, 20_000, RateCache(3_600, clock=FakeClock()))
    assert calls == [(20_000, 281.0)]
