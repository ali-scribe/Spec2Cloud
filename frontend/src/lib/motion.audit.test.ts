/**
 * Task 16.2 source audit of the motion rules (Requirement 14; DESIGN-SYSTEM.md 9).
 *
 * Every non-test source file under src/ is read as text and checked:
 * - no transition on all properties, and Tailwind or CSS transitions name only allowed properties;
 * - WAAPI keyframe objects use only opacity, transform, offset and easing;
 * - no duration or delay is a number typed into an animation (tokens only),
 *   expressive tokens are used only by the named one-shot motions, and the
 *   stagger constants are at most 120 ms;
 * - literal translations are at most 8 px;
 * - keyframe opacity below 0.6 appears only in documented exits and fades;
 * - nothing repeats forever except the indeterminate progress line.
 *
 * The checks are pure functions, so the last block feeds them deliberate
 * violations to prove they fire. Plain uses of words such as `width` or
 * `left` (inline styles, layout classes) are not animation and are not flagged:
 * only keyframe objects that hold an animated property, transition lists and
 * CSS transition and keyframe rules are inspected.
 *
 * Tailwind scans every file, tests included, for class names. Forbidden class
 * names in this file are therefore built with `tw()` from pieces, so they
 * never reach the production CSS.
 */
const tw = (...parts: string[]): string => parts.join("");
const TRANSITION_ALL = tw("transition", "-all");
import { describe, expect, it } from "vitest";

import { DRAWER_SHIFT_PX, ENTER_OPACITY, MARKER_SAMPLES, SHIFT_PX } from "./animate";
import {
  BAND_LIMITS,
  DURATION_BAND,
  DURATION_MS,
  EXPRESSIVE_STAGGER_MS,
  PROGRESS_CYCLE_MS,
  STAGGER_MAX_ITEMS,
  STAGGER_MS,
  type DurationToken,
} from "./motion";

// ------------------------------------------------------------- sources ----
const raw = import.meta.glob<string>("../**/*.{ts,tsx,css}", { eager: true, query: "?raw", import: "default" });

