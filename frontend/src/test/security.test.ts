/**
 * Task 17.4 source scan (Requirements 5.2, 5.6, 10.1-10.8).
 *
 * Every non-test source file under src/, plus index.html and vite.config.ts,
 * is read as text and checked:
 * - `dangerouslySetInnerHTML` and `innerHTML` / `outerHTML` assignments appear
 *   only in components/results/DiagramView.tsx;
 * - Mermaid is imported only dynamically, only by DiagramView, and initialised
 *   once, with the strict settings spread first and never overridden;
 * - no source string holds a Mermaid `click` directive, and the strict
 *   grammar rejects one;
 * - the only `VITE_` variable is `VITE_API_BASE_URL`;
 * - index.html preloads exactly one font, the Estimate Serif file, with
 *   as="font", type="font/woff2" and crossorigin (frontend-design.md).
 *
 * The checks are pure functions over a path-to-text map, so the last block
 * feeds them deliberate violations to prove they fire.
 */
import { describe, expect, it } from "vitest";

import { MERMAID_SECURITY } from "../components/results/DiagramView";
import { FALLBACK_DIAGRAM, parseSafeDiagram } from "../lib/diagramGrammar";

type Sources = ReadonlyMap<string, string>;

const DIAGRAM_VIEW = "components/results/DiagramView.tsx";
/** The one approved display font file (frontend-design.md, tech-stack.md Approved assets). */
const FONT_FILE = "/fonts/estimate-serif-600-latin.woff2";

const raw = import.meta.glob<string>(["../**/*.{ts,tsx}", "../../index.html", "../../vite.config.ts"], {
  eager: true,
  query: "?raw",
  import: "default",
});

