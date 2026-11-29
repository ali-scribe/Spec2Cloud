"""get_models, get_api_key, generate_audit and get_usd_pkr_rate compatibility.

Each scenario runs through gemini_service and through the frozen reference and
the results must match exactly. Fake clients only: no real key, no network.
"""

import os

import pytest
import requests

import compat_support as cs
import gemini_service as gs
import reference_support as rs
from compat_support import api_error

GOOD = gs.get_preset("Campus Carpool FYP").model_dump()


@pytest.fixture(autouse=True)
def isolated(monkeypatch, tmp_path):
    monkeypatch.setattr(gs, "ENV_PATH", tmp_path / "missing.env")
    yield from cs.env_guard()


@pytest.fixture
def ref(monkeypatch, tmp_path):
    return rs.isolated_reference(monkeypatch, tmp_path)


def audit_dict(**update):
    data = gs.get_preset("Campus Carpool FYP").model_dump()
    data.update(update)
    return data


def with_usage_keys(*keys):
    data = audit_dict()
    for item, key in zip(data["usage"], keys, strict=False):
        item["pricing_key"] = key
    return data


# ------------------------------------------- get_models / get_api_key -------
ENVIRONMENTS = {
    "unset": {},
    "all_set": {
        "GEMINI_MODEL": "model-a",
        "GEMINI_FALLBACK_MODEL": "model-b",
        "GEMINI_API_KEY": "dummy-key",
    },
    "empty": {"GEMINI_MODEL": "", "GEMINI_FALLBACK_MODEL": "", "GEMINI_API_KEY": ""},
    "whitespace_only": {
        "GEMINI_MODEL": "   ",
        "GEMINI_FALLBACK_MODEL": "\t",
        "GEMINI_API_KEY": "  ",
    },
    "surrounding_whitespace": {
        "GEMINI_MODEL": "  model-a  ",
        "GEMINI_FALLBACK_MODEL": " model-b ",
        "GEMINI_API_KEY": "  dummy-key  ",
    },
    "placeholder_key": {"GEMINI_API_KEY": "your-api-key-here"},
    "placeholder_key_padded": {"GEMINI_API_KEY": "  your-api-key-here  "},
    "only_fallback": {"GEMINI_FALLBACK_MODEL": "model-b"},
}
EXPLICIT_KEYS = [None, "", "   ", "  explicit-dummy  ", "your-api-key-here"]


@pytest.mark.parametrize("env", list(ENVIRONMENTS))
@pytest.mark.parametrize("explicit", EXPLICIT_KEYS, ids=repr)
def test_get_models_and_get_api_key_match_the_reference(ref, monkeypatch, env, explicit):
    for key, value in ENVIRONMENTS[env].items():
        monkeypatch.setenv(key, value)
    live = (gs.get_models(), gs.get_api_key(explicit), gs.get_api_key())
    assert live == (ref.get_models(), ref.get_api_key(explicit), ref.get_api_key())


def test_get_models_defaults_and_values():
    assert gs.get_models() == ("gemini-4-hydrogen", "gemini-3.5-flash-lite")
    os.environ["GEMINI_MODEL"] = " model-a "
    assert gs.get_models() == ("model-a", "gemini-3.5-flash-lite")
    assert gs.get_api_key("  explicit-dummy  ") == "explicit-dummy"
    os.environ["GEMINI_API_KEY"] = "your-api-key-here"
    assert gs.get_api_key() is None


# ------------------------------------------------- input validation ---------
@pytest.mark.parametrize(
    "description",
    ["", "   ", "short", "x" * 14, "x" * (gs.MAX_DESCRIPTION_CHARS + 1)],
    ids=["empty", "blank", "short", "14_chars", "too_long"],
)
def test_input_errors_come_before_any_lookup_or_client(ref, monkeypatch, description):
    results = []
    for module in (gs, ref):
        calls = []
        monkeypatch.setattr(module, "load_env_file", lambda *a, **k: calls.append("env"))
        monkeypatch.setattr(module, "get_models", lambda: calls.append("models"))
        monkeypatch.setattr(module, "get_api_key", lambda *a: calls.append("key"))
        monkeypatch.setattr(module.genai, "Client", lambda *a, **k: calls.append("client"))
        client = cs.FakeClient()
        for kwargs in ({}, {"client": client}):
            with pytest.raises(module.AuditError) as err:
                module.generate_audit(description, **kwargs)
            results.append(cs.outcome(error=err.value))
        assert calls == [] and client.models.calls == [], module.__name__
    assert results[:2] == results[2:]
    assert all(r["kind"] == "input" for r in results)


def test_boundary_lengths_are_accepted(ref):
    for description in ("x" * gs.MIN_DESCRIPTION_CHARS, "x" * gs.MAX_DESCRIPTION_CHARS):
        live = cs.call_generate(gs, description, [GOOD])
        assert live == cs.call_generate(ref, description, [GOOD])
        assert "error" not in live[0]


