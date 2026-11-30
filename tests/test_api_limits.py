"""Body-size limit and the in-memory rate limiter."""

import pytest

from backend.config import Settings
from backend.limits import RateLimiter, client_key

from api_support import FakeClock, client, clock, core, make_client  # noqa: F401 - fixtures


# ------------------------------------------------------------ body size ----
def json_of_size(size: int) -> bytes:
    """A JSON string body of exactly `size` bytes."""
    return b'"' + b"x" * (size - 2) + b'"'


@pytest.fixture
def seen(client):
    """Count requests that reach a route."""
    calls = []

    def echo(request_body: dict | str | None = None):
        calls.append(1)
        return {"ok": True}

    client.app.add_api_route("/api/test/echo", echo, methods=["POST"])
    return calls


def test_body_at_the_limit_is_accepted(client, seen):
    body = json_of_size(16_384)
    assert len(body) == 16_384
    response = client.post("/api/test/echo", content=body, headers={"content-type": "application/json"})
    assert response.status_code == 200 and seen == [1]


def test_body_over_the_limit_with_content_length_is_413(client, seen):
    response = client.post(
        "/api/test/echo", content=json_of_size(16_385), headers={"content-type": "application/json"}
    )
    assert response.status_code == 413
    assert response.json()["error"]["kind"] == "payload_too_large"
    assert "16,384" in response.json()["error"]["message"]
    assert seen == []


def test_streamed_body_over_the_limit_is_413(client, seen):
    def chunks():
        for _ in range(17):
            yield b"x" * 1_000

    response = client.post("/api/test/echo", content=chunks(), headers={"content-type": "application/json"})
    assert "content-length" not in {k.lower() for k in response.request.headers}
    assert response.status_code == 413 and seen == []


def test_streamed_body_under_the_limit_reaches_the_route(client, seen):
    def chunks():
        yield b'"' + b"x" * 5_000
        yield b"y" * 5_000 + b'"'

    response = client.post("/api/test/echo", content=chunks(), headers={"content-type": "application/json"})
    assert response.status_code == 200 and seen == [1]


def test_custom_body_limit(core):
    with make_client(Settings(max_body_bytes=100)) as small:
        assert small.post("/api/costs", content=b"x" * 101).status_code == 413


# --------------------------------------------------------- general limit ---
def test_61st_request_in_a_window_is_429_with_retry_after(client, clock):
    for _ in range(60):
        assert client.get("/api/presets").status_code != 429
    response = client.get("/api/presets")
    assert response.status_code == 429
    assert response.json()["error"]["kind"] == "rate_limited"
    retry = int(response.headers["retry-after"])
    assert 1 <= retry <= 60
    clock.advance(60.5)
    assert client.get("/api/presets").status_code != 429


def test_health_is_exempt_and_does_not_consume_the_budget(core, clock):
    with make_client(Settings(rate_limit_requests=2), clock) as limited:
        for _ in range(20):
            assert limited.get("/api/health").status_code == 200
        assert limited.get("/api/presets").status_code != 429
        assert limited.get("/api/presets").status_code != 429
        assert limited.get("/api/presets").status_code == 429
        assert limited.get("/api/health").status_code == 200


def test_unknown_api_paths_count_and_non_api_paths_do_not(core, clock):
    with make_client(Settings(rate_limit_requests=1), clock) as limited:
        assert limited.get("/api/nope").status_code == 404
        assert limited.get("/api/nope").status_code == 429
        assert limited.get("/openapi.json").status_code == 200


def test_sliding_window_frees_slots_one_by_one(core, clock):
    with make_client(Settings(rate_limit_requests=2, rate_limit_window_s=10), clock) as limited:
        assert limited.get("/api/presets").status_code != 429  # t=0
        clock.advance(5)
        assert limited.get("/api/presets").status_code != 429  # t=5
        assert limited.get("/api/presets").status_code == 429
        clock.advance(5.1)  # first hit expired
        assert limited.get("/api/presets").status_code != 429
        assert limited.get("/api/presets").status_code == 429


# --------------------------------------------------------- client key ------
def scope(peer="10.0.0.1", forwarded=None):
    headers = [(b"x-forwarded-for", forwarded.encode())] if forwarded else []
    return {"type": "http", "client": (peer, 5000), "headers": headers}


def test_proxy_headers_are_ignored_by_default():
    assert client_key(scope(forwarded="1.2.3.4"), Settings()) == "10.0.0.1"


def test_proxy_headers_are_used_when_trusted():
    trusted = Settings(trust_proxy_headers=True)
    assert client_key(scope(forwarded="1.2.3.4, 10.0.0.9"), trusted) == "1.2.3.4"
    assert client_key(scope(), trusted) == "10.0.0.1"
    assert client_key({"type": "http", "headers": []}, Settings()) == "unknown"


def test_clients_have_separate_budgets(core, clock):
    settings = Settings(rate_limit_requests=1, trust_proxy_headers=True)
    with make_client(settings, clock) as limited:
        assert limited.get("/api/presets", headers={"x-forwarded-for": "1.1.1.1"}).status_code != 429
        assert limited.get("/api/presets", headers={"x-forwarded-for": "1.1.1.1"}).status_code == 429
        assert limited.get("/api/presets", headers={"x-forwarded-for": "2.2.2.2"}).status_code != 429


# ----------------------------------------------------------- limiter -------
def test_limiter_returns_wait_time_and_records_only_allowed_hits():
    fake = FakeClock(0.0)
    limiter = RateLimiter(clock=fake)
    assert limiter.check("b", "k", 2, 10) is None
    fake.advance(3)
    assert limiter.check("b", "k", 2, 10) is None
    assert limiter.check("b", "k", 2, 10) == pytest.approx(7)
    fake.advance(7.01)
    assert limiter.check("b", "k", 2, 10) is None


def test_buckets_are_independent():
    limiter = RateLimiter(clock=FakeClock(0.0))
    assert limiter.check("general", "k", 1, 60) is None
    assert limiter.check("gemini", "k", 1, 60) is None
    assert limiter.check("general", "k", 1, 60) is not None


def test_limiter_memory_is_bounded_by_pruning_then_eviction():
    fake = FakeClock(0.0)
    limiter = RateLimiter(clock=fake, max_keys=3)
    for key in ("a", "b", "c"):
        assert limiter.check("g", key, 5, 10) is None
    fake.advance(11)  # a, b and c have expired
    assert limiter.check("g", "d", 5, 10) is None
    assert len(limiter) == 1  # expired clients pruned
    for key in ("e", "f"):
        limiter.check("g", key, 5, 10)
    limiter.check("g", "d", 5, 10)  # d becomes most recently used
    limiter.check("g", "new", 5, 10)  # full of active clients: evict least recently used (e)
    assert len(limiter) == 3
    assert limiter.check("g", "e", 1, 10) is None  # e was evicted, so it starts fresh