/** Path relative to src/ ("components/ui/Drawer.tsx"), or to frontend/ for the two root files. */
const SOURCES: Sources = new Map(
  Object.entries(raw)
    .filter(([path]) => !/\.test\.tsx?$/.test(path) && !path.startsWith("./"))
    .map(([path, text]) => [path.startsWith("../../") ? path.slice(6) : path.replace(/^\.\.\//, ""), text]),
);

// -------------------------------------------------------------- checks ----

/** Files that use `dangerouslySetInnerHTML` or assign `innerHTML` / `outerHTML`. */
function rawHtmlUsers(sources: Sources): string[] {
  const pattern = /dangerouslySetInnerHTML|\.(?:innerHTML|outerHTML)\s*=(?!=)/;
  return [...sources].filter(([, text]) => pattern.test(text)).map(([path]) => path).sort();
}

/** Every reason the Mermaid setup is unsafe; empty when it is safe. */
function mermaidProblems(sources: Sources): string[] {
  const problems: string[] = [];
  for (const [path, text] of sources) {
    if (/from\s*["']mermaid(?:\/[^"']*)?["']|import\s*["']mermaid["']/.test(text)) {
      problems.push(`${path}: static import of mermaid`);
    }
    if (path !== DIAGRAM_VIEW && /import\(\s*["']mermaid["']\s*\)/.test(text)) {
      problems.push(`${path}: imports mermaid outside DiagramView`);
    }
    for (const m of text.matchAll(/securityLevel\s*:\s*(["'`]?)(\w+)\1/g)) {
      if (m[2] !== "strict") problems.push(`${path}: securityLevel ${m[2]}`);
    }
    const calls = [...text.matchAll(/\.initialize\s*\(([^;]*?)\)\s*;/g)];
    if (calls.length > 0 && path !== DIAGRAM_VIEW) problems.push(`${path}: initialize() outside DiagramView`);
    for (const [, args = ""] of calls) {
      const body = /^\s*\{\s*\.\.\.MERMAID_SECURITY\s*,([^}]*)\}\s*$/.exec(args);
      if (!body) problems.push(`${path}: initialize() does not start with ...MERMAID_SECURITY`);
      else if (/\b(?:securityLevel|startOnLoad|htmlLabels)\b|\.\.\./.test(body[1] ?? "")) {
        problems.push(`${path}: initialize() overrides the security settings`);
      }
    }
  }
  const diagramView = sources.get(DIAGRAM_VIEW) ?? "";
  if ([...diagramView.matchAll(/\.initialize\s*\(/g)].length !== 1) problems.push("DiagramView: expected one initialize()");
  return problems;
}

/** Files holding a Mermaid `click` directive (`click A callback`, `click A href`, `click A "url"`). */
function clickDirectives(sources: Sources): string[] {
  const pattern = /\bclick\s+[A-Za-z_]\w*\s+(?:call\b|href\b|callback\b|["'`])/;
  return [...sources].filter(([, text]) => pattern.test(text)).map(([path]) => path).sort();
}

/** Every distinct `VITE_` variable name. */
function viteVariables(sources: Sources): string[] {
  const names = new Set<string>();
  for (const text of sources.values()) for (const m of text.matchAll(/\bVITE_[A-Z0-9_]+\b/g)) names.add(m[0]);
  return [...names].sort();
}

/** Every reason index.html breaks the single-preload rule; empty when it is fine. */
function fontPreloadProblems(html: string): string[] {
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
  const preloads = links.filter((l) => /\brel\s*=\s*["']?preload\b/i.test(l));
  // A preload counts as a font if it says as="font" or points at a WOFF/WOFF2 file.
  const fonts = preloads.filter((l) => /\bas\s*=\s*["']?font\b/i.test(l) || /\.woff2?\b/i.test(l));
  const problems: string[] = [];
  if (fonts.length !== 1) problems.push(`expected one font preload, found ${fonts.length}`);
  for (const l of fonts) {
    if (!/\bas\s*=\s*["']font["']/i.test(l)) problems.push('preload without as="font"');
    if (!/\btype\s*=\s*["']font\/woff2["']/i.test(l)) problems.push('preload without type="font/woff2"');
    if (!/\scrossorigin(?:\s|=|\/?>)/i.test(l)) problems.push("preload without crossorigin");
    const href = /\bhref\s*=\s*["']([^"']+)["']/i.exec(l)?.[1];
    if (href !== FONT_FILE) problems.push(`preload href ${href ?? "missing"}`);
  }
  return problems;
}

// --------------------------------------------------------------- tests ----

describe("source scan", () => {
  it("reads every source file plus index.html and vite.config.ts", () => {
    expect(SOURCES.size).toBeGreaterThan(80);
    expect(SOURCES.has(DIAGRAM_VIEW)).toBe(true);
    expect(SOURCES.has("index.html")).toBe(true);
    expect(SOURCES.has("vite.config.ts")).toBe(true);
    expect([...SOURCES.keys()].some((p) => p.includes(".test."))).toBe(false);
  });

  it("raw HTML appears only in DiagramView", () => {
    expect(rawHtmlUsers(SOURCES)).toEqual([DIAGRAM_VIEW]);
  });

  it("Mermaid is lazy, initialised once and only with securityLevel strict", () => {
    expect(mermaidProblems(SOURCES)).toEqual([]);
    expect(SOURCES.get(DIAGRAM_VIEW)).toMatch(/import\(\s*"mermaid"\s*\)/);
    expect(MERMAID_SECURITY).toEqual({ securityLevel: "strict", startOnLoad: false, htmlLabels: false });
  });

  it("no source holds a click directive, and the strict grammar rejects one", () => {
    expect(clickDirectives(SOURCES)).toEqual([]);
    expect(parseSafeDiagram(FALLBACK_DIAGRAM).ok).toBe(true);
    for (const line of ["click A callback", "click A href \"javascript:alert(1)\"", "click A call alert()"]) {
      expect(parseSafeDiagram(`${FALLBACK_DIAGRAM}\n    ${line}`).ok).toBe(false);
    }
  });

  it("the only VITE_ variable is VITE_API_BASE_URL", () => {
    expect(viteVariables(SOURCES)).toEqual(["VITE_API_BASE_URL"]);
  });

  it("index.html preloads exactly one font, the Estimate Serif file", () => {
    expect(fontPreloadProblems(SOURCES.get("index.html") ?? "")).toEqual([]);
  });
});

describe("the checks catch violations", () => {
  const base = new Map(SOURCES);
  const withFile = (path: string, text: string): Sources => new Map([...base, [path, text]]);

  it("raw HTML outside DiagramView", () => {
    expect(rawHtmlUsers(withFile("components/X.tsx", "el.innerHTML = s;"))).toContain("components/X.tsx");
    expect(rawHtmlUsers(withFile("components/Y.tsx", "<p dangerouslySetInnerHTML={{ __html: s }} />"))).toContain(
      "components/Y.tsx",
    );
    expect(rawHtmlUsers(withFile("components/Z.tsx", "if (el.innerHTML === s) {}"))).not.toContain("components/Z.tsx");
  });

  it("unsafe Mermaid setups", () => {
    expect(mermaidProblems(withFile("lib/a.ts", 'import mermaid from "mermaid";'))).toEqual(["lib/a.ts: static import of mermaid"]);
    expect(mermaidProblems(withFile("lib/b.ts", 'await import("mermaid");'))).toEqual(["lib/b.ts: imports mermaid outside DiagramView"]);
    expect(mermaidProblems(withFile("lib/c.ts", 'const c = { securityLevel: "loose" };'))).toEqual(["lib/c.ts: securityLevel loose"]);
    const view = base.get(DIAGRAM_VIEW) ?? "";
    const override = view.replace('theme: "base"', 'theme: "base", securityLevel: "strict", htmlLabels: true');
    expect(mermaidProblems(withFile(DIAGRAM_VIEW, override))).toContain(`${DIAGRAM_VIEW}: initialize() overrides the security settings`);
    const unspread = view.replace("...MERMAID_SECURITY, ", "");
    expect(mermaidProblems(withFile(DIAGRAM_VIEW, unspread))).toContain(
      `${DIAGRAM_VIEW}: initialize() does not start with ...MERMAID_SECURITY`,
    );
  });

  it("click directives and extra VITE_ variables", () => {
    expect(clickDirectives(withFile("lib/d.ts", 'const s = "click A callback";'))).toEqual(["lib/d.ts"]);
    expect(clickDirectives(withFile("lib/e.ts", "// a double click in one frame"))).toEqual([]);
    expect(viteVariables(withFile("lib/f.ts", "import.meta.env.VITE_SECRET"))).toEqual(["VITE_API_BASE_URL", "VITE_SECRET"]);
  });

  it("unsafe font preloads", () => {
    const good = `<link rel="preload" href="${FONT_FILE}" as="font" type="font/woff2" crossorigin />`;
    const page = (links: string) => `<head><link rel="icon" type="image/svg+xml" href="/favicon.svg" />${links}</head>`;
    expect(fontPreloadProblems(page(good))).toEqual([]);
    expect(fontPreloadProblems(page(""))).toEqual(["expected one font preload, found 0"]);
    expect(fontPreloadProblems(page(good + good))).toEqual(["expected one font preload, found 2"]);
    expect(fontPreloadProblems(page(good.replace(" crossorigin", "")))).toEqual(["preload without crossorigin"]);
    expect(fontPreloadProblems(page(good.replace('as="font"', 'as="style"')))).toEqual(['preload without as="font"']);
    expect(fontPreloadProblems(page(good.replace(' type="font/woff2"', "")))).toEqual(['preload without type="font/woff2"']);
    expect(fontPreloadProblems(page(good.replace(FONT_FILE, "/fonts/other.woff2")))).toEqual(["preload href /fonts/other.woff2"]);
  });
});
