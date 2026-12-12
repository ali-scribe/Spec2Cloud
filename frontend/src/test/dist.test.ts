// @vitest-environment node
/**
 * Task 17.4 build-output checks (Requirements 1.6, 5.2, 5.6, 10.1-10.8).
 *
 * Runs only when S2C_CHECK_DIST=1 is set, after `npm run build`, and fails
 * with a clear message if dist/ is missing. It checks:
 * - no file in dist/ contains GEMINI_API_KEY, S2C_ or a Google API key
 *   pattern, and Vite reads no .env file (envDir and loadEnv unused, and
 *   frontend/ holds no .env file; the file contents are never read);
 * - the entry chunk is the one module script in dist/index.html (not a
 *   hard-coded hashed name), and the chunks it loads statically hold no
 *   Mermaid code: Mermaid is reached only through a dynamic import();
 * - the runtime dependencies are still the four approved packages.
 *
 * Bundle size is reported, never enforced. The entry JavaScript is gzipped
 * with Node's zlib and compared with 81.9 kB, an undocumented figure from the
 * design docs written before the redesign (DESIGN-SYSTEM.md section 18,
 * RESOURCE-MAP.md). It is a reference, not a budget. The Mermaid chunks and
 * the total of all lazy chunks are reported too, for Task 17.7. Node's
 * default gzip level can differ by about 1% from the figure in Vite's build
 * log. Vitest hides the console output of passing tests, so run:
 *   npm run build
 *   set S2C_CHECK_DIST=1 && npx vitest run src/test/dist.test.ts --silent=false
 *
 * The file runs in Vitest's node environment, so import.meta.url is a file
 * URL. Node's fs, url and zlib are imported through a variable specifier (the project
 * has no @types/node) and checked at runtime before use.
 */
import { describe, expect, it } from "vitest";

const HISTORICAL_REFERENCE_KB = 81.9;
const APPROVED_DEPENDENCIES = ["mermaid", "react", "react-dom", "react-router"];
/** Strings from Mermaid's core that app code never contains. */
const MERMAID_SIGNATURES = ["flowchart-v2", "Diagram with id"];
const SECRET_PATTERNS: readonly (string | RegExp)[] = ["GEMINI_API_KEY", "S2C_", /AIza[0-9A-Za-z_-]{35}/];

