import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BAND_LIMITS, EXPRESSIVE_STAGGER_MS, REDUCED_MOTION_QUERY } from "../../lib/motion";
import { HERO_BOXES, HeroIllustration, ILLUSTRATION_NOTE, lineTiming } from "./HeroIllustration";

interface Call {
  target: Element;
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
  cancel: ReturnType<typeof vi.fn>;
}

let calls: Call[] = [];
const original = Element.prototype.animate;

function stubReducedMotion(reduced: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((media: string) => ({
      media,
      matches: reduced && media === REDUCED_MOTION_QUERY,
      addEventListener: () => {},
      removeEventListener: () => {},
    })),
  );
}

beforeEach(() => {
  calls = [];
  Element.prototype.animate = function (this: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) {
    const cancel = vi.fn();
    calls.push({ target: this, keyframes, options, cancel });
    return { cancel } as unknown as Animation;
  } as unknown as typeof Element.prototype.animate;
});
afterEach(() => {
  Element.prototype.animate = original;
});

// Words a visitor could read as a real cloud product (Requirement 2.14).
const SERVICE_WORDS = /cloud run|firestore|firebase|gcp|google|aws|azure|lambda|s3\b|bigquery|cloud sql|vercel|netlify|heroku|supabase/i;

describe("HeroIllustration content", () => {
  it("is a hidden inline SVG with the title-block note, no digit and no service name", () => {
    stubReducedMotion(false);
    const { container } = render(<HeroIllustration />);
    const svg = container.querySelector("svg") as SVGSVGElement;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    const text = [...svg.querySelectorAll("text")].map((t) => t.textContent ?? "").join(" ");
    expect(text).toContain(ILLUSTRATION_NOTE);
    expect(text).not.toMatch(/\d/);
    expect(text).not.toMatch(SERVICE_WORDS);
    expect(HERO_BOXES.map((b) => b.label)).toEqual(["Browser", "Web app", "API", "Database", "Storage"]);
    expect(svg.querySelector("title, desc, foreignObject, image, a")).toBeNull();
  });

  it("the finished drawing is the static state of every line and the markers start hidden", () => {
    stubReducedMotion(true);
    const { container } = render(<HeroIllustration />);
    const lines = container.querySelectorAll("[data-hero-line]");
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(line.getAttribute("stroke-dashoffset")).toBe("0");
    for (const marker of container.querySelectorAll("[data-hero-marker]")) expect(marker.getAttribute("opacity")).toBe("0");
  });
});

describe("HeroIllustration motion", () => {
  it("draws each line once, staggered by at most 120 ms, each within the expressive band, then one marker pass", () => {
    stubReducedMotion(false);
    const { container } = render(<HeroIllustration />);
    const lineCount = container.querySelectorAll("[data-hero-line]").length;
    const draws = calls.filter((c) => c.target.hasAttribute("data-hero-line"));
    const markers = calls.filter((c) => c.target.hasAttribute("data-hero-marker"));
    expect(draws).toHaveLength(lineCount);
    expect(markers).toHaveLength(lineCount);
    const [lo, hi] = BAND_LIMITS.expressive;
    draws.forEach((call, i) => {
      expect(call.keyframes.at(-1)).toEqual({ strokeDashoffset: 0 });
      expect(call.options.iterations ?? 1).toBe(1);
      expect(Number(call.options.duration)).toBeGreaterThanOrEqual(lo);
      expect(Number(call.options.duration)).toBeLessThanOrEqual(hi);
      if (i > 0) expect(Number(call.options.delay) - Number(draws[i - 1]?.options.delay)).toBeLessThanOrEqual(EXPRESSIVE_STAGGER_MS);
    });
    for (const call of markers) {
      expect(call.options.iterations ?? 1).toBe(1);
      expect(call.options.fill).toBe("none");
      expect(call.keyframes.at(-1)?.opacity).toBe(0);
      expect(Number(call.options.duration)).toBeLessThanOrEqual(hi);
    }
  });

  it("lineTiming keeps each marker after its own line", () => {
    for (let i = 0; i < 4; i += 1) {
      const t = lineTiming(i);
      expect(t.drawDelay).toBe(i * EXPRESSIVE_STAGGER_MS);
      expect(t.markerDelay).toBe(t.drawDelay + t.drawDuration);
    }
  });

  it("with reduced motion it starts finished and animates nothing", () => {
    stubReducedMotion(true);
    render(<HeroIllustration />);
    expect(calls).toHaveLength(0);
  });

  it("animate={false} shows the finished drawing with no motion", () => {
    stubReducedMotion(false);
    render(<HeroIllustration animate={false} />);
    expect(calls).toHaveLength(0);
  });

  it("cancels its animations on unmount", () => {
    stubReducedMotion(false);
    const view = render(<HeroIllustration />);
    view.unmount();
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls) expect(c.cancel).toHaveBeenCalled();
  });
});
