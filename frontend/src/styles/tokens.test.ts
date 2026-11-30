/**
 * Design tokens: the values in index.css must equal the approved table in
 * .kiro/steering/frontend-design.md, and the pairs the design uses must meet
 * WCAG 2.2 AA. Same relative-luminance formula as tests/test_app.py.
 */
import { describe, expect, it } from "vitest";

import css from "./index.css?raw";

type Theme = "dark" | "light";
type Tokens = Record<string, string>;

const APPROVED: Record<Theme, Tokens> = {
  dark: {
    page: "#0f131c",
    surface: "#181c24",
    "surface-2": "#262a33",
    border: "#3c4947",
    "border-strong": "#667c78",
    text: "#dfe2ee",
    primary: "#0f766e",
    "on-primary": "#ffffff",
    link: "#4fdbc8",
    warn: "#ffb95f",
    danger: "#ffb4ab",
    "warn-text": "#f5c451",
  },
  light: {
    page: "#f6f8fa",
    surface: "#ffffff",
    "surface-2": "#eef2f5",
    border: "#c3ccd5",
    "border-strong": "#75899e",
    text: "#1b2330",
    primary: "#0f766e",
    "on-primary": "#ffffff",
    link: "#0f766e",
    warn: "#a14b00",
    danger: "#b42318",
    "warn-text": "#6b4700",
  },
};

const BACKGROUNDS = ["page", "surface", "surface-2"] as const;
// Colours used for text (normal size), on every background.
const TEXT_COLOURS = ["text", "link", "warn", "warn-text", "danger"] as const;

/** Body of the first rule whose selector is exactly `selector`. */
function ruleBody(source: string, selector: string): string {
  const start = source.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`selector not found: ${selector}`);
  const open = source.indexOf("{", start);
  const close = source.indexOf("}", open);
  return source.slice(open + 1, close);
}

function tokensIn(body: string): Tokens {
  const tokens: Tokens = {};
  for (const match of body.matchAll(/--s2c-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    const [, name, value] = match;
    if (name && value) tokens[name] = value.toLowerCase();
  }
  return tokens;
}

const parsed = {
  dark: tokensIn(ruleBody(css, ":root")),
  lightMedia: tokensIn(ruleBody(css, ':root:not([data-theme="dark"])')),
  lightAttribute: tokensIn(ruleBody(css, ':root[data-theme="light"]')),
};

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => channel(Number.parseInt(hex.slice(i, i + 2), 16)));
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

function token(theme: Theme, name: string): string {
  const value = APPROVED[theme][name];
  if (!value) throw new Error(`unknown token ${theme}.${name}`);
  return value;
}

describe("contrast formula", () => {
  it("matches known WCAG reference values", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    expect(contrast("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
  });
});

describe("design tokens in index.css", () => {
  it("dark (default) values equal the approved table", () => {
    expect(parsed.dark).toEqual(APPROVED.dark);
  });

  it("light values equal the approved table in both light rules", () => {
    expect(parsed.lightMedia).toEqual(APPROVED.light);
    expect(parsed.lightAttribute).toEqual(APPROVED.light);
  });

  it("every token is exposed to Tailwind through @theme", () => {
    for (const name of Object.keys(APPROVED.dark)) {
      expect(css).toContain(`--color-${name}: var(--s2c-${name});`);
    }
  });

  it("clears Tailwind's default colours and shadows", () => {
    expect(css).toContain("--color-*: initial;");
    expect(css).toContain("--shadow-*: initial;");
  });

  it("keeps transitions short and honours reduced motion", () => {
    expect(css).toContain("--default-transition-duration: 150ms;");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });
});

describe.each<Theme>(["dark", "light"])("WCAG 2.2 AA contrast, %s theme", (theme) => {
  it.each(TEXT_COLOURS.flatMap((fg) => BACKGROUNDS.map((bg) => [fg, bg] as const)))(
    "%s text on %s is at least 4.5:1",
    (fg, bg) => {
      expect(contrast(token(theme, fg), token(theme, bg))).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("button text (on-primary) on primary is at least 4.5:1", () => {
    expect(contrast(token(theme, "on-primary"), token(theme, "primary"))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(BACKGROUNDS)("the focus ring (link) on %s is at least 3:1", (bg) => {
    expect(contrast(token(theme, "link"), token(theme, bg))).toBeGreaterThanOrEqual(3);
  });

  // Same rule as tests/test_app.py: control boundaries (slider, inputs) use the
  // primary colour and need 3:1 against the page and card backgrounds.
  it.each(["page", "surface"] as const)("control boundaries (primary) on %s are at least 3:1", (bg) => {
    expect(contrast(token(theme, "primary"), token(theme, bg))).toBeGreaterThanOrEqual(3);
  });

  // Interactive control boundaries (inputs, slider track, toggles) use
  // border-strong, which must reach 3:1 on every background, including
  // surface-2 where primary does not (dark primary on surface-2 is 2.63:1).
  it.each(BACKGROUNDS)("control boundaries (border-strong) on %s are at least 3:1", (bg) => {
    expect(contrast(token(theme, "border-strong"), token(theme, bg))).toBeGreaterThanOrEqual(3);
  });

  it("border-strong is stronger than the decorative border on every background", () => {
    for (const bg of BACKGROUNDS) {
      expect(contrast(token(theme, "border-strong"), token(theme, bg))).toBeGreaterThan(
        contrast(token(theme, "border"), token(theme, bg)),
      );
    }
  });

  // Large text (24 px, or 18.66 px bold) needs 3:1. Every text pair above
  // already meets 4.5:1, so large text passes by construction.
});
