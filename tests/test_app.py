"""Streamlit AppTest checks for app.py. No network and no real Gemini calls."""

import re
import tomllib
from pathlib import Path

import pytest
import streamlit as st
from streamlit.testing.v1 import AppTest

import gemini_service as gs

ROOT = Path(__file__).resolve().parents[1]
APP = str(ROOT / "app.py")
CONFIG = ROOT / ".streamlit" / "config.toml"
DESC = "A small online store for a student fashion brand in Karachi."


@pytest.fixture(autouse=True)
def offline(monkeypatch, tmp_path):
    monkeypatch.setattr(gs, "ENV_PATH", tmp_path / "missing.env")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.setattr(gs, "get_usd_pkr_rate", lambda *a, **k: gs.fallback_rate())

    def no_gemini(*a, **k):
        raise AssertionError("Gemini must not be called here")

    monkeypatch.setattr(gs, "generate_audit", no_gemini)
    st.cache_data.clear()


def start() -> AppTest:
    at = AppTest.from_file(APP, default_timeout=60)
    at.run()
    assert not at.exception, at.exception
    return at


def texts(at: AppTest) -> str:
    parts = [
        str(e.value)
        for e in [*at.markdown, *at.caption, *at.warning, *at.error, *at.info]
    ]
    parts += [str(h.value) for h in [*at.header, *at.subheader]]
    return "\n".join(parts)


def badges(at: AppTest) -> str:
    return " ".join(str(getattr(e, "proto", e)) for e in at.get("badge"))


def button(at: AppTest, label: str):
    return next(b for b in at.button if b.label == label)


def open_preset(name: str) -> AppTest:
    at = start()
    at.button(key=f"preset_{name}").click().run()
    assert not at.exception, at.exception
    return at


def generate(at: AppTest, text: str = DESC) -> AppTest:
    at.text_area(key="description").set_value(text)
    at.button(key="generate").click().run()
    assert not at.exception, at.exception
    return at


def fake_success(
    model="gemini-3.5-flash-lite", fallback=True, preset="E-Commerce MVP", calls=None
):
    def ok(description, **kwargs):
        if calls is not None:
            calls.append(
                {"kwargs": kwargs, "generating": st.session_state.get("generating")}
            )
        return gs.GenerationResult(
            audit=gs.get_preset(preset),
            model_used=model,
            used_fallback=fallback,
            notices=[
                "gemini-4-hydrogen was rate-limited or unavailable, so the fallback was used once."
            ],
        )

    return ok


def fake_failure(calls=None):
    def fail(*a, **k):
        if calls is not None:
            calls.append(st.session_state.get("generating"))
        raise gs.AuditError(
            "quota", "Gemini rate limit reached for gemini-4-hydrogen (HTTP 429)."
        )

    return fail


# ------------------------------------------------------------ layout -------
def test_empty_state_shows_hint_and_no_numbers():
    at = start()
    assert "Pick a sample" in texts(at)
    assert len(at.metric) == 0
    labels = [b.label for b in at.button]
    assert (
        labels[:3] == gs.PRESET_NAMES and labels[3] == "Generate plan"
    )  # right under the model select
    assert [s.label for s in at.selectbox] == ["Gemini model"]


@pytest.mark.parametrize("name", gs.PRESET_NAMES)
def test_preset_click_shows_full_offline_audit(name):
    at = open_preset(name)
    assert at.header[0].value == name
    assert "Illustrative sample, not Gemini output" in badges(at)
    assert [m.label for m in at.metric][1:] == [
        "Priced services",
        "Known cost (USD)",
        "Highest risk",
    ]
    hero = at.metric[0]
    assert hero.value.startswith("Rs. ") and not hero.delta  # no delta at the baseline
    assert at.slider(key="users").value == gs.BASELINE_USERS
    body = texts(at)
    for section in (
        "Architecture",
        "Cost by service",
        "Free path",
        "Top 3 cost and security traps",
    ):
        assert section in body
    assert "fallback rate 278, not live" in body
    assert "pricing.json (recorded as checked on 2026-11-29)" in body
    assert at.text_area(key="description").value == gs.PRESET_DESCRIPTIONS[name]
    assert len(at.get("download_button")) == 1
    assert any(e.label == "Diagram as text" for e in at.expander)


def test_severity_tags_use_words():
    tags = badges(open_preset("Lahore Food Rescue"))
    assert "HIGH risk" in tags and "MEDIUM risk" in tags and "LOW risk" in tags


