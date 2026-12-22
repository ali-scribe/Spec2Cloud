/**
 * Design tokens: the values in index.css must equal the approved table in
 * docs/design/DESIGN-SYSTEM.md section 10 (mirrored in
 * .kiro/steering/frontend-design.md), and the pairs the design uses must meet
 * WCAG 2.2 AA in both themes. Same relative-luminance formula as
 * tests/test_app.py.
 *
 * Coverage carried over from the earlier token set (56 cases), re-valued to
 * the new names: text, link -> ink, warn, warn-text -> warn, danger on every
 * ground; on-primary/primary -> on-ink/ink; focus ring (link) -> focus;
 * primary as a control boundary -> ink; border-strong -> control; and
 * "border-strong is stronger than border" -> "control is stronger than rule".
 * No threshold is lowered and the ground set is only extended.
 */
import { describe, expect, it } from "vitest";

import css from "./index.css?raw";

type Theme = "dark" | "light";
type Tokens = Record<string, string>;

const APPROVED: Record<Theme, Tokens> = {
  dark: {
    page: "#121513",
    surface: "#191d1a",
    "surface-2": "#222723",
    hover: "#202521",
    selected: "#1e2a3c",
    rule: "#39403a",
    control: "#76807a",
    text: "#e3e7e1",
    "text-2": "#aab3a8",
    ink: "#8db4ff",
    "ink-hover": "#a9c6ff",
    "on-ink": "#121513",
    danger: "#ff9f94",
    warn: "#f0b74a",
    free: "#7fc98a",
    disabled: "#7f8780",
    "category-compute": "#9fb8e6",
    "category-database": "#c9a8ff",
    "category-storage": "#e8b65e",
    "category-networking": "#6fd3c6",
    "category-security": "#ff9dbb",
    "category-other": "#aab3a8",
  },
  light: {
    page: "#f4f5f2",
    surface: "#ffffff",
    "surface-2": "#e9ebe6",
    hover: "#eef0ec",
    selected: "#e3ebf6",
    rule: "#c9cdc4",
    control: "#6b7268",
    text: "#1a1e1a",
    "text-2": "#4a5148",
    ink: "#1f4e8c",
    "ink-hover": "#183f73",
    "on-ink": "#ffffff",
    danger: "#b3261e",
    warn: "#7a4f00",
    free: "#2b6436",
    disabled: "#7d847b",
    "category-compute": "#2f5d9e",
    "category-database": "#6b3fa0",
    "category-storage": "#7a5200",
    "category-networking": "#17665f",
    "category-security": "#9b2c4f",
    "category-other": "#555c54",
  },
};

/** Tokens defined as references to other tokens (same in both themes). */
const ALIASES: Record<string, string> = {
  focus: "ink",
  "chart-known": "ink",
  "chart-free": "free",
  "chart-unknown": "warn",
  "chart-baseline": "text",
};

const GROUNDS = ["page", "surface", "surface-2", "hover", "selected"] as const;
const SHEET_GROUNDS = ["page", "surface", "surface-2"] as const;
// Colours used for normal-size text, on every ground.
const TEXT_COLOURS = ["text", "text-2", "ink", "danger", "warn", "free"] as const;
const CATEGORIES = ["compute", "database", "storage", "networking", "security", "other"] as const;
const CHART_MARKERS = Object.keys(ALIASES).filter((name) => name.startsWith("chart-"));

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

const rootBody = ruleBody(css, ":root");
const parsed = {
  dark: tokensIn(rootBody),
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
  const value = APPROVED[theme][ALIASES[name] ?? name];
  if (!value) throw new Error(`unknown token ${theme}.${name}`);
  return value;
}

/** The one approved self-hosted display family (frontend-design.md). */
const APPROVED_FONT_FAMILY = "Estimate Serif";
/** Metric-tuned fallback faces for it: local() sources only. */
const FALLBACK_FAMILY = /^Estimate Serif Fallback(?: [A-Za-z][A-Za-z ]*)?$/;

