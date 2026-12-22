import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { FALLBACK_DIAGRAM, parseSafeDiagram, type ParsedDiagram } from "../../lib/diagramGrammar";
import { auditFixture } from "../../test/fixtures";
import { DiagramExplorer, NODE_DETAIL_NOTE, nodeName, wrapLabel } from "./DiagramExplorer";

function parsed(source: string): ParsedDiagram {
  const result = parseSafeDiagram(source);
  if (!result.ok) throw new Error(`fixture diagram must parse: ${result.reason}`);
  return result.diagram;
}

const CARPOOL = () => auditFixture("audit-preset-campus-carpool-fyp");
const nodes = () => [...document.querySelectorAll<SVGGElement>('[role="button"][data-node]')];

function renderExplorer(diagram = parsed(CARPOOL().diagram.mermaid)) {
  render(
    <>
      <DiagramExplorer diagram={diagram} label="Architecture diagram" describedBy="connections" />
      <ol id="connections" />
    </>,
  );
  return diagram;
}

describe("DiagramExplorer structure", () => {
  it("draws every node as a focusable role=button group with label and counts, and every edge as a path", () => {
    const diagram = renderExplorer();
    expect(nodes()).toHaveLength(diagram.nodes.length);
    for (const node of diagram.nodes) {
      const incoming = diagram.edges.filter((e) => e.to === node.id).length;
      const outgoing = diagram.edges.filter((e) => e.from === node.id).length;
      const g = screen.getByRole("button", { name: nodeName(node.label, incoming, outgoing) });
      expect(g.tagName.toLowerCase()).toBe("g");
      expect(g).toHaveAttribute("tabindex");
    }
    expect(document.querySelectorAll("[data-edge] path")).toHaveLength(diagram.edges.length);
    const svg = screen.getByRole("group", { name: "Architecture diagram" });
    expect(svg).toHaveAttribute("aria-describedby", "connections");
  });

  it("renders labels as escaped text, never as markup", () => {
    const diagram: ParsedDiagram = {
      nodes: [
        { id: "A", label: "A&B (cache) a+b" },
        { id: "B", label: "x:y Q,R" },
      ],
      edges: [{ from: "A", to: "B", label: "users/trips" }],
    };
    renderExplorer(diagram);
    const svg = screen.getByRole("group", { name: "Architecture diagram" });
    expect(svg.textContent).toContain("A&B (cache) a+b");
    expect(svg.textContent).toContain("users/trips");
    expect(svg.querySelector("foreignObject, a, script, img")).toBeNull();
  });

  it("only one node is in the tab order (roving)", () => {
    renderExplorer();
    expect(nodes().filter((n) => n.getAttribute("tabindex") === "0")).toHaveLength(1);
  });

  it("wraps labels to at most three lines; every captured label fits untruncated", () => {
    expect(wrapLabel("Firestore trips and users")).toEqual({ lines: ["Firestore trips and users"], truncated: false });
    const labels = ["audit-preset-campus-carpool-fyp", "audit-preset-lahore-food-rescue", "audit-preset-e-commerce-mvp", "audit-gemini-success"]
      .flatMap((name) => parsed(auditFixture(name).diagram.mermaid).nodes.map((n) => n.label));
    for (const label of labels) {
      const wrapped = wrapLabel(label);
      expect(wrapped.truncated).toBe(false);
      expect(wrapped.lines.join(" ")).toBe(label);
    }
    const sixty = "Cloud Run service for the student carpool API and trips";
    expect(wrapLabel(sixty)).toEqual({ lines: wrapLabel(sixty).lines, truncated: false });
    expect(wrapLabel("x".repeat(78)).lines.join("")).toBe("x".repeat(78));
    expect(wrapLabel(Array.from({ length: 40 }, () => "ab").join(" ")).truncated).toBe(true);
  });

  it("visible node text is the start of its accessible name (label in name)", () => {
    renderExplorer();
    for (const node of nodes()) {
      const visible = [...node.querySelectorAll("text tspan:not([aria-hidden])")].map((t) => t.textContent).join("");
      expect(node.getAttribute("aria-label")?.startsWith(visible)).toBe(true);
    }
  });
});