# ------------------------------------------------------- money honesty -----
def test_zero_known_cost_with_unknown_services_is_not_called_free():
    at = open_preset("Lahore Food Rescue")
    hero = at.metric[0]
    assert hero.label == "Known monthly cost (priced services only)"
    assert hero.value == "Rs. 0"
    body = texts(at)
    assert (
        "Rs. 0 is the known part only. This does not mean the deployment is free"
        in body
    )
    assert "1 service has an unverified price" in body
    assert "Within verified free allowances" not in body


def test_partial_estimate_notice_and_price_not_verified():
    at = open_preset("Lahore Food Rescue")
    warnings = " ".join(w.value for w in at.warning)
    assert (
        "Partial estimate: Cloud Firestore has no verified price, so it is not"
        in warnings
    )
    assert at.metric[1].value == "3 of 4"
    after = " ".join(str(v) for v in at.dataframe[0].value["After free tier"])
    assert "unknown (billable usage, price not verified)" in after


def test_fully_priced_free_preset_says_within_allowances():
    at = open_preset("Campus Carpool FYP")
    assert (
        at.metric[0].label == "Estimated monthly bill" and at.metric[0].value == "Rs. 0"
    )
    assert not any("Partial estimate" in w.value for w in at.warning)
    assert "Within verified free allowances. Allowances can change." in texts(at)


def test_known_cost_above_zero_with_unknowns_says_total_may_be_higher():
    at = open_preset("E-Commerce MVP")
    assert at.metric[0].label == "Known monthly cost (priced services only)"
    assert "The real total may be higher" in texts(at)


def test_slider_reprices_without_gemini_and_delta_only_off_baseline():
    at = open_preset("Campus Carpool FYP")
    before = dict(at.session_state["audit"])
    at.slider(key="users").set_value(20_000).run()
    hero = at.metric[0]
    assert hero.value == f"Rs. {6.82 * 278:,.0f}"
    assert hero.delta.startswith("+") and "5,000-user baseline" in hero.delta
    assert at.session_state["audit"] == before
    at.slider(key="users").set_value(gs.BASELINE_USERS).run()
    assert not at.metric[0].delta


# ------------------------------------------------------------ Gemini -------
def test_exact_model_attribution_with_fallback(monkeypatch):
    calls = []
    monkeypatch.setattr(gs, "generate_audit", fake_success(calls=calls))
    at = generate(start())
    assert "Generated by gemini-3.5-flash-lite (fallback model)" in badges(at)
    assert "Illustrative sample" not in badges(at)
    assert "Generated by  " not in badges(at) and "Generated by (" not in badges(at)
    assert len(calls) == 1
    at.slider(key="users").set_value(30_000).run()
    assert len(calls) == 1  # slider never re-calls Gemini


def test_model_attribution_without_fallback(monkeypatch):
    monkeypatch.setattr(
        gs, "generate_audit", fake_success(model="gemini-4-hydrogen", fallback=False)
    )
    at = generate(start())
    tags = badges(at)
    assert "Generated by gemini-4-hydrogen" in tags and "fallback model" not in tags


def test_generation_result_rejects_blank_model():
    with pytest.raises(ValueError):
        gs.GenerationResult(
            audit=gs.get_preset("E-Commerce MVP"),
            model_used="",
            used_fallback=False,
            notices=[],
        )


def test_controls_disabled_while_generating_and_restored_after(monkeypatch):
    calls = []
    monkeypatch.setattr(gs, "generate_audit", fake_success(calls=calls))
    at = generate(start())
    assert (
        calls[0]["generating"] is True
    )  # the run that calls Gemini drew controls disabled
    assert at.session_state["generating"] is False
    assert (
        not at.button(key="generate").disabled
        and at.button(key="generate").label == "Generate plan"
    )
    assert not at.text_area(key="description").disabled
    assert not at.selectbox(key="model").disabled
    assert not at.slider(key="users").disabled


def test_controls_are_rendered_disabled_when_busy(monkeypatch):
    # Skip the final rerun so the tree from the busy run (drawn before Gemini answers) stays visible.
    monkeypatch.setattr(
        gs, "generate_audit", fake_success(fallback=False, model="gemini-4-hydrogen")
    )
    monkeypatch.setattr(st, "rerun", lambda *a, **k: None)
    at = open_preset("Lahore Food Rescue")
    at.session_state["generating"] = True
    at.run()
    assert not at.exception, at.exception
    assert (
        at.button(key="generate").disabled
        and at.button(key="generate").label == "Generating…"
    )
    assert at.text_area(key="description").disabled
    assert at.selectbox(key="model").disabled
    assert at.slider(key="users").disabled
    assert all(at.button(key=f"preset_{n}").disabled for n in gs.PRESET_NAMES)