interface Fs {
  existsSync(path: string): boolean;
  readdirSync(path: string, options: { recursive: true }): string[];
  readdirSync(path: string): string[];
  readFileSync(path: string): Uint8Array;
  readFileSync(path: string, encoding: "utf8"): string;
}
interface NodeUrl {
  fileURLToPath(url: string): string;
}
interface Zlib {
  gzipSync(data: Uint8Array): Uint8Array;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function nodeModule<T>(id: string, functions: readonly string[]): Promise<T> {
  const mod: unknown = await import(/* @vite-ignore */ id);
  if (!isRecord(mod) || !functions.every((name) => typeof mod[name] === "function")) {
    throw new Error(`${id} does not provide ${functions.join(", ")}`);
  }
  return mod as T;
}

function envFlag(): string | undefined {
  const process: unknown = Reflect.get(globalThis, "process");
  const env: unknown = isRecord(process) ? process.env : undefined;
  const value: unknown = isRecord(env) ? env.S2C_CHECK_DIST : undefined;
  return typeof value === "string" ? value : undefined;
}

/** frontend/ and frontend/dist/, as file URLs; turned into paths with fileURLToPath. */
const ROOT_URL = new URL("../../", import.meta.url).href;
const DIST_URL = new URL("dist/", ROOT_URL).href;

const kB = (bytes: number): number => Math.round(bytes / 10) / 100;

/** Relative `./name.js` chunks a chunk imports statically, and those it imports dynamically. */
function chunkImports(code: string): { staticImports: string[]; dynamicImports: string[] } {
  const staticImports = [...code.matchAll(/\b(?:import|export)\s*(?:[^"'`();]*?\bfrom\s*)?["'`]\.\/([^"'`]+\.js)["'`]/g)];
  const dynamicImports = [...code.matchAll(/\bimport\(\s*["'`]\.\/([^"'`]+\.js)["'`]\s*\)/g)];
  return { staticImports: staticImports.map((m) => m[1] ?? ""), dynamicImports: dynamicImports.map((m) => m[1] ?? "") };
}

describe("dist/ (S2C_CHECK_DIST=1)", async () => {
  if (envFlag() !== "1") {
    it.skip("runs only with S2C_CHECK_DIST=1, after npm run build", () => {});
    return;
  }
  const fs = await nodeModule<Fs>("node:fs", ["existsSync", "readdirSync", "readFileSync"]);
  const zlib = await nodeModule<Zlib>("node:zlib", ["gzipSync"]);
  const { fileURLToPath } = await nodeModule<NodeUrl>("node:url", ["fileURLToPath"]);
  const ROOT = fileURLToPath(ROOT_URL);
  const inRoot = (name: string): string => fileURLToPath(new URL(name, ROOT_URL).href);
  const inDist = (name: string): string => fileURLToPath(new URL(name, DIST_URL).href);

  if (!fs.existsSync(inDist("index.html"))) {
    throw new Error("dist/ is missing or incomplete: run `npm run build` in frontend/ before S2C_CHECK_DIST=1.");
  }

  const read = (name: string): string => fs.readFileSync(inDist(name), "utf8");
  const gzipBytes = (name: string): number => zlib.gzipSync(fs.readFileSync(inDist(name))).length;
  const files = fs.readdirSync(fileURLToPath(DIST_URL), { recursive: true }).map((f) => f.replaceAll("\\", "/"));
  const scripts = files.filter((f) => f.startsWith("assets/") && f.endsWith(".js"));

  const html = read("index.html");
  const moduleScripts = [...html.matchAll(/<script\b[^>]*\btype="module"[^>]*\bsrc="\/(assets\/[^"]+\.js)"/g)].map((m) => m[1] ?? "");
  const preloads = [...html.matchAll(/<link\b[^>]*\brel="modulepreload"[^>]*\bhref="\/(assets\/[^"]+\.js)"/g)].map((m) => m[1] ?? "");
  const entry = moduleScripts[0] ?? "";

  /** The entry chunk and every chunk it or index.html loads before any dynamic import: what `/` loads. */
  const initial = new Set<string>();
  const queue = [entry, ...preloads];
  while (queue.length > 0) {
    const name = queue.shift() ?? "";
    if (initial.has(name)) continue;
    initial.add(name);
    for (const dep of chunkImports(read(name)).staticImports) queue.push(`assets/${dep}`);
  }
  const lazy = scripts.filter((f) => !initial.has(f));
  const mermaidChunks = lazy.filter((f) => /^assets\/mermaid[.-]/.test(f));

  it("index.html loads exactly one module script, the entry chunk, and it exists", () => {
    expect(moduleScripts).toHaveLength(1);
    expect(scripts).toContain(entry);
    expect(Object.fromEntries([...initial].map((f) => [f, scripts.includes(f)]))).toEqual(
      Object.fromEntries([...initial].map((f) => [f, true])),
    );
  });

  it("no file in dist/ contains GEMINI_API_KEY, S2C_ or a Google API key", () => {
    const found: string[] = [];
    for (const name of files.filter((f) => /\.(?:js|css|html|svg|json|txt|map)$/.test(f))) {
      const text = read(name);
      for (const pattern of SECRET_PATTERNS) {
        if (typeof pattern === "string" ? text.includes(pattern) : pattern.test(text)) found.push(`${name}: ${String(pattern)}`);
      }
    }
    expect(files.length).toBeGreaterThan(10);
    expect(found).toEqual([]);
  });

  it("Vite reads no .env file", () => {
    const config = fs.readFileSync(inRoot("vite.config.ts"), "utf8");
    expect(config).not.toMatch(/\benvDir\b|\bloadEnv\b|\benvPrefix\b/);
    // Only the names are listed; no .env file is opened.
    expect(fs.readdirSync(ROOT).filter((name) => name.startsWith(".env"))).toEqual([]);
  });

  it("Mermaid is only in dynamically imported chunks, never in what the landing page loads", () => {
    expect(mermaidChunks.length).toBeGreaterThan(0);
    expect([...initial].filter((f) => /mermaid|katex|cytoscape|dagre|elk|d3-/i.test(f))).toEqual([]);
    // The signatures are real Mermaid code, so their absence below means something.
    for (const signature of MERMAID_SIGNATURES) expect(lazy.some((f) => read(f).includes(signature))).toBe(true);
    for (const name of initial) {
      const code = read(name);
      expect(MERMAID_SIGNATURES.filter((s) => code.includes(s)), name).toEqual([]);
      expect(chunkImports(code).staticImports.filter((dep) => mermaidChunks.includes(`assets/${dep}`)), name).toEqual([]);
    }
    const dynamic = [...initial].flatMap((name) => chunkImports(read(name)).dynamicImports);
    expect(dynamic.some((dep) => /^mermaid\.core-/.test(dep))).toBe(true);
  });

  it("the runtime dependencies are the four approved packages", () => {
    const pkg: unknown = JSON.parse(fs.readFileSync(inRoot("package.json"), "utf8"));
    const deps = isRecord(pkg) && isRecord(pkg.dependencies) ? Object.keys(pkg.dependencies).sort() : [];
    expect(
      deps,
      "A runtime dependency changed without passing the adoption gate (.kiro/steering/tech-stack.md, 'Dependency adoption gate')",
    ).toEqual(APPROVED_DEPENDENCIES);
  });

  it("reports the entry, Mermaid and lazy chunk sizes (gzip, reported only, no budget)", () => {
    const entryKb = kB(gzipBytes(entry));
    const initialKb = kB([...initial].reduce((sum, f) => sum + gzipBytes(f), 0));
    const lazyKb = kB(lazy.reduce((sum, f) => sum + gzipBytes(f), 0));
    const delta = Math.round((entryKb - HISTORICAL_REFERENCE_KB) * 100) / 100;
    const lines = [
      "Bundle report (gzip with Node zlib defaults, which can differ about 1% from Vite's log; 1 kB = 1,000 bytes; reported only, not enforced)",
      `  entry ${entry}: ${entryKb} kB`,
      `  historical reference: ${HISTORICAL_REFERENCE_KB} kB (undocumented pre-redesign design-doc figure, not a budget)`,
      `  difference: ${delta >= 0 ? "+" : ""}${delta} kB`,
      `  chunks loaded by / (${initial.size}): ${initialKb} kB`,
      ...mermaidChunks.map((f) => `  lazy ${f}: ${kB(gzipBytes(f))} kB`),
      `  all lazy chunks (${lazy.length}): ${lazyKb} kB`,
    ];
    console.warn(lines.join("\n"));
    expect(entryKb).toBeGreaterThan(0);
    expect(lazy.length).toBeGreaterThan(0);
  });
});
