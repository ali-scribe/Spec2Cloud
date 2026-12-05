/**
 * The shared Selection (Requirement 18; design.md "Shared selection").
 *
 * One value per shown result, or null:
 * - `line`: a `pricing_key` of a shown cost line;
 * - `service`: a `service_name` (interface only, never written to the URL,
 *   because it is free text from the proposal);
 * - `component`: the index of an `audit.components` item;
 * - `node`: a node id accepted by the strict diagram grammar.
 *
 * The URL hash is `#select=<kind>:<key>` with the key percent-encoded and the
 * whole hash at most 100 characters. Only line, component and node are ever
 * written or read. Every association is an exact `===` match; a missing one
 * stays unassociated. Nothing here computes money.
 */
import type { Component, LineCost } from "../api";
import { linesForComponent } from "./componentCosts";

export type SelectionKind = "line" | "service" | "component" | "node";

export interface Selection {
  kind: SelectionKind;
  key: string;
}

/** What a Selection is checked against: the shown lines, the audit's components, the explorer's nodes. */
export interface SelectionContext {
  lines: readonly LineCost[];
  components: readonly Component[];
  /** Node id to label, only for a diagram the strict grammar accepted; empty otherwise. */
  nodes: ReadonlyMap<string, string>;
}

export const HASH_PREFIX = "#select=";
export const MAX_HASH_LENGTH = 100;
export const NODE_NOT_LINKED = "Diagram nodes are not linked to costs.";

const URL_KINDS: ReadonlySet<SelectionKind> = new Set(["line", "component", "node"]);
const HASH_FORM = /^#select=(line|component|node):([^:]+)$/;
const INDEX_FORM = /^(?:0|[1-9][0-9]{0,2})$/;
const NODE_FORM = /^[A-Za-z][A-Za-z0-9_]{0,29}$/;
// No control characters, angle brackets or quotes survive in a key.
function unsafeKey(key: string): boolean {
  for (const ch of key) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f || `<>"'\``.includes(ch)) return true;
  }
  return false;
}

export function sameSelection(a: Selection | null, b: Selection | null): boolean {
  return a === b || (a !== null && b !== null && a.kind === b.kind && a.key === b.key);
}

/** The hash for a Selection, or null when it must not be in the URL (none, a service, or too long). */
export function encodeSelectionHash(selection: Selection | null): string | null {
  if (!selection || !URL_KINDS.has(selection.kind) || selection.key === "") return null;
  const hash = `${HASH_PREFIX}${selection.kind}:${encodeURIComponent(selection.key)}`;
  return hash.length <= MAX_HASH_LENGTH ? hash : null;
}

/** The Selection a hash names by form only (not yet checked against a result). Never throws. */
export function parseSelectionHash(hash: string): Selection | null {
  if (typeof hash !== "string" || hash.length > MAX_HASH_LENGTH) return null;
  const match = HASH_FORM.exec(hash);
  if (!match) return null;
  const kind = match[1] as SelectionKind;
  let key: string;
  try {
    key = decodeURIComponent(match[2] as string);
  } catch {
    return null;
  }
  if (key === "" || unsafeKey(key)) return null;
  if (kind === "component" && !INDEX_FORM.test(key)) return null;
  if (kind === "node" && !NODE_FORM.test(key)) return null;
  // Only the canonical encoding is accepted, so one Selection has one hash.
  if (encodeSelectionHash({ kind, key }) !== hash) return null;
  return { kind, key };
}

/** The Selection if its item exists in the shown result, else null. */
export function resolveSelection(selection: Selection | null, context: SelectionContext): Selection | null {
  if (!selection) return null;
  const { kind, key } = selection;
  switch (kind) {
    case "line":
      return context.lines.some((l) => l.pricing_key === key) ? selection : null;
    case "service":
      return context.lines.some((l) => l.service_name === key) ? selection : null;
    case "component":
      return INDEX_FORM.test(key) && Number(key) < context.components.length ? selection : null;
    case "node":
      return context.nodes.has(key) ? selection : null;
    default:
      return null;
  }
}

/** What each view highlights for a Selection. Empty for a node: nodes are not linked to costs. */
export interface SelectionLinks {
  /** pricing_keys whose segment is outlined and row highlighted. */
  lineKeys: ReadonlySet<string>;
  /** Component indexes whose `cloud_service` equals the selected service exactly. */
  components: ReadonlySet<number>;
  /** The component whose detail is open, or null. */
  openComponent: number | null;
  /** The explorer node, or null. */
  node: string | null;
}

const NO_LINKS: SelectionLinks = { lineKeys: new Set(), components: new Set(), openComponent: null, node: null };

function componentsFor(service: string, components: readonly Component[]): number[] {
  const out: number[] = [];
  components.forEach((c, i) => {
    if (c.cloud_service === service) out.push(i);
  });
  return out;
}

export function selectionLinks(selection: Selection | null, context: SelectionContext): SelectionLinks {
  const resolved = resolveSelection(selection, context);
  if (!resolved) return NO_LINKS;
  const { kind, key } = resolved;
  if (kind === "node") return { ...NO_LINKS, node: key };
  if (kind === "line") {
    const line = context.lines.find((l) => l.pricing_key === key) as LineCost;
    return {
      lineKeys: new Set([key]),
      components: new Set(componentsFor(line.service_name, context.components)),
      openComponent: null,
      node: null,
    };
  }
  if (kind === "service") {
    const matches = componentsFor(key, context.components);
    return {
      lineKeys: new Set(context.lines.filter((l) => l.service_name === key).map((l) => l.pricing_key)),
      components: new Set(matches),
      openComponent: matches.length === 1 ? (matches[0] as number) : null,
      node: null,
    };
  }
  const index = Number(key);
  const component = context.components[index] as Component;
  return {
    lineKeys: new Set(linesForComponent(component, context.lines).map((l) => l.pricing_key)),
    components: new Set([index]),
    openComponent: index,
    node: null,
  };
}

function lineCount(n: number): string {
  if (n === 0) return "no cost lines";
  return n === 1 ? "1 line" : `${n} lines`;
}

/** The one announcement for a Selection, e.g. "Selected Cloud Run, 3 lines". */
export function describeSelection(selection: Selection | null, context: SelectionContext): string | null {
  const resolved = resolveSelection(selection, context);
  if (!resolved) return null;
  const { kind, key } = resolved;
  if (kind === "node") return `Selected ${context.nodes.get(key) ?? key}. ${NODE_NOT_LINKED}`;
  const count = selectionLinks(resolved, context).lineKeys.size;
  if (kind === "line") {
    const line = context.lines.find((l) => l.pricing_key === key) as LineCost;
    return `Selected ${line.service_name}, ${lineCount(count)}`;
  }
  if (kind === "service") return `Selected ${key}, ${lineCount(count)}`;
  return `Selected ${(context.components[Number(key)] as Component).name}, ${lineCount(count)}`;
}