def test_failure_without_previous_result_offers_offline_sample(monkeypatch):
    calls = []
    monkeypatch.setattr(gs, "generate_audit", fake_failure(calls))
    at = generate(start())
    assert calls == [True]
    assert "Gemini rate limit reached" in at.error[0].value
    assert len(at.metric) == 0
    assert not any(b.label == "Clear previous result" for b in at.button)
    assert not at.button(key="generate").disabled  # restored after failure
    button(at, "Load offline sample (Campus Carpool FYP)").click().run()
    assert at.header[0].value == "Campus Carpool FYP" and not at.error


def test_failure_marks_previous_result_as_stale(monkeypatch):
    at = open_preset("Lahore Food Rescue")
    monkeypatch.setattr(gs, "generate_audit", fake_failure())
    generate(at)
    assert "Gemini rate limit reached" in at.error[0].value
    assert at.header[0].value == "Lahore Food Rescue"
    assert "Previous result: the latest request failed" in badges(at)
    assert any("previous result, not the latest request" in w.value for w in at.warning)
    # Recovery: clear the stale result.
    button(at, "Clear previous result").click().run()
    assert len(at.metric) == 0
    assert "Lahore Food Rescue" not in [h.value for h in at.header]
    assert any(
        b.label.startswith("Load offline sample") for b in at.button
    )  # recovery still offered


def test_stale_flag_clears_after_a_new_success(monkeypatch):
    at = open_preset("Lahore Food Rescue")
    monkeypatch.setattr(gs, "generate_audit", fake_failure())
    generate(at)
    monkeypatch.setattr(
        gs, "generate_audit", fake_success(fallback=False, model="gemini-4-hydrogen")
    )
    generate(at)
    assert not at.error
    assert "Previous result" not in badges(at)
    assert "Generated by gemini-4-hydrogen" in badges(at)


def test_missing_key_hint_is_shown():
    assert "No API key found" in texts(start())


# ------------------------------------------------------------- themes ------
def _lum(hex_color: str) -> float:
    rgb = [int(hex_color.lstrip("#")[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def contrast(a: str, b: str) -> float:
    hi, lo = sorted((_lum(a), _lum(b)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)


def theme_tables() -> dict:
    return tomllib.loads(CONFIG.read_text(encoding="utf-8"))["theme"]


def test_dark_and_light_palettes_are_both_defined_and_distinct():
    theme = theme_tables()
    dark, light = theme["dark"], theme["light"]
    assert (
        dark["backgroundColor"] == "#0f131c" and dark["textColor"] == "#dfe2ee"
    )  # design.md
    assert light["backgroundColor"] != dark["backgroundColor"]
    assert light["textColor"] != dark["textColor"]


@pytest.mark.parametrize("name", ["dark", "light"])
def test_theme_contrast_meets_wcag_aa(name):
    t = theme_tables()[name]
    side = t.get("sidebar", {})
    pairs = {
        "text on page": (t["textColor"], t["backgroundColor"]),
        "text on cards": (t["textColor"], t["secondaryBackgroundColor"]),
        "button text on primary": ("#ffffff", t["primaryColor"]),
        "links": (t["linkColor"], t["backgroundColor"]),
        "orange text": (t["orangeColor"], t["backgroundColor"]),
        "red text": (t["redColor"], t["backgroundColor"]),
        "warning text": (t["yellowTextColor"], t["backgroundColor"]),
        "sidebar text": (
            t["textColor"],
            side.get("backgroundColor", t["backgroundColor"]),
        ),
    }
    failing = {
        k: round(contrast(*v), 2) for k, v in pairs.items() if contrast(*v) < 4.5
    }
    assert not failing, failing
    # Slider, focus ring and borders of controls need 3:1 against the page.
    assert contrast(t["primaryColor"], t["backgroundColor"]) >= 3


def test_app_code_uses_no_theme_colours():
    code = Path(APP).read_text(encoding="utf-8")
    assert not re.search(r"#[0-9a-fA-F]{6}\b", code)
    assert (
        "dark by default" not in code.lower()
    )  # the default is the visitor's system setting


def test_theme_never_touches_session_state_across_interactions(monkeypatch):
    monkeypatch.setattr(
        gs, "generate_audit", fake_success(fallback=False, model="gemini-4-hydrogen")
    )
    at = open_preset("Lahore Food Rescue")
    at.slider(key="users").set_value(12_000).run()
    generate(at)
    at.button(key="preset_E-Commerce MVP").click().run()
    assert not at.exception
    # The theme lives in the browser (Streamlit's own setting), never in app state.
    for key in ("theme", "active_theme", "selected_theme"):
        assert key not in at.session_state
    assert at.header[0].value == "E-Commerce MVP"
