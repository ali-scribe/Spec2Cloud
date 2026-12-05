import { describe, expect, it } from "vitest";

import type { AuditResponse } from "../api/types";
import { auditFixture } from "../test/fixtures";
import { parseSafeDiagram } from "./diagramGrammar";
import {
  MAX_HASH_LENGTH,
  NODE_NOT_LINKED,
  describeSelection,
  encodeSelectionHash,
  parseSelectionHash,
  resolveSelection,
  selectionLinks,
  type Selection,
  type SelectionContext,
} from "./selection";

const FIXTURES = [
  "audit-preset-campus-carpool-fyp",
  "audit-preset-e-commerce-mvp",
  "audit-preset-lahore-food-rescue",
  "audit-gemini-success",
  "audit-gemini-invalid-diagram",
] as const;

function contextOf(result: AuditResponse): SelectionContext {
  const parsed = parseSafeDiagram(result.diagram.mermaid);
  return {
    lines: result.costs.summary.lines,
    components: result.audit.components,
    nodes: new Map(parsed.ok ? parsed.diagram.nodes.map((n) => [n.id, n.label]) : []),
  };
}

/** Every URL-representable Selection of a result: its lines, components and nodes. */
function urlSelections(context: SelectionContext): Selection[] {
  return [
    ...context.lines.map((l) => ({ kind: "line" as const, key: l.pricing_key })),
    ...context.components.map((_, i) => ({ kind: "component" as const, key: String(i) })),
    ...[...context.nodes.keys()].map((key) => ({ kind: "node" as const, key })),
  ];
}

const CASES = FIXTURES.flatMap((name) => {
  const context = contextOf(auditFixture(name));
  return urlSelections(context).map((s) => [name, s.kind, s.key, context] as const);
});

describe("encode then parse against the same result", () => {
  it("covers at least 100 generated cases", () => {
    expect(CASES.length).toBeGreaterThanOrEqual(100);
  });

  it.each(CASES)("%s %s:%s round-trips", (_name, kind, key, context) => {
    const selection = { kind, key };
    const hash = encodeSelectionHash(selection);
    expect(hash).not.toBeNull();
    expect(hash).toBe(`#select=${kind}:${encodeURIComponent(key)}`);
    expect((hash as string).length).toBeLessThanOrEqual(MAX_HASH_LENGTH);
    expect(resolveSelection(parseSelectionHash(hash as string), context)).toEqual(selection);
  });

  it("percent-encodes keys and decodes them back", () => {
    const selection = { kind: "line" as const, key: "a key/with:odd&chars" };
    const hash = encodeSelectionHash(selection) as string;
    expect(hash).toBe("#select=line:a%20key%2Fwith%3Aodd%26chars");
    expect(parseSelectionHash(hash)).toEqual(selection);
  });
});

describe("services never go in the URL", () => {
  it("a service has no hash", () => {
    expect(encodeSelectionHash({ kind: "service", key: "Cloud Run" })).toBeNull();
    expect(encodeSelectionHash(null)).toBeNull();
  });

  it.each(["#select=service:Cloud%20Run", "#select=service:Firestore", "#select=service:x"])("%s is ignored", (hash) => {
    expect(parseSelectionHash(hash)).toBeNull();
  });
});

describe("malformed, absent and hostile hashes give null and never throw", () => {
  const carpool = contextOf(auditFixture("audit-preset-campus-carpool-fyp"));
  const long = `#select=line:${"a".repeat(MAX_HASH_LENGTH)}`;

  it.each([
    [""],
    ["#"],
    ["#select="],
    ["#select=line"],
    ["#select=line:"],
    ["select=line:firestore.reads"],
    ["#select=LINE:firestore.reads"],
    ["#select=row:firestore.reads"],
    ["#select=line:firestore.reads:extra"],
    ["#select=line:firestore.reads&x=1".replace("&", ":")],
    ["#select=line:<script>"],
    ["#select=line:%3Cscript%3Ealert(1)%3C%2Fscript%3E"],
    ["#select=line:%E0%A4%A"],
    ["#select=line:%"],
    ["#select=line:%00"],
    ["#select=line:a%0Ab"],
    ["#select=line:%22onmouseover%3D"],
    ["#select=line:firestore%2Ereads"],
    ["#select=component:-1"],
    ["#select=component:01"],
    ["#select=component:1.5"],
    ["#select=component:1e2"],
    ["#select=component:9999"],
    ["#select=node:1A"],
    ["#select=node:A-B"],
    ["#select=node:javascript%3Aalert"],
    ["#select=node:" + "A".repeat(31)],
    ["#select= line:firestore.reads"],
    [long],
  ])("%s", (hash) => {
    expect(() => parseSelectionHash(hash)).not.toThrow();
    expect(resolveSelection(parseSelectionHash(hash), carpool)).toBeNull();
  });

  it.each([
    ["#select=line:made_up.key"],
    ["#select=line:Firestore.reads"],
    ["#select=line:%20firestore.reads"],
    ["#select=component:99"],
    ["#select=node:ZZ"],
  ])("%s is well formed but absent, so null", (hash) => {
    expect(parseSelectionHash(hash)).not.toBeNull();
    expect(resolveSelection(parseSelectionHash(hash), carpool)).toBeNull();
  });

  it("a hash over 100 characters is neither written nor read", () => {
    const key = "k".repeat(MAX_HASH_LENGTH);
    expect(encodeSelectionHash({ kind: "line", key })).toBeNull();
    expect(parseSelectionHash(`#select=line:${key}`)).toBeNull();
  });

  it("non-string input gives null", () => {
    expect(parseSelectionHash(undefined as unknown as string)).toBeNull();
  });
});

