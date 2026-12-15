// @vitest-environment node
/**
 * Public assets of the redesign-type-and-brand spec (Requirements 2.5, 3.5,
 * 3.6, 4.1, 4.2, 12.1-12.5), read as files from frontend/public/:
 * - favicon.svg draws the Logomark paths on a 32-unit grid, switches theme
 *   token colours with prefers-color-scheme, and holds no gradient, filter,
 *   mask, opacity, script or external reference;
 * - public/fonts/ holds only the Estimate Serif WOFF2 and OFL.txt;
 * - the font is WOFF2, at most 60,000 bytes, named without "source", and its
 *   decompressed tables hold the Estimate Serif name, no "Source Serif" name,
 *   and the tnum and lnum feature tags;
 * - OFL.txt holds Adobe's notice with the Reserved Font Name and the OFL 1.1 text.
 *
 * The byte search for tnum and lnum guards against a rebuilt file without
 * them; the authoritative check is the GSUB feature list read with fontTools
 * in the Font_Build (design section 8). Node modules are imported through a
 * variable specifier (the project has no @types/node) and checked at runtime.
 */
import { describe, expect, it } from "vitest";

import { LOGOMARK_PATHS } from "../components/layout/Brand";

const FONT_NAME = "estimate-serif-600-latin.woff2";
const MAX_FONT_BYTES = 60_000;
/** Theme tokens from frontend-design.md, light then dark. */
const FAVICON_COLOURS = [
  "#ffffff", // surface, light
  "#1a1e1a", // text, light
  "#1f4e8c", // ink, light
  "#191d1a", // surface, dark
  "#e3e7e1", // text, dark
  "#8db4ff", // ink, dark
];
const FAVICON_FORBIDDEN = ["gradient", "<filter", "filter:", "filter=", "<mask", "mask:", "mask=", "opacity", "blur", "shadow", "<script", "<image", "href", "@import", "url("];

interface Fs {
  readdirSync(path: string): string[];
  readFileSync(path: string): Uint8Array;
  readFileSync(path: string, encoding: "utf8"): string;
}
interface NodeUrl {
  fileURLToPath(url: string): string;
}
interface Zlib {
  brotliDecompressSync(data: Uint8Array): Uint8Array;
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

/** Every reason favicon.svg breaks Requirement 12.2 or 12.3; empty when it is fine. */
function faviconProblems(svg: string): string[] {
  const lower = svg.toLowerCase();
  const problems = FAVICON_FORBIDDEN.filter((f) => lower.includes(f)).map((f) => `contains ${f}`);
  if (!/@media\s*\(\s*prefers-color-scheme\s*:\s*dark\s*\)/.test(lower)) problems.push("no dark colour scheme");
  for (const [colour] of lower.matchAll(/#[0-9a-f]{3,8}\b/g)) {
    if (!FAVICON_COLOURS.includes(colour)) problems.push(`colour ${colour}`);
  }
  return problems;
}

/** The decompressed table data of a WOFF2 file (W3C WOFF2, sections 4-5; no collection). */
function woff2TableData(file: Uint8Array, decompress: (data: Uint8Array) => Uint8Array): Uint8Array {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const numTables = view.getUint16(12);
  const compressedLength = view.getUint32(20);
  let at = 48;
  const base128 = (): number => {
    let value = 0;
    for (let i = 0; i < 5; i += 1) {
      const byte = file[at] ?? 0;
      at += 1;
      value = value * 128 + (byte & 0x7f);
      if ((byte & 0x80) === 0) return value;
    }
    throw new Error("invalid UIntBase128");
  };
  for (let i = 0; i < numTables; i += 1) {
    const flags = file[at] ?? 0;
    at += 1;
    const tagIndex = flags & 0x3f;
    if (tagIndex === 0x3f) at += 4;
    base128(); // origLength
    const version = (flags >> 6) & 3;
    const glyfOrLoca = tagIndex === 10 || tagIndex === 11;
    if (glyfOrLoca ? version === 0 : version !== 0) base128(); // transformLength
  }
  return decompress(file.subarray(at, at + compressedLength));
}

const latin1 = (bytes: Uint8Array): string => Array.from(bytes, (b) => String.fromCharCode(b)).join("");
const utf16be = (text: string): string => [...text].map((c) => `\u0000${c}`).join("");

describe("public assets", async () => {
  const fs = await nodeModule<Fs>("node:fs", ["readdirSync", "readFileSync"]);
  const zlib = await nodeModule<Zlib>("node:zlib", ["brotliDecompressSync"]);
  const { fileURLToPath } = await nodeModule<NodeUrl>("node:url", ["fileURLToPath"]);
  const inPublic = (name: string): string => fileURLToPath(new URL(`../../public/${name}`, import.meta.url).href);

  const favicon = fs.readFileSync(inPublic("favicon.svg"), "utf8");

  describe("favicon.svg", () => {
    it("draws the Logomark paths on a 32-unit grid", () => {
      expect(favicon).toContain('viewBox="0 0 32 32"');
      expect([...favicon.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)].map((m) => m[1])).toEqual([...LOGOMARK_PATHS]);
    });

    it("switches token colours with prefers-color-scheme and has no effect or external reference", () => {
      expect(faviconProblems(favicon)).toEqual([]);
    });

    it("the favicon checker fires on violations", () => {
      expect(faviconProblems(favicon.replace("</svg>", '<linearGradient id="g"/></svg>'))).toEqual(["contains gradient"]);
      expect(faviconProblems(favicon.replace("</svg>", '<image href="https://x.example/a.png"/></svg>'))).toEqual([
        "contains <image",
        "contains href",
      ]);
      expect(faviconProblems(favicon.replace("#1f4e8c", "#ff0000"))).toEqual(["colour #ff0000"]);
      expect(faviconProblems(favicon.replace("prefers-color-scheme: dark", "prefers-color-scheme: light"))).toEqual([
        "no dark colour scheme",
      ]);
    });
  });

  describe("display font files", () => {
    it("public/fonts holds only the font and its licence", () => {
      expect(fs.readdirSync(inPublic("fonts")).sort()).toEqual(["OFL.txt", FONT_NAME]);
    });

    it("the font is WOFF2, at most 60 kB, and its file name has no reserved word", () => {
      const file = fs.readFileSync(inPublic(`fonts/${FONT_NAME}`));
      expect(latin1(file.subarray(0, 4))).toBe("wOF2");
      expect(file.length).toBeLessThanOrEqual(MAX_FONT_BYTES);
      expect(FONT_NAME).not.toMatch(/source/i);
    });

    it("its tables hold the Estimate Serif name, no Source Serif name, and tnum and lnum", () => {
      const tables = latin1(woff2TableData(fs.readFileSync(inPublic(`fonts/${FONT_NAME}`)), (d) => zlib.brotliDecompressSync(d)));
      expect(tables).toContain(utf16be("Estimate Serif"));
      for (const reserved of ["Source Serif", "SourceSerif"]) {
        expect(tables).not.toContain(utf16be(reserved));
        expect(tables).not.toContain(reserved);
      }
      expect(tables).toContain("tnum");
      expect(tables).toContain("lnum");
    });

    it("OFL.txt holds Adobe's notice with the Reserved Font Name and the OFL 1.1 text", () => {
      const licence = fs.readFileSync(inPublic("fonts/OFL.txt"), "utf8");
      expect(licence).toContain("Adobe");
      expect(licence).toContain("Reserved Font Name");
      expect(licence).toContain("SIL OPEN FONT LICENSE Version 1.1");
    });
  });
});