describe("DiagramExplorer keyboard and selection", () => {
  it("arrow keys move focus in layout order; Enter selects and highlights neighbours; Esc clears", async () => {
    const user = userEvent.setup();
    const diagram = renderExplorer(parsed(FALLBACK_DIAGRAM));
    const first = nodes().find((n) => n.getAttribute("tabindex") === "0") as SVGGElement;
    act(() => first.focus());
    expect(first).toHaveAttribute("data-node", "A");
    await user.keyboard("{ArrowRight}");
    expect(document.activeElement).toHaveAttribute("data-node", "B");
    await user.keyboard("{ArrowRight}");
    expect(document.activeElement).toHaveAttribute("data-node", "C");
    await user.keyboard("{Enter}");
    const c = document.querySelector('[data-node="C"]') as Element;
    expect(c).toHaveAttribute("aria-pressed", "true");
    // C's neighbours (B, D, E) stay; A is dimmed to 40%.
    expect(document.querySelector('[data-node="A"]')).toHaveClass("opacity-40");
    for (const id of ["B", "C", "D", "E"]) expect(document.querySelector(`[data-node="${id}"]`)).not.toHaveClass("opacity-40");
    expect(document.querySelector('[data-edge="A->B"]')).toHaveClass("opacity-40");
    expect(document.querySelector('[data-edge="C->D"]')).not.toHaveClass("opacity-40");

    const detail = document.querySelector("[data-node-detail]") as HTMLElement;
    expect(within(detail).getByRole("heading", { name: "Backend API", level: 4 })).toBeInTheDocument();
    const inner = within(detail).getAllByRole("heading", { level: 5 }).map((h) => h.textContent);
    expect(inner).toEqual(["Receives from", "Sends to"]);
    expect(detail).toHaveTextContent("Receives fromWeb app");
    expect(detail).toHaveTextContent("Sends toDatabaseFile storage");
    expect(detail).toHaveTextContent(NODE_DETAIL_NOTE);

    await user.keyboard("{Escape}");
    expect(document.querySelector("[data-node-detail]")).toBeNull();
    expect(nodes().every((n) => !n.classList.contains("opacity-40"))).toBe(true);
    expect(diagram.nodes).toHaveLength(5);
  });

  it("Space selects, End and Home jump, and a click on empty canvas clears", async () => {
    const user = userEvent.setup();
    renderExplorer(parsed(FALLBACK_DIAGRAM));
    act(() => (nodes()[0] as SVGGElement).focus());
    await user.keyboard("{End}");
    expect(document.activeElement).toHaveAttribute("data-node", "E");
    await user.keyboard(" ");
    expect(document.querySelector('[data-node="E"]')).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{Home}");
    expect(document.activeElement).toHaveAttribute("data-node", "A");
    await user.click(document.querySelector("[data-canvas]") as Element);
    expect(document.querySelector("[data-node-detail]")).toBeNull();
  });

  it("the node detail never shows a service, category or cost", async () => {
    const user = userEvent.setup();
    const audit = CARPOOL();
    renderExplorer(parsed(audit.diagram.mermaid));
    for (const node of nodes()) {
      await user.click(node);
      const detail = document.querySelector("[data-node-detail]") as HTMLElement;
      expect(detail.textContent).not.toMatch(/\$|Rs\.|unknown \(|Compute|Database|Storage|Networking|Security|Cloud service|Category/);
      for (const c of audit.audit.components) {
        if (!node.getAttribute("aria-label")?.includes(c.cloud_service)) expect(detail.textContent).not.toContain(c.purpose);
      }
    }
  });
});

describe("DiagramExplorer tooltip and zoom", () => {
  it("focus and hover show a tooltip with the label and connection count", async () => {
    const user = userEvent.setup();
    renderExplorer(parsed(FALLBACK_DIAGRAM));
    act(() => (document.querySelector('[data-node="C"]') as SVGGElement).focus());
    expect(screen.getByRole("tooltip")).toHaveTextContent("Backend API \u00b7 3 connections");
    expect(document.querySelector('[data-node="C"]')).toHaveAttribute("aria-describedby", screen.getByRole("tooltip").id);
    await user.hover(document.querySelector('[data-node="A"]') as Element);
    expect(screen.getByRole("tooltip")).toHaveTextContent("User browser \u00b7 1 connection");
  });

  it("+, -, 0 keys and the buttons zoom without drag or pinch", async () => {
    const user = userEvent.setup();
    renderExplorer(parsed(FALLBACK_DIAGRAM));
    const svg = () => screen.getByRole("group", { name: "Architecture diagram" });
    expect(svg()).toHaveAttribute("data-zoom", "1");
    act(() => (nodes()[0] as SVGGElement).focus());
    await user.keyboard("+");
    expect(svg()).toHaveAttribute("data-zoom", "1.25");
    await user.keyboard("-");
    await user.keyboard("-");
    expect(svg()).toHaveAttribute("data-zoom", "0.75");
    await user.keyboard("0");
    expect(svg()).toHaveAttribute("data-zoom", "1");
    await user.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(svg()).toHaveAttribute("data-zoom", "1.25");
    await user.click(screen.getByRole("button", { name: "Zoom out" }));
    expect(svg()).toHaveAttribute("data-zoom", "1");
    await user.click(screen.getByRole("button", { name: "Fit" }));
    expect(svg()).toHaveAttribute("data-zoom", "1");
    for (const b of within(screen.getByRole("group", { name: "Zoom" })).getAllByRole("button")) {
      expect(b).toHaveClass("min-h-6", "focus-visible:outline-focus");
    }
  });
});
