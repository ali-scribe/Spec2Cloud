/**
 * Strict parser and layout for `diagram.mermaid` (Requirements 17.1-17.3;
 * design.md "Tier B1"). The grammar is an allowlist of exactly what
 * spec2cloud/mermaid.py's validate_mermaid emits:
 *
 *   graph TD
 *   ID["label"]          one line per node, all nodes first
 *   A --> B              one line per edge, after the nodes
 *   A -->|label| B
 *
 * ids match [A-Za-z][A-Za-z0-9_]{0,29} and are not a reserved word (the
 * list is copied from spec2cloud/mermaid.py _RESERVED_IDS, compared without
 * case); labels use only [A-Za-z0-9 ./&+:,_()-] with single inner spaces
 * (validate_mermaid collapses and trims whitespace), at most 80 characters
 * for a node and 40 for an edge; at least one edge; at most 15 nodes and 30
 * edges. Anything else is rejected with {ok: false}. It never repairs input
 * and never returns a partial graph.
 *
 * One rule is stricter than the core: a label containing a URL scheme such
 * as "javascript:" is rejected (task 13.1), even though its characters are
 * allowed. Such a diagram falls back to Mermaid strict plus the text list.
 */

export interface ParsedNode {
  id: string;
  label: string;
}
export interface ParsedEdge {
  from: string;
  to: string;
  /** "" when the edge has no label. */
  label: string;
}
export interface ParsedDiagram {
  nodes: ParsedNode[];
  edges: ParsedEdge[];
}
export type ParseResult = { ok: true; diagram: ParsedDiagram } | { ok: false; reason: string };

export const MAX_NODES = 15;
export const MAX_EDGES = 30;
export const MAX_NODE_LABEL = 80;
export const MAX_EDGE_LABEL = 40;
/** From spec2cloud/mermaid.py `_RESERVED_IDS` (read-only), compared without case. */
export const RESERVED_IDS: ReadonlySet<string> = new Set([
  "end",
  "graph",
  "subgraph",
  "click",
  "style",
  "class",
  "classdef",
  "linkstyle",
  "default",
]);

/**
 * The core's safe default diagram, copied from the captured fixture
 * deterministic/audit-gemini-invalid-diagram.json (diagram.mermaid).
 * diagramGrammar.test.ts checks it is byte-identical to that capture.
 */
export const FALLBACK_DIAGRAM =
  'graph TD\nA["User browser"]\nB["Web app"]\nC["Backend API"]\nD["Database"]\nE["File storage"]\nA --> B\nB --> C\nC --> D\nC --> E';

const ID = "[A-Za-z][A-Za-z0-9_]{0,29}";
const WORD = "[A-Za-z0-9./&+:,_()-]+";
const LABEL = new RegExp(`^${WORD}(?: ${WORD})*$`);
const NODE_LINE = new RegExp(`^(${ID})\\["([^"]*)"\\]$`);
const EDGE_LINE = new RegExp(`^(${ID}) -->(?:\\|([^|]*)\\|)? (${ID})$`);
const URL_SCHEME = /(?:javascript|vbscript|data)\s*:/i;

function isSafeLabel(label: string, max: number): boolean {
  return label.length <= max && LABEL.test(label) && !URL_SCHEME.test(label);
}

function fail(reason: string): ParseResult {
  return { ok: false, reason };
}

export function parseSafeDiagram(source: string): ParseResult {
  if (typeof source !== "string") return fail("not a string");
  const lines = source.split("\n");
  if (lines[0] !== "graph TD") return fail("missing header");
  const nodes: ParsedNode[] = [];
  const edges: ParsedEdge[] = [];
  const ids = new Set<string>();
  for (const line of lines.slice(1)) {
    const node = NODE_LINE.exec(line);
    if (node) {
      if (edges.length > 0) return fail("node after an edge");
      const [, id = "", label = ""] = node;
      if (RESERVED_IDS.has(id.toLowerCase())) return fail("reserved id");
      if (ids.has(id)) return fail("duplicate id");
      if (!isSafeLabel(label, MAX_NODE_LABEL)) return fail("bad node label");
      ids.add(id);
      nodes.push({ id, label });
      if (nodes.length > MAX_NODES) return fail("too many nodes");
      continue;
    }
    const edge = EDGE_LINE.exec(line);
    if (edge) {
      const [, from = "", label, to = ""] = edge;
      if (!ids.has(from) || !ids.has(to)) return fail("edge to an undeclared node");
      if (label !== undefined && !isSafeLabel(label, MAX_EDGE_LABEL)) return fail("bad edge label");
      edges.push({ from, to, label: label ?? "" });
      if (edges.length > MAX_EDGES) return fail("too many edges");
      continue;
    }
    return fail("line outside the grammar");
  }
  if (nodes.length === 0) return fail("no nodes");
  if (edges.length === 0) return fail("no edges");
  return { ok: true, diagram: { nodes, edges } };
}

