"""Request-body size limit and an in-memory, per-client rate limiter.

Limitations of the rate limiter (documented in design.md): counters live in
one process, reset on restart and are not shared between workers; behind a
proxy every user shares the proxy's address unless S2C_TRUST_PROXY is on,
and X-Forwarded-For can be forged unless a trusted proxy overwrites it.
"""

import math
import threading
import time
from collections import OrderedDict, deque

from backend.config import Settings
from backend.errors import error_response

GENERAL_BUCKET = "general"
GEMINI_BUCKET = "gemini"
EXEMPT_PATHS = {"/api/health"}
RATE_LIMIT_MESSAGE = "Too many requests. Wait a moment and try again."
GEMINI_LIMIT_MESSAGE = (
    "Too many Gemini plans requested. Wait a minute and try again, or load an offline preset."
)


def payload_too_large(max_bytes: int):
    return error_response(
        413,
        "payload_too_large",
        f"The request body is too large (maximum {max_bytes:,} bytes).",
    )


def retry_after_header(seconds: float) -> dict:
    return {"Retry-After": str(max(1, math.ceil(seconds)))}


class BodySizeLimitMiddleware:
    """Reject bodies over max_bytes with 413 before the app parses them.

    A larger Content-Length is rejected at once. Otherwise the body is read
    (counting streamed chunks) up to the limit and then replayed to the app.
    """

    def __init__(self, app, max_bytes: int):
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        length = dict(scope.get("headers") or []).get(b"content-length")
        if length is not None and length.strip().isdigit() and int(length) > self.max_bytes:
            await payload_too_large(self.max_bytes)(scope, receive, send)
            return

        body = bytearray()
        more_body = True
        while more_body:
            message = await receive()
            if message["type"] != "http.request":  # client disconnected
                return
            body += message.get("body", b"")
            if len(body) > self.max_bytes:
                await payload_too_large(self.max_bytes)(scope, receive, send)
                return
            more_body = message.get("more_body", False)

        replayed = False

        async def replay():
            nonlocal replayed
            if not replayed:
                replayed = True
                return {"type": "http.request", "body": bytes(body), "more_body": False}
            return await receive()

        await self.app(scope, replay, send)


class RateLimiter:
    """Sliding-window log per (bucket, client). Thread-safe, memory-bounded.

    max_keys caps (bucket, client) entries, not clients. Each client can hold
    two entries (general and gemini), so 10,000 entries track 5,000 to 10,000
    clients. When full, expired entries are pruned first, then the least
    recently used entry is evicted.
    """

    def __init__(self, clock=time.monotonic, max_keys: int = 10_000):
        self._clock = clock
        self._max_keys = max_keys
        self._hits: OrderedDict[tuple[str, str], deque] = OrderedDict()
        self._lock = threading.Lock()

    def __len__(self) -> int:
        return len(self._hits)

    def check(self, bucket: str, key: str, limit: int, window_s: float) -> float | None:
        """Record a hit and return None, or return seconds until the next allowed hit."""
        now = self._clock()
        cutoff = now - window_s
        with self._lock:
            entry = (bucket, key)
            hits = self._hits.get(entry)
            if hits is None:
                self._make_room(cutoff)
                hits = deque()
                self._hits[entry] = hits
            while hits and hits[0] <= cutoff:
                hits.popleft()
            self._hits.move_to_end(entry)
            if len(hits) >= limit:
                return hits[0] + window_s - now
            hits.append(now)
            return None

    def _make_room(self, cutoff: float) -> None:
        if len(self._hits) < self._max_keys:
            return
        for entry in [e for e, hits in self._hits.items() if not hits or hits[-1] <= cutoff]:
            del self._hits[entry]
        while len(self._hits) >= self._max_keys:
            self._hits.popitem(last=False)  # least recently used (bucket, client) entry


def client_key(scope, settings: Settings) -> str:
    """The TCP peer address, or the first X-Forwarded-For address when proxies are trusted."""
    if settings.trust_proxy_headers:
        forwarded = dict(scope.get("headers") or []).get(b"x-forwarded-for")
        if forwarded:
            first = forwarded.decode("latin-1").split(",")[0].strip()
            if first:
                return first
    client = scope.get("client")
    return client[0] if client else "unknown"


class RateLimitMiddleware:
    """General per-client limit on every /api/ path except /api/health."""

    def __init__(self, app, limiter: RateLimiter, settings: Settings):
        self.app = app
        self.limiter = limiter
        self.settings = settings

    async def __call__(self, scope, receive, send):
        path = scope.get("path", "")
        if scope["type"] == "http" and path.startswith("/api/") and path not in EXEMPT_PATHS:
            wait = self.limiter.check(
                GENERAL_BUCKET,
                client_key(scope, self.settings),
                self.settings.rate_limit_requests,
                self.settings.rate_limit_window_s,
            )
            if wait is not None:
                response = error_response(
                    429, "rate_limited", RATE_LIMIT_MESSAGE, headers=retry_after_header(wait)
                )
                await response(scope, receive, send)
                return
        await self.app(scope, receive, send)
