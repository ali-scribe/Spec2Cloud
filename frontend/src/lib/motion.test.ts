import { afterEach, describe, expect, it, vi } from "vitest";

import css from "../styles/index.css?raw";
import {
  BAND_LIMITS,
  DURATION_BAND,
  DURATION_MS,
  EASING,
  EXPRESSIVE_STAGGER_MS,
  REDUCED_MOTION_QUERY,
  STAGGER_MS,
  durationMs,
  prefersReducedMotion,
  type DurationToken,
} from "./motion";

/** Body of the first top-level `:root {` rule (the token block). */
function rootBody(): string {
  const start = css.indexOf(":root {");
  return css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
}

function cssMs(body: string, name: string): number {
  const match = new RegExp(`--s2c-${name}:\\s*(\\d+)ms;`).exec(body);
  if (!match?.[1]) throw new Error(`missing --s2c-${name}`);
  return Number(match[1]);
}

const reducedBlock = (() => {
  const start = css.indexOf("@media (prefers-reduced-motion: reduce)");
  return start < 0 ? "" : css.slice(start);
})();

describe("motion tokens", () => {
  it.each(Object.entries(DURATION_MS))("--s2c-dur-%s in index.css equals %i ms", (name, ms) => {
    expect(cssMs(rootBody(), `dur-${name}`)).toBe(ms);
  });

  it.each(Object.entries(DURATION_BAND))("%s sits in the %s band", (token, band) => {
    const [min, max] = BAND_LIMITS[band];
    const ms = DURATION_MS[token as DurationToken];
    expect(ms).toBeGreaterThanOrEqual(min);
    expect(ms).toBeLessThanOrEqual(max);
  });

  it("uses the approved band limits", () => {
    expect(BAND_LIMITS).toEqual({ micro: [100, 180], functional: [180, 300], expressive: [300, 500] });
  });

  it("staggers match the CSS and the 120 ms expressive limit", () => {
    expect(cssMs(rootBody(), "stagger")).toBe(STAGGER_MS);
    expect(cssMs(rootBody(), "stagger-expressive")).toBe(EXPRESSIVE_STAGGER_MS);
    expect(EXPRESSIVE_STAGGER_MS).toBeLessThanOrEqual(120);
  });

  it.each(Object.entries(EASING))("easing %s matches the CSS token", (name, value) => {
    expect(rootBody()).toContain(`--s2c-ease-${name}: ${value};`);
  });

  it("Tailwind's default transition uses the micro duration and standard easing", () => {
    expect(css).toContain("--default-transition-duration: var(--s2c-dur-fast);");
    expect(css).toContain("--default-transition-timing-function: var(--s2c-ease-standard);");
  });
});

describe("reduced motion in index.css", () => {
  it("has a reduced-motion block", () => {
    expect(reducedBlock).not.toBe("");
  });

  it.each(Object.keys(DURATION_BAND))("sets --s2c-dur-%s to 0 ms", (name) => {
    expect(reducedBlock).toContain(`--s2c-dur-${name}: 0ms;`);
  });

  it("sets both staggers to 0 ms and finishes any animation or transition at once", () => {
    expect(reducedBlock).toContain("--s2c-stagger: 0ms;");
    expect(reducedBlock).toContain("--s2c-stagger-expressive: 0ms;");
    expect(reducedBlock).toContain("animation-duration: 0.01ms !important;");
    expect(reducedBlock).toContain("animation-iteration-count: 1 !important;");
    expect(reducedBlock).toContain("transition-duration: 0.01ms !important;");
  });

  // Tailwind scans test files for class names, so the forbidden utility is built from pieces here;
  // written out in full it would put an unused rule in the production CSS.
  const transitionAll = ["transition", "all"].join("-");

  it("never transitions all properties or animates layout properties", () => {
    expect(css).not.toMatch(new RegExp(`${transitionAll}|transition:\\s*all`));
    // The check still fires on a deliberate violation.
    expect(`.x { @apply ${transitionAll}; }`).toMatch(new RegExp(`${transitionAll}|transition:\\s*all`));
    expect(".x { transition: all 200ms; }").toMatch(new RegExp(`${transitionAll}|transition:\\s*all`));
    expect(css).not.toMatch(/transition(-property)?:[^;]*\b(width|height|top|left)\b/);
    for (const block of css.matchAll(/@keyframes[^{]*\{([\s\S]*?)\n\}/g)) {
      expect(block[1]).not.toMatch(/\b(width|height|top|left)\s*:/);
    }
  });
});

describe("prefersReducedMotion and durationMs", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function mockMatchMedia(matches: boolean) {
    const matchMedia = vi.fn((query: string) => ({ matches, media: query }));
    vi.stubGlobal("matchMedia", matchMedia);
    return matchMedia;
  }

  it.each([true, false])("returns the matchMedia value (%s)", (matches) => {
    const matchMedia = mockMatchMedia(matches);
    expect(prefersReducedMotion()).toBe(matches);
    expect(matchMedia).toHaveBeenCalledWith(REDUCED_MOTION_QUERY);
  });

  it("returns false when matchMedia is unavailable", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(prefersReducedMotion()).toBe(false);
  });

  it.each(Object.keys(DURATION_MS) as DurationToken[])("durationMs(%s) is 0 under reduced motion", (token) => {
    expect(durationMs(token, true)).toBe(0);
    expect(durationMs(token, false)).toBe(DURATION_MS[token]);
  });

  it("durationMs reads the media query by default", () => {
    mockMatchMedia(true);
    expect(durationMs("draw")).toBe(0);
    mockMatchMedia(false);
    expect(durationMs("draw")).toBe(450);
  });
});