/** The exact text validate_mermaid would emit for a parsed diagram (for round-trip tests). */
export function encodeDiagram(diagram: ParsedDiagram): string {
  return [
    "graph TD",
    ...diagram.nodes.map((n) => `${n.id}["${n.label}"]`),
    ...diagram.edges.map((e) => (e.label ? `${e.from} -->|${e.label}| ${e.to}` : `${e.from} --> ${e.to}`)),
  ].join("\n");
}

// ---------------------------------------------------------------- layout ----

export interface LaidOutNode extends ParsedNode {
  layer: number;
  /** Position within the layer, by first appearance. */
  order: number;
  /** Top-left corner in drawing units. */
  x: number;
  y: number;
}
export interface LaidOutDiagram {
  nodes: LaidOutNode[];
  edges: ParsedEdge[];
  width: number;
  height: number;
}

export const NODE_WIDTH = 184;
export const NODE_HEIGHT = 58;
export const GAP_X = 32;
export const GAP_Y = 56;

/**
 * Deterministic layered top-down layout. Back edges are found by a depth-first
 * walk that starts from nodes in first-appearance order and follows edges in
 * their listed order; they are ignored for layering, so a cycle always
 * terminates. Each node's layer is then its longest path from a source on the
 * remaining acyclic graph. Nodes in a layer are ordered by first appearance,
 * and each layer is centred on the widest one.
 */
export function layoutDiagram(diagram: ParsedDiagram): LaidOutDiagram {
  const index = new Map(diagram.nodes.map((n, i) => [n.id, i]));
  const out = new Map<string, string[]>(diagram.nodes.map((n) => [n.id, []]));
  for (const e of diagram.edges) out.get(e.from)?.push(e.to);

  // Iterative DFS: mark back edges (to a node still on the stack).
  const state = new Map<string, "open" | "done">();
  const back = new Set<string>();
  const postorder: string[] = [];
  for (const start of diagram.nodes) {
    if (state.has(start.id)) continue;
    const stack: { id: string; next: number }[] = [{ id: start.id, next: 0 }];
    state.set(start.id, "open");
    while (stack.length > 0) {
      const frame = stack[stack.length - 1] as { id: string; next: number };
      const targets = out.get(frame.id) ?? [];
      if (frame.next < targets.length) {
        const to = targets[frame.next] as string;
        const edgeKey = `${frame.id}->${frame.next}`;
        frame.next += 1;
        const s = state.get(to);
        if (s === "open") back.add(edgeKey);
        else if (s === undefined) {
          state.set(to, "open");
          stack.push({ id: to, next: 0 });
        }
      } else {
        state.set(frame.id, "done");
        postorder.push(frame.id);
        stack.pop();
      }
    }
  }

  // Longest path on the acyclic part, in topological order (reverse postorder).
  const layer = new Map<string, number>(diagram.nodes.map((n) => [n.id, 0]));
  for (const id of [...postorder].reverse()) {
    const targets = out.get(id) ?? [];
    targets.forEach((to, i) => {
      if (back.has(`${id}->${i}`)) return;
      layer.set(to, Math.max(layer.get(to) ?? 0, (layer.get(id) ?? 0) + 1));
    });
  }

  const layers: string[][] = [];
  for (const n of diagram.nodes) {
    const l = layer.get(n.id) ?? 0;
    (layers[l] ??= []).push(n.id);
  }
  for (const ids of layers) ids?.sort((a, b) => (index.get(a) ?? 0) - (index.get(b) ?? 0));
  const widest = Math.max(1, ...layers.map((ids) => ids?.length ?? 0));
  const width = widest * NODE_WIDTH + (widest - 1) * GAP_X;
  const height = layers.length * NODE_HEIGHT + Math.max(0, layers.length - 1) * GAP_Y;

  const position = new Map<string, { layer: number; order: number; x: number; y: number }>();
  layers.forEach((ids, l) => {
    const count = ids?.length ?? 0;
    const offset = ((widest - count) * (NODE_WIDTH + GAP_X)) / 2;
    ids?.forEach((id, order) => {
      position.set(id, { layer: l, order, x: offset + order * (NODE_WIDTH + GAP_X), y: l * (NODE_HEIGHT + GAP_Y) });
    });
  });

  return {
    nodes: diagram.nodes.map((n) => ({ ...n, ...(position.get(n.id) as { layer: number; order: number; x: number; y: number }) })),
    edges: diagram.edges,
    width,
    height,
  };
}

/** Nodes in reading order: by layer, then by order (keyboard navigation). */
export function readingOrder(laidOut: LaidOutDiagram): LaidOutNode[] {
  return [...laidOut.nodes].sort((a, b) => a.layer - b.layer || a.order - b.order);
}