def test_missing_key_only_when_no_client_is_given(ref):
    for module in (gs, ref):
        with pytest.raises(module.AuditError) as err:
            module.generate_audit(cs.DESC)
        assert err.value.kind == "missing_key"
        assert err.value.message == "No Gemini API key found. Add GEMINI_API_KEY to .env."
        result, models = cs.call_generate(module, cs.DESC, [GOOD])
        assert "error" not in result and models == [gs.DEFAULT_MODEL]


# ------------------------------------------------- fallback matrix ----------
SCENARIOS = {
    "success": (lambda: [GOOD], {}),
    "quota_then_success": (lambda: [api_error(429, "RESOURCE_EXHAUSTED"), GOOD], {}),
    "quota_twice": (
        lambda: [api_error(429, "RESOURCE_EXHAUSTED"), api_error(429, "RESOURCE_EXHAUSTED")],
        {},
    ),
    "not_found_then_success": (lambda: [api_error(404, "NOT_FOUND"), GOOD], {}),
    "unavailable_twice": (
        lambda: [api_error(503, "UNAVAILABLE"), api_error(503, "UNAVAILABLE")],
        {},
    ),
    "quota_then_invalid_key": (
        lambda: [api_error(429, "RESOURCE_EXHAUSTED"), api_error(401, "UNAUTHENTICATED")],
        {},
    ),
    "quota_then_bad_output": (lambda: [api_error(429, "RESOURCE_EXHAUSTED"), None], {}),
    "same_model": (
        lambda: [api_error(429, "RESOURCE_EXHAUSTED")],
        {"model": "same-m", "fallback_model": "same-m"},
    ),
    "same_model_unavailable": (
        lambda: [api_error(503, "UNAVAILABLE")],
        {"model": "same-m", "fallback_model": "same-m"},
    ),
    "empty_fallback": (lambda: [api_error(429, "RESOURCE_EXHAUSTED")], {"fallback_model": ""}),
    "unauthenticated": (lambda: [api_error(401, "UNAUTHENTICATED")], {}),
    "permission_denied": (lambda: [api_error(403, "PERMISSION_DENIED")], {}),
    "api_key_text": (lambda: [api_error(400, "INVALID_ARGUMENT", "API key not valid")], {}),
    "server_error": (lambda: [api_error(500, "INTERNAL")], {}),
    "bad_request": (lambda: [api_error(400, "INVALID_ARGUMENT")], {}),
    "connection_error": (lambda: [ConnectionError("down")], {}),
    "timeout": (lambda: [TimeoutError("slow")], {}),
    "unexpected_error": (lambda: [RuntimeError("boom")], {}),
    "unparsed_none": (lambda: [None], {}),
    "unparsed_string": (lambda: ["not json"], {}),
    "incomplete_dict": (lambda: [{"project_name": "x"}], {}),
    "two_risks": (lambda: [audit_dict(risks=GOOD["risks"][:2])], {}),
    "all_unknown_keys": (lambda: [with_usage_keys(*["made_up.thing"] * 10)], {}),
    "some_unknown_keys": (lambda: [with_usage_keys("made_up.thing", "other.bad")], {}),
    "unsafe_diagram": (
        lambda: [audit_dict(mermaid_diagram='graph TD\nclick A "javascript:alert(1)"')],
        {},
    ),
    "fenced_diagram": (
        lambda: [audit_dict(mermaid_diagram="```mermaid\ngraph TD\nA[Web] --> B[API]\n```")],
        {},
    ),
    "explicit_models": (
        lambda: [api_error(429, "RESOURCE_EXHAUSTED"), GOOD],
        {"model": "chosen-m", "fallback_model": "other-m"},
    ),
}


@pytest.mark.parametrize("scenario", list(SCENARIOS))
def test_generate_audit_matches_the_reference(ref, scenario):
    outcomes, kwargs = SCENARIOS[scenario]
    live = cs.call_generate(gs, cs.DESC, outcomes(), **kwargs)
    old = cs.call_generate(ref, cs.DESC, outcomes(), **kwargs)
    assert live == old
    result = live[0]
    if "error" in result:
        assert cs.SECRET not in result["message"]


