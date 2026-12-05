import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mermaid = vi.hoisted(() => ({
  imported: 0,
  initialize: vi.fn(),
  render: vi.fn(async (...args: [string, string]) => ({ svg: `<svg data-mermaid-svg="1" data-id="${args[0]}"><text>ok</text></svg>` })),
}));

vi.mock("mermaid", () => {
  mermaid.imported += 1;
  return { default: { initialize: mermaid.initialize, render: mermaid.render } };
});

import { auditFixture } from "../../test/fixtures";
import { DiagramView, MERMAID_SECURITY, RENDER_FAILED_TEXT } from "./DiagramView";
import { DIAGRAM_SIMPLIFIED, SheetArchitecture } from "./SheetArchitecture";

/** A diagram the core would emit but the explorer rejects (16 nodes), so tier A is used. */
const SIXTEEN = ["graph TD", ...Array.from({ length: 16 }, (_, i) => `N${i}["Node ${i}"]`), "N0 --> N1"].join("\n");

beforeEach(() => {
  mermaid.initialize.mockClear();
  mermaid.render.mockClear();
});

function renderSheet(
  overrides: { fixture?: string; mermaid?: string; valid?: boolean; auditMermaid?: string; notices?: string[] } = {},
) {
  const result = auditFixture(overrides.fixture ?? "audit-preset-campus-carpool-fyp");
  if (overrides.auditMermaid !== undefined) result.audit.mermaid_diagram = overrides.auditMermaid;
  const diagram = { ...result.diagram, mermaid: overrides.mermaid ?? result.diagram.mermaid, valid: overrides.valid ?? result.diagram.valid };
  return render(
    <SheetArchitecture
      summary={result.audit.project_summary}
      components={result.audit.components}
      diagram={diagram}
      notices={overrides.notices ?? result.notices}
      lines={result.costs.summary.lines}
      steps={result.audit.free_tier_path}
    />,
  );
}

describe("DiagramView (tier A, Mermaid mocked)", () => {
  it("initialises Mermaid with exactly the strict security settings and renders diagram.mermaid", async () => {
    render(<DiagramView mermaid={SIXTEEN} describedBy="list" label="Architecture diagram" />);
    expect(document.querySelector('[data-diagram="loading"]')).toHaveClass("aspect-[4/3]");
    const img = await screen.findByRole("img", { name: "Architecture diagram" });
    expect(img).toHaveAttribute("aria-describedby", "list");
    expect(mermaid.initialize).toHaveBeenCalledTimes(1);
    const config = mermaid.initialize.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(config).toMatchObject(MERMAID_SECURITY);
    expect(config.securityLevel).toBe("strict");
    expect(config.startOnLoad).toBe(false);
    expect(config.htmlLabels).toBe(false);
    expect(Object.keys(config).sort()).toEqual(["htmlLabels", "securityLevel", "startOnLoad", "theme", "themeVariables"]);
    expect(config.theme).toBe("base");
    const vars = Object.keys(config.themeVariables as object);
    const allowed = ["primaryColor", "primaryTextColor", "primaryBorderColor", "lineColor", "background", "mainBkg", "nodeBorder", "nodeTextColor", "textColor", "edgeLabelBackground", "fontFamily"];
    for (const key of vars) expect(allowed).toContain(key);
    expect(mermaid.render.mock.calls[0]?.[1]).toBe(SIXTEEN);
  });

  it("shows the render-failure notice when Mermaid throws", async () => {
    mermaid.render.mockRejectedValueOnce(new Error("parse error"));
    render(<DiagramView mermaid={SIXTEEN} describedBy="list" label="Architecture diagram" />);
    expect(await screen.findByText(RENDER_FAILED_TEXT)).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });
});

