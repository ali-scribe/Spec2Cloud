import { describe, expect, it } from "vitest";

import type { AuditResponse } from "../api/types";
import {
  FALLBACK_DIAGRAM,
  MAX_EDGES,
  MAX_NODES,
  RESERVED_IDS,
  encodeDiagram,
  layoutDiagram,
  parseSafeDiagram,
  readingOrder,
  type ParsedDiagram,
} from "./diagramGrammar";

interface Fixture {
  response: { body: unknown };
}
const fixtures = import.meta.glob<Fixture>("../../tests/e2e/fixtures/*/*.json", { eager: true, import: "default" });
const DIAGRAMS = Object.entries(fixtures)
  .map(([path, f]) => [path, (f.response.body as Partial<AuditResponse>)?.diagram] as const)
  .filter((entry): entry is readonly [string, NonNullable<AuditResponse["diagram"]>] => Boolean(entry[1]));

const mermaidSource = import.meta.glob<string>("../../../spec2cloud/mermaid.py", { eager: true, query: "?raw", import: "default" });

/** Deterministic generator (no library). */
function rng(seed: number) {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}
const WORDS = ["Web", "app", "API", "Cloud", "Run", "Firestore", "users/trips", "A&B", "v1.2", "(cache)", "a+b", "x:y", "Q,R", "_tmp", "-"];

function generated(seed: number): ParsedDiagram {
  const r = rng(seed);
  const n = 1 + Math.floor(r() * MAX_NODES);
  const nodes = Array.from({ length: n }, (_, i) => ({
    id: i % 3 === 0 ? `N${i}` : `node_${i}`,
    label: Array.from({ length: 1 + Math.floor(r() * 4) }, () => WORDS[Math.floor(r() * WORDS.length)]).join(" "),
  }));
  const m = 1 + Math.floor(r() * MAX_EDGES);
  const edges = Array.from({ length: m }, () => ({
    from: nodes[Math.floor(r() * n)]?.id ?? "N0",
    to: nodes[Math.floor(r() * n)]?.id ?? "N0",
    label: r() < 0.4 ? (WORDS[Math.floor(r() * WORDS.length)] ?? "") : "",
  }));
  return { nodes, edges };
}
const SEEDS = Array.from({ length: 120 }, (_, i) => i + 1);

