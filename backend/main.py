"""FastAPI application factory. Run with: python -m uvicorn backend.main:app --port 8000"""

import time

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend import errors
from backend.config import Settings, settings_from_env
from backend.limits import BodySizeLimitMiddleware, RateLimiter, RateLimitMiddleware
from backend.routes import router
from backend.services import RateCache


def create_app(settings: Settings | None = None, *, clock=time.monotonic) -> FastAPI:
    """Build an app with its own limiter and rate cache, so tests never share state."""
    settings = settings or settings_from_env()
    app = FastAPI(title="Spec2Cloud API", version="0.1.0", debug=False)
    app.state.settings = settings
    app.state.limiter = RateLimiter(clock=clock)
    app.state.rate_cache = RateCache(settings.fx_cache_seconds, clock=clock)
    errors.register(app)
    app.include_router(router)
    # The last middleware added is the outermost. Request order:
    # CORS (only if origins are set) -> body-size limit -> general rate limit
    # -> SafeErrors (fixed 500 for anything unexpected) -> routes.
    app.add_middleware(errors.SafeErrorsMiddleware)
    app.add_middleware(RateLimitMiddleware, limiter=app.state.limiter, settings=settings)
    app.add_middleware(BodySizeLimitMiddleware, max_bytes=settings.max_body_bytes)
    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=list(settings.cors_origins),
            allow_methods=["GET", "POST"],
            allow_headers=["Content-Type"],
            allow_credentials=False,
        )
    return app


app = create_app()
