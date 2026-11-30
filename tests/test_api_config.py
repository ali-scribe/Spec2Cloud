"""backend.config: defaults, environment parsing and safe error messages."""

import pytest

from backend.config import Settings, settings_from_env


def test_defaults_match_the_design():
    s = settings_from_env({})
    assert s == Settings()
    assert (s.max_body_bytes, s.rate_limit_requests, s.rate_limit_audits) == (16_384, 60, 5)
    assert (s.rate_limit_window_s, s.trust_proxy_headers, s.cors_origins) == (60, False, ())
    assert s.fx_cache_seconds == 3_600


def test_values_are_read_from_the_environment():
    s = settings_from_env(
        {
            "S2C_MAX_BODY_BYTES": "2048",
            "S2C_RATE_LIMIT_REQUESTS": " 10 ",
            "S2C_RATE_LIMIT_AUDITS": "2",
            "S2C_RATE_LIMIT_WINDOW_S": "30",
            "S2C_TRUST_PROXY": "TRUE",
            "S2C_CORS_ORIGINS": "http://localhost:5173, https://example.org ,",
        }
    )
    assert (s.max_body_bytes, s.rate_limit_requests, s.rate_limit_audits, s.rate_limit_window_s) == (
        2048,
        10,
        2,
        30,
    )
    assert s.trust_proxy_headers is True
    assert s.cors_origins == ("http://localhost:5173", "https://example.org")


@pytest.mark.parametrize(
    ("name", "value"),
    [
        ("S2C_MAX_BODY_BYTES", "abc"),
        ("S2C_MAX_BODY_BYTES", "0"),
        ("S2C_RATE_LIMIT_REQUESTS", "-5"),
        ("S2C_RATE_LIMIT_AUDITS", "1.5"),
        ("S2C_RATE_LIMIT_WINDOW_S", "secret-looking-value"),
        ("S2C_TRUST_PROXY", "maybe"),
        ("S2C_CORS_ORIGINS", "*"),
    ],
)
def test_invalid_values_raise_naming_only_the_variable(name, value):
    with pytest.raises(ValueError) as err:
        settings_from_env({name: value})
    assert name in str(err.value)
    assert value not in str(err.value) or value == "*"