describe("parseSafeDiagram accepts the core's grammar", () => {
  it("has the captured fixtures to check against", () => {
    expect(DIAGRAMS.length).toBeGreaterThanOrEqual(8);
  });

  it.each(DIAGRAMS.map(([path, d]) => [path.replace(/^.*fixtures\//, ""), d.mermaid] as const))("%s parses and round-trips", (_name, mermaid) => {
    const result = parseSafeDiagram(mermaid);
    expect(result.ok).toBe(true);
    if (result.ok) expect(encodeDiagram(result.diagram)).toBe(mermaid);
  });

  it("FALLBACK_DIAGRAM is byte-identical to the captured fallback and parses", () => {
    const captured = DIAGRAMS.find(([path]) => path.endsWith("deterministic/audit-gemini-invalid-diagram.json"))?.[1];
    expect(captured?.mermaid).toBe(FALLBACK_DIAGRAM);
    const result = parseSafeDiagram(FALLBACK_DIAGRAM);
    expect(result.ok && result.diagram.nodes.map((n) => n.label)).toEqual(["User browser", "Web app", "Backend API", "Database", "File storage"]);
    expect(result.ok && result.diagram.edges).toHaveLength(4);
  });

  it("uses the reserved ids of spec2cloud/mermaid.py", () => {
    const source = Object.values(mermaidSource)[0] ?? "";
    const block = /_RESERVED_IDS = \{([\s\S]*?)\}/.exec(source)?.[1] ?? "";
    const python = [...block.matchAll(/"([a-z]+)"/g)].map((m) => m[1]);
    expect(python.length).toBeGreaterThan(5);
    expect(new Set(python)).toEqual(new Set(RESERVED_IDS));
  });

  it.each(SEEDS)("generated diagram %i round-trips (node and edge sets equal)", (seed) => {
    const diagram = generated(seed);
    const result = parseSafeDiagram(encodeDiagram(diagram));
    expect(result).toEqual({ ok: true, diagram });
  });

  it("accepts the limits exactly: 15 nodes and 30 edges", () => {
    const nodes = Array.from({ length: MAX_NODES }, (_, i) => ({ id: `N${i}`, label: `Node ${i}` }));
    const edges = Array.from({ length: MAX_EDGES }, (_, i) => ({ from: `N${i % 15}`, to: `N${(i + 1) % 15}`, label: "" }));
    expect(parseSafeDiagram(encodeDiagram({ nodes, edges })).ok).toBe(true);
  });
});

describe("parseSafeDiagram fails closed", () => {
  const base = 'graph TD\nA["Web app"]\nB["API"]\nA --> B';
  const sixteen = ["graph TD", ...Array.from({ length: 16 }, (_, i) => `N${i}["n"]`), "N0 --> N1"].join("\n");
  const thirtyOne = ["graph TD", 'A["a"]', 'B["b"]', ...Array.from({ length: 31 }, () => "A --> B")].join("\n");
  const CASES: [string, string][] = [
    ["empty", ""],
    ["missing header", 'A["Web app"]\nB["API"]\nA --> B'],
    ["other direction", base.replace("graph TD", "graph LR")],
    ["flowchart header", base.replace("graph TD", "flowchart TD")],
    ["header with trailing space", base.replace("graph TD", "graph TD ")],
    ["fenced", "```mermaid\n" + base + "\n```"],
    ["extra statement", base + "\nstyle A fill:#f00"],
    ["blank line", base + "\n"],
    ["CRLF", base.replaceAll("\n", "\r\n")],
    ["label with quote", 'graph TD\nA["Web "app"]\nB["API"]\nA --> B'],
    ["label with angle brackets", 'graph TD\nA["<b>x</b>"]\nB["API"]\nA --> B'],
    ["label with semicolon", 'graph TD\nA["a;b"]\nB["API"]\nA --> B'],
    ["label with hash", 'graph TD\nA["#1"]\nB["API"]\nA --> B'],
    ["label with double space", 'graph TD\nA["Web  app"]\nB["API"]\nA --> B'],
    ["label with leading space", 'graph TD\nA[" Web"]\nB["API"]\nA --> B'],
    ["empty label", 'graph TD\nA[""]\nB["API"]\nA --> B'],
    ["label too long", `graph TD\nA["${"x".repeat(81)}"]\nB["API"]\nA --> B`],
    ["edge label with bad character", 'graph TD\nA["a"]\nB["b"]\nA -->|<x>| B'],
    ["edge label too long", `graph TD\nA["a"]\nB["b"]\nA -->|${"x".repeat(41)}| B`],
    ["16 nodes", sixteen],
    ["31 edges", thirtyOne],
    ["no edges", 'graph TD\nA["a"]'],
    ["no nodes", "graph TD\nA --> B"],
    ["dotted arrow", 'graph TD\nA["a"]\nB["b"]\nA -.-> B'],
    ["thick arrow", 'graph TD\nA["a"]\nB["b"]\nA ==> B'],
    ["arrow without spaces", 'graph TD\nA["a"]\nB["b"]\nA-->B'],
    ["chained edges", 'graph TD\nA["a"]\nB["b"]\nC["c"]\nA --> B --> C'],
    ["edge to undeclared node", 'graph TD\nA["a"]\nA --> Z'],
    ["node after edge", 'graph TD\nA["a"]\nB["b"]\nA --> B\nC["c"]'],
    ["duplicate id", 'graph TD\nA["a"]\nA["again"]\nB["b"]\nA --> B'],
    ["round node shape", 'graph TD\nA("a")\nB["b"]\nA --> B'],
    ["bare node line", 'graph TD\nA\nB["b"]\nA --> B'],
    ["id starting with a digit", 'graph TD\n1A["a"]\nB["b"]\n1A --> B'],
    ["id too long", `graph TD\n${"A".repeat(31)}["a"]\nB["b"]\n${"A".repeat(31)} --> B`],
    ["script tag", 'graph TD\nA["a"]\nB["b"]\nA --> B\n<script>alert(1)</script>'],
    ["javascript: in a node label", 'graph TD\nA["javascript:alert(1)"]\nB["b"]\nA --> B'],
    ["JavaScript : in an edge label", 'graph TD\nA["a"]\nB["b"]\nA -->|JavaScript :x| B'],
    ["data: in a label", 'graph TD\nA["data:text/html,x"]\nB["b"]\nA --> B'],
    ["click callback", 'graph TD\nA["a"]\nB["b"]\nA --> B\nclick A callback'],
    ["init directive", '%%{init: {"securityLevel": "loose"}}%%\ngraph TD\nA["a"]\nB["b"]\nA --> B'],
    ["comment line", 'graph TD\n%% note\nA["a"]\nB["b"]\nA --> B'],
    ["class suffix", 'graph TD\nA["x"]:::cls\nB["b"]\nA --> B'],
    ["node and edge on one line", 'graph TD\nA["x"]-->B["y"]'],
    ["subgraph", 'graph TD\nsubgraph S\nA["a"]\nend\nB["b"]\nA --> B'],
  ];
  for (const word of RESERVED_IDS) {
    CASES.push([`reserved id ${word}`, `graph TD\n${word}["a"]\nB["b"]\n${word} --> B`]);
    CASES.push([`reserved id ${word.toUpperCase()}`, `graph TD\n${word.toUpperCase()}["a"]\nB["b"]\n${word.toUpperCase()} --> B`]);
  }

  it.each(CASES)("%s", (_name, source) => {
    const result = parseSafeDiagram(source);
    expect(result.ok).toBe(false);
    expect(result).not.toHaveProperty("diagram");
  });

  it("still accepts ordinary colons in labels", () => {
    const result = parseSafeDiagram('graph TD\nA["Cloud Run: API"]\nB["b"]\nA -->|step: 1| B');
    expect(result.ok && result.diagram.nodes[0]?.label).toBe("Cloud Run: API");
  });

  it("a non-string input fails closed", () => {
    expect(parseSafeDiagram(undefined as unknown as string).ok).toBe(false);
  });
});

describe("layoutDiagram", () => {
  const CYCLES: ParsedDiagram[] = [
    { nodes: [{ id: "A", label: "a" }, { id: "B", label: "b" }], edges: [{ from: "A", to: "B", label: "" }, { from: "B", to: "A", label: "" }] },
    { nodes: [{ id: "A", label: "a" }], edges: [{ from: "A", to: "A", label: "" }] },
    {
      nodes: ["A", "B", "C", "D"].map((id) => ({ id, label: id })),
      edges: [
        { from: "A", to: "B", label: "" },
        { from: "B", to: "C", label: "" },
        { from: "C", to: "A", label: "" },
        { from: "C", to: "D", label: "" },
      ],
    },
  ];
  const ISOLATED: ParsedDiagram = {
    nodes: ["A", "B", "Lonely"].map((id) => ({ id, label: id })),
    edges: [{ from: "A", to: "B", label: "" }],
  };
  const ALL = [...SEEDS.map(generated), ...CYCLES, ISOLATED];

  it.each(ALL.map((d, i) => [i, d] as const))("case %i: deterministic, total and layered", (_i, diagram) => {
    const a = layoutDiagram(diagram);
    const b = layoutDiagram(structuredClone(diagram));
    expect(a).toEqual(b);
    expect(a.nodes.map((n) => n.id)).toEqual(diagram.nodes.map((n) => n.id));
    expect(new Set(a.nodes.map((n) => `${n.layer}:${n.order}`)).size).toBe(diagram.nodes.length);
    for (const n of a.nodes) {
      expect(Number.isFinite(n.x) && Number.isFinite(n.y)).toBe(true);
      expect(n.x).toBeGreaterThanOrEqual(0);
      expect(n.x).toBeLessThanOrEqual(a.width);
    }
    // Within a layer, order follows first appearance.
    const appearance = new Map(diagram.nodes.map((n, i) => [n.id, i]));
    const byLayer = new Map<number, typeof a.nodes>();
    for (const n of a.nodes) byLayer.set(n.layer, [...(byLayer.get(n.layer) ?? []), n]);
    for (const nodes of byLayer.values()) {
      const sorted = [...nodes].sort((x, y) => x.order - y.order);
      const firstSeen = sorted.map((n) => appearance.get(n.id) ?? 0);
      expect(firstSeen).toEqual([...firstSeen].sort((x, y) => x - y));
    }
    expect(readingOrder(a)).toHaveLength(diagram.nodes.length);
  });

  it("on an acyclic graph, layers are the longest path from a source", () => {
    const diagram: ParsedDiagram = {
      nodes: ["A", "B", "C", "D"].map((id) => ({ id, label: id })),
      edges: [
        { from: "A", to: "B", label: "" },
        { from: "B", to: "C", label: "" },
        { from: "A", to: "C", label: "" },
        { from: "C", to: "D", label: "" },
      ],
    };
    const layers = Object.fromEntries(layoutDiagram(diagram).nodes.map((n) => [n.id, n.layer]));
    expect(layers).toEqual({ A: 0, B: 1, C: 2, D: 3 });
  });

  it.each(SEEDS.slice(0, 40))("generated acyclic case %i: every forward edge goes down a layer", (seed) => {
    const diagram = generated(seed);
    const order = new Map(diagram.nodes.map((n, i) => [n.id, i]));
    const acyclic = { ...diagram, edges: diagram.edges.filter((e) => (order.get(e.from) ?? 0) < (order.get(e.to) ?? 0)) };
    if (acyclic.edges.length === 0) return;
    const layer = new Map(layoutDiagram(acyclic).nodes.map((n) => [n.id, n.layer]));
    for (const e of acyclic.edges) expect(layer.get(e.to) ?? 0).toBeGreaterThan(layer.get(e.from) ?? 0);
  });

  it("the fallback diagram lays out in four layers", () => {
    const parsed = parseSafeDiagram(FALLBACK_DIAGRAM);
    if (!parsed.ok) throw new Error("fallback must parse");
    expect(layoutDiagram(parsed.diagram).nodes.map((n) => n.layer)).toEqual([0, 1, 2, 3, 3]);
  });
});