describe("S-03 renderer choice", () => {
  it("draws an accepted diagram with the explorer and never loads Mermaid", async () => {
    const before = mermaid.imported;
    renderSheet();
    expect(document.querySelector("[data-explorer]")).not.toBeNull();
    expect(document.querySelectorAll('[data-explorer] [role="button"][data-node]').length).toBeGreaterThan(0);
    await new Promise((r) => setTimeout(r, 0));
    expect(mermaid.initialize).not.toHaveBeenCalled();
    expect(mermaid.render).not.toHaveBeenCalled();
    expect(mermaid.imported).toBe(before);
  });

  it("a rejected diagram renders tier A from diagram.mermaid, never audit.mermaid_diagram, and no partial graph", async () => {
    renderSheet({ mermaid: SIXTEEN, auditMermaid: 'graph TD\nX["from the audit"]\nY["y"]\nX --> Y' });
    expect(document.querySelector("[data-explorer]")).toBeNull();
    expect(document.querySelector("[data-node]")).toBeNull();
    await screen.findByRole("img", { name: "Architecture diagram" });
    expect(mermaid.render.mock.calls.map((c) => c[1])).toEqual([SIXTEEN]);
    expect(document.querySelector("[data-connection-list]")).toBeVisible();
  });

  it("when tier A fails the notice shows and the connection list stays visible", async () => {
    mermaid.render.mockRejectedValueOnce(new Error("boom"));
    renderSheet({ mermaid: SIXTEEN });
    expect(await screen.findByText(RENDER_FAILED_TEXT)).toBeInTheDocument();
    expect(document.querySelector("[data-connection-list]")).toBeVisible();
  });

  it.each([true, false])("diagram.valid %s with no notices controls the simplified notice", (valid) => {
    renderSheet({ valid, notices: [] });
    expect(screen.queryByText(DIAGRAM_SIMPLIFIED) !== null).toBe(!valid);
  });
});

describe('"Diagram simplified for safety." from the API notices', () => {
  const simplifiedShown = () => document.querySelectorAll("[data-diagram-simplified]").length;

  it("a Gemini diagram replaced by the core (valid true, replacement notice): shown once, safe default drawn by the explorer", async () => {
    const result = auditFixture("audit-gemini-invalid-diagram");
    renderSheet({ fixture: "audit-gemini-invalid-diagram" });
    expect(screen.getByText(DIAGRAM_SIMPLIFIED)).toBeVisible();
    expect(simplifiedShown()).toBe(1);
    expect(document.querySelector("[data-explorer]")).not.toBeNull();
    expect(document.querySelectorAll("[data-connection-list] li").length).toBe(result.diagram.text.length);
    await new Promise((r) => setTimeout(r, 0));
    expect(mermaid.render).not.toHaveBeenCalled();
  });

  it.each(["audit-gemini-success", "audit-gemini-fallback", "audit-preset-campus-carpool-fyp"])(
    "%s, a normal valid diagram: not shown",
    (fixture) => {
      renderSheet({ fixture });
      expect(screen.queryByText(DIAGRAM_SIMPLIFIED)).toBeNull();
    },
  );

  it("an invalid diagram handled by the fallback (valid false and the notice): shown once", () => {
    renderSheet({ fixture: "audit-gemini-invalid-diagram", valid: false });
    expect(simplifiedShown()).toBe(1);
  });

  it.each<[string, string[]]>([
    ["missing notices", []],
    ["unrelated notices", ["Ignored usage lines with unknown pricing keys: made_up_key"]],
    ["a near-miss notice", ["the diagram from gemini was replaced with a safe default (diagram is too large)."]],
  ])("%s with a valid diagram: not shown", (_label, notices) => {
    renderSheet({ fixture: "audit-gemini-invalid-diagram", notices });
    expect(screen.queryByText(DIAGRAM_SIMPLIFIED)).toBeNull();
  });

  it("the notice is never rendered as HTML and Mermaid's security settings are unchanged", () => {
    renderSheet({ fixture: "audit-gemini-invalid-diagram" });
    expect(document.querySelector("[data-diagram-simplified]")?.innerHTML).toBe(DIAGRAM_SIMPLIFIED);
    expect(MERMAID_SECURITY).toEqual({ securityLevel: "strict", startOnLoad: false, htmlLabels: false });
  });
});

describe("raw HTML stays confined to DiagramView", () => {
  const sources = import.meta.glob<string>("../../**/*.tsx", { eager: true, query: "?raw", import: "default" });

  it("dangerouslySetInnerHTML appears only in components/results/DiagramView.tsx", () => {
    const users = Object.entries(sources)
      .filter(([path]) => !path.endsWith(".test.tsx"))
      .filter(([, text]) => /dangerouslySetInnerHTML\s*=/.test(text))
      .map(([path]) => path);
    expect(users).toEqual(["./DiagramView.tsx"]);
    expect(Object.keys(sources).length).toBeGreaterThan(40);
  });
});