describe("exact associations only", () => {
  const result = auditFixture("audit-preset-campus-carpool-fyp");
  const context = contextOf(result);
  const run = result.costs.summary.lines.filter((l) => l.service_name === "Cloud Run");
  const runIndex = result.audit.components.findIndex((c) => c.cloud_service === "Cloud Run");
  const hostingIndex = result.audit.components.findIndex((c) => c.cloud_service.startsWith("Firebase Hosting"));

  it("a line highlights its own row and the component with the same cloud_service", () => {
    const line = run[0];
    if (!line) throw new Error("fixture has no Cloud Run line");
    const links = selectionLinks({ kind: "line", key: line.pricing_key }, context);
    expect([...links.lineKeys]).toEqual([line.pricing_key]);
    expect([...links.components]).toEqual([runIndex]);
    expect(links.openComponent).toBeNull();
    expect(links.node).toBeNull();
  });

  it("a service highlights its rows and opens its only matching component", () => {
    const links = selectionLinks({ kind: "service", key: "Cloud Run" }, context);
    expect([...links.lineKeys]).toEqual(run.map((l) => l.pricing_key));
    expect(links.openComponent).toBe(runIndex);
  });

  it("a service matching two components opens neither", () => {
    const runComponent = context.components[runIndex];
    if (!runComponent) throw new Error("fixture has no Cloud Run component");
    const twice = { ...context, components: [...context.components, { ...runComponent, name: "Second" }] };
    const links = selectionLinks({ kind: "service", key: "Cloud Run" }, twice);
    expect(links.components.size).toBe(2);
    expect(links.openComponent).toBeNull();
  });

  it.each(["cloud run", "Cloud Run ", " Cloud Run", "Cloud", "Cloud Run (managed)"])("service %j matches nothing", (key) => {
    expect(resolveSelection({ kind: "service", key }, context)).toBeNull();
  });

  it("a component with no priced lines stays unassociated", () => {
    const links = selectionLinks({ kind: "component", key: String(hostingIndex) }, context);
    expect(links.lineKeys.size).toBe(0);
    expect(links.openComponent).toBe(hostingIndex);
  });

  it("a node links to nothing in the cost views", () => {
    const node = [...context.nodes.keys()][0] as string;
    const links = selectionLinks({ kind: "node", key: node }, context);
    expect(links.lineKeys.size).toBe(0);
    expect(links.components.size).toBe(0);
    expect(links.openComponent).toBeNull();
    expect(links.node).toBe(node);
  });

  it("a Mermaid-only diagram (grammar rejected) has no selectable nodes", () => {
    const rejected = { ...context, nodes: new Map<string, string>() };
    expect(resolveSelection({ kind: "node", key: [...context.nodes.keys()][0] as string }, rejected)).toBeNull();
  });
});

describe("announcements", () => {
  const result = auditFixture("audit-preset-campus-carpool-fyp");
  const context = contextOf(result);
  const runLines = result.costs.summary.lines.filter((l) => l.service_name === "Cloud Run").length;

  it("names the item and its number of cost lines", () => {
    expect(describeSelection({ kind: "service", key: "Cloud Run" }, context)).toBe(`Selected Cloud Run, ${runLines} lines`);
    const line = result.costs.summary.lines[0];
    expect(describeSelection({ kind: "line", key: line?.pricing_key ?? "" }, context)).toBe(`Selected ${line?.service_name}, 1 line`);
    const hosting = result.audit.components.findIndex((c) => c.cloud_service.startsWith("Firebase Hosting"));
    expect(describeSelection({ kind: "component", key: String(hosting) }, context)).toBe(
      `Selected ${result.audit.components[hosting]?.name}, no cost lines`,
    );
  });

  it("a node says it is not linked to costs", () => {
    const [id, label] = [...context.nodes.entries()][0] as [string, string];
    expect(describeSelection({ kind: "node", key: id }, context)).toBe(`Selected ${label}. ${NODE_NOT_LINKED}`);
  });

  it("an absent item says nothing", () => {
    expect(describeSelection({ kind: "line", key: "made_up.key" }, context)).toBeNull();
  });
});