/** Path relative to src/, for example "components/ui/Drawer.tsx". */
const SOURCES: ReadonlyMap<string, string> = new Map(
  Object.entries(raw)
    .filter(([path]) => !/\.test\.tsx?$/.test(path) && !path.startsWith("../test/") && !path.endsWith(".d.ts"))
    // Vite names files in this folder "./x" and the rest "../dir/x".
    .map(([path, text]) => [path.startsWith("./") ? `lib/${path.slice(2)}` : path.replace(/^\.\.\//, ""), text]),
);

// ---------------------------------------------------------- allowlists ----
/**
 * Documented exceptions. Each entry is a file and how many times it may do
 * the thing; a new occurrence anywhere else, or an extra one here, fails.
 */
export const ALLOW = {
  /** The hero draws its connection lines with stroke-dashoffset (design.md "Landing page", Requirement 2.14, 14.2). */
  strokeDashoffset: new Map([["components/landing/HeroIllustration.tsx", 2]]),
  /** The only repeating animation: the indeterminate progress sweep, shown only while a request runs (14.6). */
  infinite: new Map([["lib/animate.ts", 1]]),
  /**
   * Keyframe opacity below 0.6 that is not a content entrance:
   * - animate.ts: the overlay exit (to 0), the progress fade at the end of each cycle, the edge marker fading out;
   * - HeroIllustration.tsx: the hero direction marker fading out;
   * - viewTransition.ts: the old view fading out while the new view is shown from 0.6;
   * - MoneyFigure.tsx: the 180 ms money crossfade (Requirement 14.8); the old figure stays visible underneath.
   */
  lowOpacity: new Map([
    ["lib/animate.ts", 3],
    ["components/landing/HeroIllustration.tsx", 1],
    ["lib/viewTransition.ts", 1],
    ["components/results/MoneyFigure.tsx", 2],
  ]),
  /** Expressive tokens (300-500 ms, one-shot) only for the named moments of Requirement 14.2. */
  expressiveUse: new Map<string, ReadonlySet<DurationToken>>([
    ["components/landing/HeroIllustration.tsx", new Set(["draw", "travel"])], // hero lines and marker
    ["components/results/TitleBlock.tsx", new Set(["draw"])], // first-result rule
    ["lib/animate.ts", new Set(["travel"])], // Explorer edge marker (travelAlong)
    ["lib/viewTransition.ts", new Set(["expressive"])], // landing-to-planner transition
  ]),
} as const;

const KEYFRAME_KEYS = new Set(["opacity", "transform", "offset", "easing", "composite"]);
const ANIMATED_KEYS = new Set(["opacity", "transform", "offset", "strokeDashoffset"]);
const TRANSITION_OK = new Set(["opacity", "transform", "translate", "scale", "rotate", "color", "background-color", "border-color", "outline-color", "fill", "stroke"]);
const LAYOUT = /^(all|width|height|top|left|right|bottom|inset|margin|padding|min-|max-)/;
const EXPRESSIVE: ReadonlySet<DurationToken> = new Set(["expressive", "travel", "draw"]);

// ------------------------------------------------------------- scanners ---
export interface Violation {
  file: string;
  rule: string;
  detail: string;
}

/** Drops comments and replaces `${...}` template parts, so text and data-driven values are not scanned. */
export function clean(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`\w])\/\/.*$/gm, "$1")
    .replace(/\$\{[^{}]*\}/g, "X");
}

/** Innermost object literals that hold an animated property: the WAAPI keyframes. */
function keyframeObjects(text: string): { body: string; keys: string[] }[] {
  const out: { body: string; keys: string[] }[] = [];
  for (const m of text.matchAll(/\{([^{}]*)\}/g)) {
    const body = m[1] ?? "";
    const keys = [...body.matchAll(/(?:^|[,\s])([A-Za-z_$][\w$]*)\s*:(?!:)/g)].map((k) => k[1] as string);
    if (keys.some((k) => ANIMATED_KEYS.has(k))) out.push({ body, keys });
  }
  return out;
}

function count(map: ReadonlyMap<string, number>, file: string): number {
  return map.get(file) ?? 0;
}

export function auditSource(file: string, source: string): Violation[] {
  const text = clean(source);
  const v: Violation[] = [];
  const add = (rule: string, detail: string) => v.push({ file, rule, detail });

  // Transitions: Tailwind classes and CSS.
  if (new RegExp(`\\b${TRANSITION_ALL}\\b`).test(text)) add("all-properties-transition", TRANSITION_ALL);
  for (const m of text.matchAll(/\btransition-\[([^\]]+)\]/g)) {
    for (const prop of (m[1] ?? "").split(",").map((p) => p.trim())) {
      if (LAYOUT.test(prop) || !TRANSITION_OK.has(prop)) add("transition-property", prop);
    }
  }
  for (const m of text.matchAll(/(?:^|[;{\s])transition(?:-property)?\s*:\s*([^;}]+)/g)) {
    for (const part of (m[1] ?? "").split(",")) {
      const prop = part.trim().split(/\s+/)[0] ?? "";
      if (LAYOUT.test(prop)) add("transition-property", prop);
    }
  }
  for (const m of text.matchAll(/@keyframes[^{]*\{([\s\S]*?)\n\}/g)) {
    for (const prop of (m[1] ?? "").matchAll(/([a-z-]+)\s*:/g)) if (LAYOUT.test(prop[1] ?? "")) add("keyframe-property", prop[1] ?? "");
  }
  if (/animation(?:-iteration-count)?\s*:[^;}]*\binfinite\b/.test(text)) add("infinite", "CSS infinite");
  if (/\banimate-(spin|ping|pulse|bounce|\[)/.test(text)) add("infinite", "Tailwind animate-* class");

  // WAAPI keyframes.
  let strokeUses = 0;
  let lowOpacity = 0;
  for (const kf of keyframeObjects(text)) {
    for (const key of kf.keys) {
      if (key === "strokeDashoffset") strokeUses += 1;
      else if (!KEYFRAME_KEYS.has(key) && (ANIMATED_KEYS.has(key) || LAYOUT.test(key) || /^[a-z]+[A-Z]?\w*$/.test(key))) {
        // Any other key in a keyframe object (width, left, filter, ...) is not allowed.
        add("keyframe-property", key);
      }
    }
    for (const o of kf.body.matchAll(/\bopacity\s*:\s*(\d*\.?\d+)/g)) if (Number(o[1]) < ENTER_OPACITY) lowOpacity += 1;
  }
  if (strokeUses > count(ALLOW.strokeDashoffset, file)) add("strokeDashoffset", `${strokeUses} uses`);
  if (lowOpacity > count(ALLOW.lowOpacity, file)) add("opacity", `${lowOpacity} keyframes below ${ENTER_OPACITY}`);

  // Repetition.
  const infinite = [...text.matchAll(/\biterations\s*:\s*(Infinity|Number\.POSITIVE_INFINITY)/g)].length;
  if (infinite > count(ALLOW.infinite, file)) add("infinite", `${infinite} infinite animations`);

  // Durations and delays: tokens, never typed numbers.
  // JavaScript option keys only; CSS `animation-duration` and `transition-duration` (the reduced-motion rule) are not timing literals here.
  for (const m of text.matchAll(/(?<![\w-])(duration|delay)\s*:\s*(\d+)/g)) add("literal-timing", `${m[1]}: ${m[2]}`);
  for (const m of text.matchAll(/\bduration-(\d+|\[[^\]]*\])/g)) add("literal-timing", `duration-${m[1]}`);
  for (const m of text.matchAll(/\bduration-\((--[\w-]+)\)/g)) if (!/^--s2c-dur-(fast|base|slow)$/.test(m[1] ?? "")) add("duration-class", m[1] ?? "");
  for (const m of text.matchAll(/(?:durationMs\(\s*"(\w+)"|DURATION_MS\.(\w+))/g)) {
    const token = (m[1] ?? m[2]) as DurationToken;
    if (EXPRESSIVE.has(token) && !(ALLOW.expressiveUse.get(file)?.has(token) ?? false)) add("expressive-token", token);
  }

  // Literal translations (data-driven ones are template values, replaced above).
  for (const m of text.matchAll(/translate(?:X|Y|3d)?\(\s*(-?\d*\.?\d+)px(?:\s*,\s*(-?\d*\.?\d+)px)?/g)) {
    for (const n of [m[1], m[2]]) if (n !== undefined && Math.abs(Number(n)) > 8) add("translate", `${n}px`);
  }
  for (const m of text.matchAll(/-?translate-[xy]-(\d+(?:\.\d+)?|\[[^\]]+\])/g)) {
    const value = m[1] ?? "";
    const px = value.startsWith("[") ? Number(/(-?\d*\.?\d+)px/.exec(value)?.[1] ?? NaN) : Number(value) * 4;
    if (!Number.isFinite(px) || Math.abs(px) > 8) add("translate", m[0]);
  }
  return v;
}

// --------------------------------------------------------------- audit ----
describe("motion source audit", () => {
  it("reads the frontend sources (and not the tests)", () => {
    expect(SOURCES.size).toBeGreaterThan(60);
    expect([...SOURCES.keys()].some((p) => p.endsWith(".test.ts") || p.endsWith(".test.tsx"))).toBe(false);
    for (const file of ["lib/animate.ts", "styles/index.css", "components/ui/Drawer.tsx", "components/landing/HeroIllustration.tsx"]) {
      expect(SOURCES.has(file)).toBe(true);
    }
  });

  it("every source file follows the motion rules", () => {
    const violations = [...SOURCES].flatMap(([file, text]) => auditSource(file, text));
    expect(violations).toEqual([]);
  });

  it("every documented exception still exists, so the allowlist cannot silently go stale", () => {
    const uses = (re: RegExp, file: string) => [...clean(SOURCES.get(file) ?? "").matchAll(re)].length;
    for (const [file, n] of ALLOW.strokeDashoffset) expect(uses(/\bstrokeDashoffset\s*:/g, file)).toBe(n);
    for (const [file, n] of ALLOW.infinite) expect(uses(/\biterations\s*:\s*Infinity/g, file)).toBe(n);
    for (const [file, n] of ALLOW.lowOpacity) expect(uses(/\bopacity\s*:\s*0(?:\.[0-5]\d*)?\b(?!\.)/g, file)).toBe(n);
  });
});

describe("motion constants", () => {
  it.each(Object.entries(DURATION_BAND))("token %s (%s band) is inside its band", (token, band) => {
    const [lo, hi] = BAND_LIMITS[band];
    const ms = DURATION_MS[token as Exclude<DurationToken, "instant">];
    expect(ms).toBeGreaterThanOrEqual(lo);
    expect(ms).toBeLessThanOrEqual(hi);
  });

  it("expressive tokens are one-shot and used only by the named moments", () => {
    for (const token of EXPRESSIVE) expect(DURATION_BAND[token as Exclude<DurationToken, "instant">]).toBe("expressive");
    for (const tokens of ALLOW.expressiveUse.values()) for (const t of tokens) expect(EXPRESSIVE.has(t)).toBe(true);
  });

  it("the progress cycle is the documented 1,200 ms special case, outside the entrance and exit bands", () => {
    expect(PROGRESS_CYCLE_MS).toBe(1200);
    expect(Object.values(DURATION_MS)).not.toContain(PROGRESS_CYCLE_MS);
  });

  it("staggers are at most 120 ms, and the reveal counts at most 6 rows", () => {
    expect(STAGGER_MS).toBe(40);
    expect(EXPRESSIVE_STAGGER_MS).toBeLessThanOrEqual(120);
    expect(STAGGER_MAX_ITEMS).toBe(6);
    const css = SOURCES.get("styles/index.css") ?? "";
    for (const m of css.matchAll(/--s2c-stagger[\w-]*:\s*(\d+)ms/g)) expect(Number(m[1])).toBeLessThanOrEqual(120);
    const explorer = SOURCES.get("components/architecture/DiagramExplorer.tsx") ?? "";
    expect(explorer).toMatch(/index \* STAGGER_MS/);
  });

  it("entrance shifts are at most 8 px and entrances start at 0.6 opacity or more", () => {
    expect(Math.abs(SHIFT_PX)).toBeLessThanOrEqual(8);
    expect(Math.abs(DRAWER_SHIFT_PX)).toBeLessThanOrEqual(8);
    expect(ENTER_OPACITY).toBeGreaterThanOrEqual(0.6);
    expect(MARKER_SAMPLES).toBeLessThanOrEqual(12);
  });
});

describe("the audit catches deliberate violations", () => {
  const rules = (file: string, text: string) => auditSource(file, text).map((v) => v.rule);

  it.each<[string, string, string]>([
    ["transition on all properties", `cx("${TRANSITION_ALL}")`, "all-properties-transition"],
    ["layout transition list", `cx("${tw("transition-", "[width,opacity]")}")`, "transition-property"],
    ["unknown transition property", `cx("${tw("transition-", "[filter]")}")`, "transition-property"],
    ["CSS layout transition", ".a { transition: height 200ms; }", "transition-property"],
    ["CSS keyframes on left", "@keyframes slide {\n  from { left: 0; }\n}\n", "keyframe-property"],
    ["CSS infinite", ".a { animation: x 1s infinite; }", "infinite"],
    ["Tailwind pulse", `cx("${tw("motion-safe:animate", "-pulse")}")`, "infinite"],
    ["WAAPI width", "el.animate([{ width: 0, opacity: 1 }, { width: 10, opacity: 1 }], o)", "keyframe-property"],
    ["WAAPI top", "el.animate([{ top: 0, transform: 'none' }], o)", "keyframe-property"],
    ["entrance below 0.6", "el.animate([{ opacity: 0.2 }, { opacity: 1 }], o)", "opacity"],
    ["infinite outside progress", "play(el, f, { duration: d, iterations: Infinity })", "infinite"],
    ["typed duration", "play(el, f, { duration: 250 })", "literal-timing"],
    ["typed delay", "play(el, f, { duration: d, delay: 200 })", "literal-timing"],
    ["arbitrary duration class", `cx("${tw("duration-", "[350ms]")}")`, "literal-timing"],
    ["expressive token elsewhere", 'play(el, f, { duration: durationMs("draw") })', "expressive-token"],
    ["large literal translate", "el.animate([{ transform: 'translateY(16px)', opacity: 1 }], o)", "translate"],
    ["large Tailwind translate", `cx("${tw("hover:-translate", "-y-4")}")`, "translate"],
    ["stroke-dashoffset outside the hero", "el.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], o)", "strokeDashoffset"],
  ])("%s", (_name, snippet, rule) => {
    expect(rules("components/new/Example.tsx", snippet)).toContain(rule);
  });

  it("a violation injected into a real source file is caught", () => {
    const button = SOURCES.get("components/ui/Button.tsx") ?? "";
    expect(auditSource("components/ui/Button.tsx", button)).toEqual([]);
    const broken = button.replace("transition-[background-color,transform]", "transition-[background-color,height]");
    expect(broken).not.toBe(button);
    expect(auditSource("components/ui/Button.tsx", broken).map((v) => v.detail)).toEqual(["height"]);
    const drawer = SOURCES.get("components/ui/Drawer.tsx") ?? "";
    expect(auditSource("components/ui/Drawer.tsx", `${drawer}\nel.animate([{ opacity: 0.3 }], o);`).map((v) => v.rule)).toEqual(["opacity"]);
  });

  it("permits only the documented exceptions, in their own files", () => {
    const hero = "line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], o)";
    expect(rules("components/landing/HeroIllustration.tsx", hero)).toEqual([]);
    expect(rules("components/landing/HeroIllustration.tsx", `${hero}\n${hero}`)).toContain("strokeDashoffset");
    const loop = "play(el, f, { duration: PROGRESS_CYCLE_MS, iterations: Infinity })";
    expect(rules("lib/animate.ts", loop)).toEqual([]);
    expect(rules("lib/animate.ts", `${loop}\n${loop}`)).toContain("infinite");
    expect(rules("lib/viewTransition.ts", 'root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DURATION_MS.expressive })')).toEqual([]);
  });

  it("does not flag ordinary layout words, data-driven movement or comments", () => {
    const ok = [
      '<div style={{ width: `${scale * 100}%` }} className="h-4 w-full left-0 top-2" />',
      "flipFrom(el, { left: 0, width: 10 }, { left: 4, width: 20 }, true)",
      "play(el, [{ transform: `translateX(${dx}px) scaleX(${sx})` }, { transform: \"none\" }], { duration: d })",
      "frames.push({ transform: `translate(${p.x}px, ${p.y}px)`, opacity: 1, offset: o })",
      `// never ${TRANSITION_ALL}, never translateY(40px)\nconst a = 1;`,
      'const url = "http://www.w3.org/2000/svg";',
    ];
    for (const text of ok) expect(rules("components/new/Example.tsx", text)).toEqual([]);
  });
});