def test_fallback_scenarios_have_the_expected_shape(ref):
    ok, models = cs.call_generate(gs, cs.DESC, SCENARIOS["quota_then_success"][0]())
    assert models == [gs.DEFAULT_MODEL, gs.DEFAULT_FALLBACK_MODEL]
    assert ok["used_fallback"] and ok["model_used"] == gs.DEFAULT_FALLBACK_MODEL
    err, models = cs.call_generate(gs, cs.DESC, SCENARIOS["quota_twice"][0]())
    assert err["kind"] == "quota" and len(models) == 2
    err, models = cs.call_generate(gs, cs.DESC, SCENARIOS["unauthenticated"][0]())
    assert err["kind"] == "invalid_key" and len(models) == 1
    err, models = cs.call_generate(
        gs, cs.DESC, SCENARIOS["same_model"][0](), **SCENARIOS["same_model"][1]
    )
    assert models == ["same-m"] and "No separate fallback" in err["message"]
    ok, models = cs.call_generate(
        gs, cs.DESC, SCENARIOS["explicit_models"][0](), **SCENARIOS["explicit_models"][1]
    )
    assert models == ["chosen-m", "other-m"]


def test_prompt_and_config_sent_to_the_client_match_the_reference(ref):
    sent = {}
    for module in (gs, ref):
        client = cs.FakeClient(GOOD)
        module.generate_audit(cs.DESC, client=client, model="m1", fallback_model="m2")
        (call,) = client.models.calls
        config = call["config"]
        sent[module.__name__] = (
            call["model"],
            call["contents"],
            config.system_instruction,
            config.response_mime_type,
            config.temperature,
            config.response_schema.__name__,
            config.response_schema.model_json_schema(),
        )
    assert sent["gemini_service"] == sent[rs.REFERENCE_NAME]
    assert sent["gemini_service"][5] == "CloudAuditResponse"


# --------------------------------------------- genai.Client patching --------
def test_patched_genai_client_is_used_when_no_client_is_given(
    ref, monkeypatch, tmp_path
):
    env = tmp_path / "key.env"
    env.write_text("GEMINI_API_KEY=dummy-client-key\n", encoding="utf-8")
    created = []

    def factory(*args, **kwargs):
        created.append((args, kwargs))
        return cs.FakeClient(GOOD)

    monkeypatch.setattr(gs.genai, "Client", factory)  # same object as google.genai
    results = []
    for module in (gs, ref):
        cs.clear_env()
        monkeypatch.setattr(module, "ENV_PATH", env)
        results.append(cs.outcome(module.generate_audit(cs.DESC)))
    assert results[0] == results[1]
    assert len(created) == 2
    for args, kwargs in created:
        assert args == ()
        assert kwargs["api_key"] == "dummy-client-key"
        assert kwargs["http_options"].timeout == gs.REQUEST_TIMEOUT_MS


def test_explicit_api_key_beats_the_environment(ref, monkeypatch, tmp_path):
    env = tmp_path / "key.env"
    env.write_text("GEMINI_API_KEY=env-dummy-key\n", encoding="utf-8")
    keys = []
    monkeypatch.setattr(
        gs.genai,
        "Client",
        lambda **kwargs: keys.append(kwargs["api_key"]) or cs.FakeClient(GOOD),
    )
    for module in (gs, ref):
        cs.clear_env()
        monkeypatch.setattr(module, "ENV_PATH", env)
        module.generate_audit(cs.DESC, api_key="  explicit-dummy  ")
        module.generate_audit(cs.DESC)
    assert keys == ["explicit-dummy", "env-dummy-key"] * 2


# --------------------------------------------- requests.get patching --------
class FakeHTTPResponse:
    def __init__(self, payload=None, status_error=None, json_error=None):
        self.payload, self.status_error, self.json_error = payload, status_error, json_error

    def raise_for_status(self):
        if self.status_error:
            raise self.status_error

    def json(self):
        if self.json_error:
            raise self.json_error
        return self.payload


RATE_CASES = {
    "success": lambda: FakeHTTPResponse(
        {"result": "success", "rates": {"PKR": 281.5}, "time_last_update_utc": "Sun"}
    ),
    "error_result": lambda: FakeHTTPResponse({"result": "error"}),
    "http_error": lambda: FakeHTTPResponse(status_error=requests.HTTPError("500")),
    "bad_json": lambda: FakeHTTPResponse(json_error=ValueError("no json")),
    "connection_error": requests.ConnectionError,
    "timeout": requests.Timeout,
}


@pytest.mark.parametrize("case", list(RATE_CASES))
def test_get_usd_pkr_rate_uses_patched_requests_get(ref, monkeypatch, case):
    calls = []

    def fake_get(url, timeout):
        calls.append((url, timeout))
        made = RATE_CASES[case]()
        if isinstance(made, BaseException):
            raise made
        return made

    monkeypatch.setattr(requests, "get", fake_get)
    live = gs.get_usd_pkr_rate().model_dump()
    assert live == ref.get_usd_pkr_rate().model_dump()
    assert calls == [(gs.RATE_URL, 4.0)] * 2
    if case == "success":
        assert live["live"] and live["rate"] == 281.5
    else:
        assert live == gs.fallback_rate().model_dump()
