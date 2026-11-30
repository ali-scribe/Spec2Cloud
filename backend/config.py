"""Backend settings read from environment variables.

Settings hold limits and CORS origins only. The Gemini key and model IDs are
read by the core (gemini_service.get_api_key and get_models), never here.
"""

import os
from collections.abc import Mapping
from dataclasses import dataclass

TRUE_VALUES = {"1", "true", "yes", "on"}
FALSE_VALUES = {"0", "false", "no", "off"}


@dataclass(frozen=True)
class Settings:
    max_body_bytes: int = 16_384
    rate_limit_requests: int = 60  # per client, per window, all /api/ paths except health
    rate_limit_audits: int = 5  # per client, per window, Gemini audits only
    rate_limit_window_s: int = 60
    trust_proxy_headers: bool = False
    cors_origins: tuple[str, ...] = ()
    fx_cache_seconds: int = 3_600  # same as app.py and pricing.json exchange_rate.cache_seconds


def _positive_int(environ: Mapping[str, str], name: str, default: int) -> int:
    raw = environ.get(name, "").strip()
    if not raw:
        return default
    try:
        value = int(raw)
    except ValueError:
        raise ValueError(f"{name} must be a positive integer") from None
    if value <= 0:
        raise ValueError(f"{name} must be a positive integer")
    return value


def _flag(environ: Mapping[str, str], name: str, default: bool) -> bool:
    raw = environ.get(name, "").strip().lower()
    if not raw:
        return default
    if raw in TRUE_VALUES:
        return True
    if raw in FALSE_VALUES:
        return False
    raise ValueError(f"{name} must be true or false")


def _origins(environ: Mapping[str, str], name: str) -> tuple[str, ...]:
    origins = tuple(o.strip() for o in environ.get(name, "").split(",") if o.strip())
    if "*" in origins:
        raise ValueError(f"{name} must list exact origins, not *")
    return origins


def settings_from_env(environ: Mapping[str, str] | None = None) -> Settings:
    """Build Settings from S2C_* variables; invalid values name only the variable."""
    environ = os.environ if environ is None else environ
    defaults = Settings()
    return Settings(
        max_body_bytes=_positive_int(environ, "S2C_MAX_BODY_BYTES", defaults.max_body_bytes),
        rate_limit_requests=_positive_int(
            environ, "S2C_RATE_LIMIT_REQUESTS", defaults.rate_limit_requests
        ),
        rate_limit_audits=_positive_int(
            environ, "S2C_RATE_LIMIT_AUDITS", defaults.rate_limit_audits
        ),
        rate_limit_window_s=_positive_int(
            environ, "S2C_RATE_LIMIT_WINDOW_S", defaults.rate_limit_window_s
        ),
        trust_proxy_headers=_flag(environ, "S2C_TRUST_PROXY", defaults.trust_proxy_headers),
        cors_origins=_origins(environ, "S2C_CORS_ORIGINS"),
    )