/** Every reason the stylesheet's @font-face rules break the font rule; empty when it is fine. */
function fontFaceProblems(source: string): string[] {
  const problems: string[] = [];
  for (const [, body = ""] of source.matchAll(/@font-face\s*\{([^}]*)\}/gi)) {
    const family = /font-family\s*:\s*(["']?)([^;"']+)\1\s*;/i.exec(body)?.[2]?.trim() ?? "missing";
    // url(...) is consumed whole, so a ";" inside a data: URL does not end the src descriptor early.
    const src = /src\s*:\s*((?:url\([^)]*\)|[^;])+)/i.exec(body)?.[1] ?? "";
    const urls = [...src.matchAll(/url\(\s*(["']?)([^"')]+)\1\s*\)/gi)].map((m) => m[2] ?? "");
    const locals = [...src.matchAll(/local\(/gi)].length;
    if (FALLBACK_FAMILY.test(family)) {
      if (urls.length > 0) problems.push(`${family}: fallback face loads a file`);
      if (locals === 0) problems.push(`${family}: fallback face has no local() source`);
      continue;
    }
    if (family !== APPROVED_FONT_FAMILY) {
      problems.push(`family ${family}`);
      continue;
    }
    if (urls.length === 0) problems.push(`${family}: no url()`);
    if (locals > 0) problems.push(`${family}: local() in the approved face`);
    for (const url of urls) {
      if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(url)) problems.push(`${family}: remote or data src ${url}`);
      if (!/\.woff2(?:[?#].*)?$/i.test(url)) problems.push(`${family}: not woff2 ${url}`);
    }
    for (const [, format = ""] of src.matchAll(/format\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
      if (format.toLowerCase() !== "woff2") problems.push(`${family}: format ${format}`);
    }
    const display = /font-display\s*:\s*([a-z-]+)/i.exec(body)?.[1]?.toLowerCase();
    if (display !== "optional") problems.push(`${family}: font-display ${display ?? "missing"}`);
  }
  return problems;
}

describe("contrast formula", () => {
  it("matches known WCAG reference values", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    expect(contrast("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
  });
});

describe("colour tokens in index.css", () => {
  it("dark values (the :root default) equal the approved table", () => {
    expect(parsed.dark).toEqual(APPROVED.dark);
  });

  it("light values equal the approved table in both light rules", () => {
    expect(parsed.lightMedia).toEqual(APPROVED.light);
    expect(parsed.lightAttribute).toEqual(APPROVED.light);
  });

  it("the OS light preference does not override an explicit dark choice", () => {
    expect(css).toContain("@media (prefers-color-scheme: light)");
    expect(css).toContain(':root:not([data-theme="dark"]) {');
    expect(css).toContain(':root[data-theme="light"] {');
    expect(rootBody).toContain("color-scheme: dark;");
  });

  it.each(Object.entries(ALIASES))("--s2c-%s points at --s2c-%s", (name, target) => {
    expect(rootBody).toContain(`--s2c-${name}: var(--s2c-${target});`);
  });

  it("every colour token is exposed to Tailwind through @theme", () => {
    for (const name of [...Object.keys(APPROVED.dark), ...Object.keys(ALIASES)]) {
      expect(css).toContain(`--color-${name}: var(--s2c-${name});`);
    }
  });

  it("clears Tailwind's default colours, shadows and radii", () => {
    expect(css).toContain("--color-*: initial;");
    expect(css).toContain("--shadow-*: initial;");
    expect(css).toContain("--inset-shadow-*: initial;");
    expect(css).toContain("--drop-shadow-*: initial;");
    expect(css).toContain("--radius-*: initial;");
  });
});

describe("surface, type and layout tokens", () => {
  it("radii are 2 px for controls, 4 px for panels and full only for markers", () => {
    expect(rootBody).toMatch(/--s2c-radius-control:\s*2px;/);
    expect(rootBody).toMatch(/--s2c-radius-panel:\s*4px;/);
    expect(rootBody).toMatch(/--s2c-radius-marker:\s*9999px;/);
    for (const name of ["control", "panel", "marker"]) {
      expect(css).toContain(`--radius-${name}: var(--s2c-radius-${name});`);
    }
  });

  it("shadow-float is the only shadow, with a value per theme", () => {
    expect(css).toContain("--shadow-float: var(--s2c-shadow-float);");
    expect(css.match(/--shadow-[a-z]+:/g)).toEqual(["--shadow-float:"]);
    expect(rootBody).toContain("--s2c-shadow-float: 0 8px 24px rgb(0 0 0 / 0.5);");
    for (const selector of [':root:not([data-theme="dark"])', ':root[data-theme="light"]']) {
      expect(ruleBody(css, selector)).toContain("--s2c-shadow-float: 0 8px 24px rgb(26 30 26 / 0.16);");
    }
  });

  it("contains no gradient, backdrop filter or remote font, and only the approved display family", () => {
    expect(css).not.toMatch(/gradient\(/i);
    expect(css).not.toMatch(/backdrop-filter/i);
    expect(fontFaceProblems(css)).toEqual([]);
    expect(css).not.toMatch(/@import\s+url\(/i);
    expect(css).not.toMatch(/fonts\.googleapis/i);
  });

  it("uses the system sans and mono stacks", () => {
    expect(css).toContain(
      '--font-sans: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;',
    );
    expect(css).toContain(
      '--font-mono: ui-monospace, "Cascadia Code", "SF Mono", Menlo, Consolas, "Liberation Mono", monospace;',
    );
  });

  it("declares the Estimate Serif face once, its two Georgia fallback faces and both display stacks", () => {
    const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/gi)].map((m) => m[1] ?? "");
    expect(faces).toHaveLength(3);
    const display = faces[0] ?? "";
    const fallback = faces[1] ?? "";
    const titles = faces[2] ?? "";
    expect(display).toContain('font-family: "Estimate Serif";');
    expect(display).toContain("font-weight: 600;");
    expect(display).toContain("font-display: optional;");
    expect(display).toContain('src: url("/fonts/estimate-serif-600-latin.woff2") format("woff2");');
    expect(fallback).toContain('font-family: "Estimate Serif Fallback";');
    expect(fallback).toContain("src: local(\"Georgia\");");
    for (const descriptor of ["size-adjust: 89.09%;", "ascent-override: 116.29%;", "descent-override: 37.60%;", "line-gap-override: 0%;"]) {
      expect(fallback).toContain(descriptor);
    }
    expect(titles).toContain('font-family: "Estimate Serif Fallback Titles";');
    expect(titles).toContain("src: local(\"Georgia\");");
    for (const descriptor of ["size-adjust: 93.32%;", "ascent-override: 111.02%;", "descent-override: 35.90%;", "line-gap-override: 0%;"]) {
      expect(titles).toContain(descriptor);
    }
    expect(css).toContain(
      '--font-display: "Estimate Serif", "Estimate Serif Fallback", ui-serif, Georgia, Cambria, "Times New Roman", serif;',
    );
    expect(css).toContain(
      '--font-display-title: "Estimate Serif", "Estimate Serif Fallback Titles", ui-serif, Georgia, Cambria, "Times New Roman", serif;',
    );
  });

  it("the PKR figure rule uses the display family with lining tabular figures and the narrow-width step-down", () => {
    const rule = /\[data-figure="pkr"\]\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(rule).toContain("font-family: var(--font-display);");
    expect(rule).toContain("font-variant-numeric: lining-nums tabular-nums;");
    expect(rule).toContain("font-size: var(--text-figure);");
    expect(rule).toContain("line-height: var(--text-figure--line-height);");
    expect(rule).toContain("letter-spacing: var(--text-figure--letter-spacing);");
    expect(rule).toContain("overflow-wrap: anywhere;");
    const media = /@media \(min-width: 40rem\)\s*\{\s*\[data-figure="pkr"\]\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(media).toContain("font-size: clamp(2.5rem, 5vw, 3.5rem);");
    expect(media).toContain("line-height: 1.1;");
  });

  it("chapter titles use the titles display family at weight 400 on the 2xl step", () => {
    const rule = /\[data-chapter-heading\]\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(rule).toContain("font-family: var(--font-display-title);");
    expect(rule).toContain("font-weight: 400;");
    expect(rule).toContain("font-size: var(--text-2xl);");
    expect(rule).toContain("line-height: var(--text-2xl--line-height);");
  });

  it("only the PKR figure selector uses the figure display family", () => {
    expect([...css.matchAll(/var\(--font-display\)/g)]).toHaveLength(1);
    expect(/\[data-figure="pkr"\]\s*\{[^}]*font-family:\s*var\(--font-display\)/s.test(css)).toBe(true);
  });

  it("only the chapter title selector uses the titles display family", () => {
    expect([...css.matchAll(/var\(--font-display-title\)/g)]).toHaveLength(1);
    expect(/\[data-chapter-heading\]\s*\{[^}]*font-family:\s*var\(--font-display-title\)/s.test(css)).toBe(true);
  });

  it("jump targets keep clear of the sticky chapter strip through one height property", () => {
    expect(css).toContain("section[data-chapter],");
    expect(css).toContain("section[data-sheet],");
    expect(css).toContain('tr[id^="line-"] {');
    expect(css).toContain("scroll-margin-top: calc(var(--s2c-strip-h, 0px) + 1rem);");
    expect(css).toContain("scroll-padding-top: calc(var(--s2c-strip-h, 0px) + 1rem);");
    expect([...css.matchAll(/scroll-margin-top: calc\(var\(--s2c-strip-h/g)]).toHaveLength(1);
    expect([...css.matchAll(/scroll-padding-top: calc\(var\(--s2c-strip-h/g)]).toHaveLength(1);
  });

  it.each([
    ["xs", "0.75rem", "1rem"],
    ["sm", "0.875rem", "1.25rem"],
    ["base", "1rem", "1.5rem"],
    ["lg", "1.1875rem", "1.75rem"],
    ["xl", "1.4375rem", "1.875rem"],
    ["2xl", "1.75rem", "2.125rem"],
    ["figure", "2.5rem", "2.75rem"],
    ["display", "clamp(2.5rem, 5vw, 3.5rem)", "1.1"],
  ])("type step text-%s is %s with line height %s", (step, size, lineHeight) => {
    expect(css).toContain(`--text-${step}: ${size};`);
    expect(css).toContain(`--text-${step}--line-height: ${lineHeight};`);
  });

  it("has a 4 px spacing base, the content widths and the 1440 px breakpoint", () => {
    expect(css).toContain("--spacing: 0.25rem;");
    expect(css).toContain("--container-content: 90rem;");
    expect(css).toContain("--container-results: 55rem;");
    expect(css).toContain("--container-panel: 22.5rem;");
    expect(css).toContain("--container-prose: 68ch;");
    expect(css).toContain("--breakpoint-2xl: 90rem;");
  });

  it("draws a 2 px focus ring with a 2 px offset in the focus colour", () => {
    expect(css).toMatch(/:focus-visible \{\s*outline: 2px solid var\(--s2c-focus\);\s*outline-offset: 2px;/);
  });

  it("honours reduced motion", () => {
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });
});

describe.each<Theme>(["dark", "light"])("WCAG 2.2 AA contrast, %s theme", (theme) => {
  it.each(TEXT_COLOURS.flatMap((fg) => GROUNDS.map((bg) => [fg, bg] as const)))(
    "%s text on %s is at least 4.5:1",
    (fg, bg) => {
      expect(contrast(token(theme, fg), token(theme, bg))).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(["ink", "ink-hover"] as const)("button text (on-ink) on %s is at least 4.5:1", (bg) => {
    expect(contrast(token(theme, "on-ink"), token(theme, bg))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(GROUNDS)("the focus ring on %s is at least 3:1", (bg) => {
    expect(contrast(token(theme, "focus"), token(theme, bg))).toBeGreaterThanOrEqual(3);
  });

  // Primary buttons draw their boundary in ink.
  it.each(["page", "surface"] as const)("control boundaries (ink) on %s are at least 3:1", (bg) => {
    expect(contrast(token(theme, "ink"), token(theme, bg))).toBeGreaterThanOrEqual(3);
  });

  // Inputs, slider track and toggles use control, on every ground they sit on.
  it.each(GROUNDS)("control boundaries (control) on %s are at least 3:1", (bg) => {
    expect(contrast(token(theme, "control"), token(theme, bg))).toBeGreaterThanOrEqual(3);
  });

  it("control is stronger than the decorative rule on every ground", () => {
    for (const bg of GROUNDS) {
      expect(contrast(token(theme, "control"), token(theme, bg))).toBeGreaterThan(
        contrast(token(theme, "rule"), token(theme, bg)),
      );
    }
  });

  it.each(CHART_MARKERS.flatMap((fg) => SHEET_GROUNDS.map((bg) => [fg, bg] as const)))(
    "chart marker %s on %s is at least 3:1",
    (fg, bg) => {
      expect(contrast(token(theme, fg), token(theme, bg))).toBeGreaterThanOrEqual(3);
    },
  );

  it.each(CATEGORIES.flatMap((cat) => GROUNDS.map((bg) => [cat, bg] as const)))(
    "category %s marker on %s is at least 3:1",
    (cat, bg) => {
      expect(contrast(token(theme, `category-${cat}`), token(theme, bg))).toBeGreaterThanOrEqual(3);
    },
  );

  // The selected surface alone is not a visible boundary, which is why it is
  // always paired with a 2 px ink rule or outline (Requirement 13.9).
  it("selected is below 3:1 against surface, so it needs an ink rule", () => {
    expect(contrast(token(theme, "selected"), token(theme, "surface"))).toBeLessThan(3);
    expect(contrast(token(theme, "ink"), token(theme, "selected"))).toBeGreaterThanOrEqual(3);
  });

  // Large text (24 px, or 18.66 px bold) needs 3:1. Every text pair above
  // already meets 4.5:1, so large text passes by construction.
});

/**
 * The font rule (frontend-design.md, redesign-foundations design §8): only the
 * approved family, self-hosted WOFF2 on the app's own origin with
 * font-display: optional, plus local()-only metric-tuned fallback faces.
 */
describe("the font checker accepts the approved face and rejects everything else", () => {
  const face = (body: string) => `@font-face { ${body} }`;
  const APPROVED_FACE = face(
    'font-family: "Estimate Serif"; font-style: normal; font-weight: 600; font-display: optional; src: url("/fonts/estimate-serif-600-latin.woff2") format("woff2"); unicode-range: U+0020-007E, U+00A0, U+2013-2014, U+2018-2019, U+201C-201D, U+2212;',
  );
  const FALLBACK_FACE = face(
    'font-family: "Estimate Serif Fallback"; src: local("Georgia"), local("Noto Serif"); size-adjust: 104%; ascent-override: 92%; descent-override: 26%; line-gap-override: 0%;',
  );
  const TITLES_FACE = face(
    'font-family: "Estimate Serif Fallback Titles"; src: local("Georgia"); size-adjust: 93.32%; ascent-override: 111.02%; descent-override: 35.90%; line-gap-override: 0%;',
  );
  const approvedWith = (src: string, display = "font-display: optional;") =>
    face(`font-family: "Estimate Serif"; ${display} src: ${src};`);

  it.each<[string, string]>([
    ["P1: the complete approved face", APPROVED_FACE],
    ["P2: the approved face plus its fallback faces", `${APPROVED_FACE}\n${FALLBACK_FACE}\n${TITLES_FACE}`],
    ["P3: a relative path and no format()", face("font-family: 'Estimate Serif'; font-display: optional; src: url(./fonts/a.woff2);")],
    ["P4: a second, named fallback face", face('font-family: "Estimate Serif Fallback Noto"; src: local("Noto Serif"); size-adjust: 101%;')],
    ["P5: the real index.css", css],
  ])("%s has no problems", (_name, source) => {
    expect(fontFaceProblems(source)).toEqual([]);
  });

  it.each<[string, string, string[]]>([
    ["N1: another family", face('font-family: "Inter"; font-display: optional; src: url("/fonts/inter.woff2") format("woff2");'), ["family Inter"]],
    ["N2: a remote https source", approvedWith("url(https://fonts.gstatic.com/x.woff2)"), ["Estimate Serif: remote or data src https://fonts.gstatic.com/x.woff2"]],
    ["N3: a protocol-relative source", approvedWith("url(//cdn.example.com/x.woff2)"), ["Estimate Serif: remote or data src //cdn.example.com/x.woff2"]],
    [
      "N4: an inlined data URL",
      approvedWith('url("data:font/woff2;base64,AAAA")'),
      ["Estimate Serif: remote or data src data:font/woff2;base64,AAAA", "Estimate Serif: not woff2 data:font/woff2;base64,AAAA"],
    ],
    [
      "N5: a WOFF file and format",
      approvedWith('url(/fonts/a.woff) format("woff")'),
      ["Estimate Serif: not woff2 /fonts/a.woff", "Estimate Serif: format woff"],
    ],
    ["N6: font-display swap", approvedWith('url("/fonts/a.woff2")', "font-display: swap;"), ["Estimate Serif: font-display swap"]],
    ["N7: no font-display", approvedWith('url("/fonts/a.woff2")', ""), ["Estimate Serif: font-display missing"]],
    [
      "N8: a fallback face that loads a file",
      face('font-family: "Estimate Serif Fallback"; src: url(/fonts/x.woff2); size-adjust: 104%;'),
      ["Estimate Serif Fallback: fallback face loads a file", "Estimate Serif Fallback: fallback face has no local() source"],
    ],
    [
      "N9: a valid face before an invalid one does not mask it",
      `${APPROVED_FACE}\n${face('font-family: "Inter"; font-display: optional; src: url("/fonts/inter.woff2");')}`,
      ["family Inter"],
    ],
    [
      "N10: the old reserved name",
      face('font-family: "Source Serif 4"; font-display: optional; src: url("/fonts/a.woff2") format("woff2");'),
      ["family Source Serif 4"],
    ],
    [
      "N11: the old reserved name as a fallback face",
      face('font-family: "Source Serif 4 Fallback"; src: local("Georgia"); size-adjust: 89.09%;'),
      ["family Source Serif 4 Fallback"],
    ],
  ])("%s is reported", (_name, source, expected) => {
    expect(fontFaceProblems(source)).toEqual(expected);
  });
});