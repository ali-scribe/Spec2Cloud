/**
 * Task 16.1 motion in the results: BulletGraph and CompositionBar FLIP on new
 * API values only, the Mermaid drawing reveal, and the Explorer edge marker.
 */
import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mermaid = vi.hoisted(() => ({
  initialize: vi.fn(),
  render: vi.fn(async () => ({ svg: '<svg data-mermaid-svg="1"></svg>' })),
}));
vi.mock("mermaid", () => ({ default: mermaid }));

import type { CostResult } from "../../api";
import { ENTER_OPACITY, MAX_FLIP_ITEMS } from "../../lib/animate";
import { parseSafeDiagram } from "../../lib/diagramGrammar";
import { DURATION_MS, STAGGER_MS } from "../../lib/motion";
import { recordAnimations, stubReducedMotion, type AnimateCall } from "../../test/animations";
import { auditFixture, costFixture } from "../../test/fixtures";
import { DiagramExplorer } from "../architecture/DiagramExplorer";
import { BulletGraph } from "./BulletGraph";
import { CompositionBar } from "./CompositionBar";
import { DiagramView } from "./DiagramView";

let rec: ReturnType<typeof recordAnimations>;
const originalRect = Element.prototype.getBoundingClientRect;
beforeEach(() => {
  stubReducedMotion(false);
  rec = recordAnimations();
});
afterEach(() => {
  rec.restore();
  Element.prototype.getBoundingClientRect = originalRect;
});

/** Width for the fake layout: the inline width (percent of 400 px), flex-grow × 400 px, or a fixed 24 px. */
function fakeWidth(el: HTMLElement): number {
  const pct = /([\d.]+)%/.exec(el.style?.width ?? "")?.[1];
  const grow = Number(el.style?.flexGrow || 0);
  return pct !== undefined ? Number(pct) * 4 : grow > 0 ? grow * 400 : 24;
}

/** Layout stand-in for jsdom: each element starts where its previous siblings end, plus a 4 px gap. */
function fakeLayout() {
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const el = this as HTMLElement;
    const width = fakeWidth(el);
    const siblings = el.parentElement ? [...el.parentElement.children] : [];
    const left = siblings.slice(0, siblings.indexOf(el)).reduce((sum, s) => sum + fakeWidth(s as HTMLElement) + 4, 0);
    return { left, width, top: 0, height: 16, right: left + width, bottom: 16, x: left, y: 0, toJSON: () => ({}) } as DOMRect;
  };
}

/** The boxes of every FLIP target, keyed like CompositionBar keys them. */
function flipBoxes(root: ParentNode): Map<string, { left: number; width: number }> {
  return new Map(
    [...root.querySelectorAll<HTMLElement>("[data-flip]")].map((el) => {
      const r = el.getBoundingClientRect();
      return [el.dataset.flip ?? "", { left: r.left, width: r.width }];
    }),
  );
}

function parseFlip(c: AnimateCall): { dx: number; sx: number } {
  const m = /^translateX\((-?[\d.e+-]+)px\) scaleX\(([\d.e+-]+)\)$/.exec(String(c.keyframes[0]?.transform));
  if (!m) throw new Error(`not a FLIP keyframe: ${String(c.keyframes[0]?.transform)}`);
  return { dx: Number(m[1]), sx: Number(m[2]) };
}

const NAMED = ["opacity", "transform", "offset"];
function namedOnly(c: AnimateCall) {
  for (const k of c.keyframes) for (const key of Object.keys(k)) expect(NAMED).toContain(key);
}

function withPkr(costs: CostResult, pkr: number): CostResult {
  const copy = structuredClone(costs);
  copy.summary.net_known_pkr = pkr;
  copy.summary.has_unknown = false;
  return copy;
}

describe("BulletGraph motion", () => {
  const BASE = () => auditFixture("audit-preset-campus-carpool-fyp").costs;
  const AT_20K = () => auditFixture("audit-preset-campus-carpool-fyp-20000").costs;
  const flips = () => rec.calls.filter((c) => c.target.hasAttribute("data-bar") || c.target.hasAttribute("data-tick"));

  it("first render does not animate; a new API value rescales the bar and moves the tick with transform only", () => {
    fakeLayout();
    const baseline = { status: "ready" as const, baseline: withPkr(BASE(), 1_000) };
    const view = render(<BulletGraph current={withPkr(AT_20K(), 2_000)} baseline={baseline} />);
    expect(flips()).toHaveLength(0);
    view.rerender(<BulletGraph current={withPkr(AT_20K(), 4_000)} baseline={baseline} />);
    const bar = flips().find((c) => c.target.hasAttribute("data-bar")) as AnimateCall;
    const tick = flips().find((c) => c.target.hasAttribute("data-tick")) as AnimateCall;
    // Bar stays at the full width (the larger value) so it does not rescale; the tick moves from 50 % to 25 %.
    expect(bar).toBeUndefined();
    namedOnly(tick);
    expect(tick.keyframes[0]?.transform).toMatch(/^translateX\(\d+(\.\d+)?px\) scaleX\(1\)$/);
    expect(tick.options.duration).toBe(DURATION_MS.slow);
    // The money and delta text are plain text, never animated.
    expect(rec.calls.every((c) => !c.target.closest("dd, [data-delta]"))).toBe(true);
    expect(view.container.querySelector("[data-delta]")).toHaveTextContent("+Rs. 3,000 vs 5,000-user baseline");
  });

  it("a smaller current value scales the bar from the left", () => {
    fakeLayout();
    const baseline = { status: "ready" as const, baseline: withPkr(BASE(), 4_000) };
    const view = render(<BulletGraph current={withPkr(AT_20K(), 2_000)} baseline={baseline} />);
    view.rerender(<BulletGraph current={withPkr(AT_20K(), 1_000)} baseline={baseline} />);
    const bar = flips().find((c) => c.target.hasAttribute("data-bar")) as AnimateCall;
    expect(bar.keyframes).toEqual([{ transform: "translateX(0px) scaleX(2)" }, { transform: "none" }]);
    expect(bar.target).toHaveClass("origin-left");
    view.unmount();
    expect(bar.cancel).toHaveBeenCalled();
  });

  it("reduced motion: no animation", () => {
    stubReducedMotion(true);
    fakeLayout();
    const baseline = { status: "ready" as const, baseline: withPkr(BASE(), 4_000) };
    const view = render(<BulletGraph current={withPkr(AT_20K(), 2_000)} baseline={baseline} />);
    view.rerender(<BulletGraph current={withPkr(AT_20K(), 1_000)} baseline={baseline} />);
    expect(rec.calls).toHaveLength(0);
  });
});

describe("CompositionBar motion", () => {
  const CARPOOL_20K = () => auditFixture("audit-preset-campus-carpool-fyp-20000").costs;
  const flips = () => rec.calls.filter((c) => c.target.hasAttribute("data-flip"));

  it("does not animate the first render or a view switch, and animates a reprice with FLIP transforms", () => {
    fakeLayout();
    const props = { selectedKey: null, onSelect: () => undefined };
    const view = render(<CompositionBar costs={CARPOOL_20K()} {...props} />);
    expect(flips()).toHaveLength(0);
    fireEvent.click(view.getByRole("radio", { name: "By line" }));
    expect(flips()).toHaveLength(0);
    view.rerender(<CompositionBar costs={costFixture("costs-campus-carpool-fyp-100000")} {...props} />);
    expect(flips().length).toBeGreaterThan(0);
    expect(flips().length).toBeLessThanOrEqual(MAX_FLIP_ITEMS);
    for (const c of flips()) {
      namedOnly(c);
      expect(c.options.duration).toBe(DURATION_MS.slow);
      expect(c.target.getAttribute("data-flip-kind")).toBe("line");
      // By-line bars scale from the left and do not move sideways.
      expect(c.keyframes[0]?.transform).toMatch(/^translateX\(0px\) scaleX\([\d.]+\)$/);
      expect(c.target).toHaveClass("origin-left");
    }
  });

  it("strip segments move and scale; replacing the values again cancels the running animations", () => {
    fakeLayout();
    const props = { selectedKey: null, onSelect: () => undefined };
    const view = render(<CompositionBar costs={CARPOOL_20K()} {...props} />);
    expect(flips()).toHaveLength(0);
    const before = flipBoxes(view.container);
    view.rerender(<CompositionBar costs={costFixture("costs-campus-carpool-fyp-100000")} {...props} />);
    const after = flipBoxes(view.container);
    const first = flips();
    expect(first.length).toBeGreaterThan(0);
    for (const c of first) expect(c.target.getAttribute("data-flip-kind")).toBe("strip");

    // Each FLIP matches the old and new layouts: dx = old left − new left, sx = old width ÷ new width.
    for (const c of first) {
      const key = (c.target as HTMLElement).dataset.flip ?? "";
      const from = before.get(key);
      const to = after.get(key);
      if (!from || !to) throw new Error(`no box for ${key}`);
      const { dx, sx } = parseFlip(c);
      expect(dx).toBeCloseTo(from.left - to.left, 6);
      expect(sx).toBeCloseTo(from.width / to.width, 6);
      expect(c.keyframes.at(-1)).toEqual({ transform: "none" });
    }
    // Widths changed, so the segments after the first really move sideways.
    expect(first.some((c) => Math.abs(parseFlip(c).dx) > 0.5)).toBe(true);

    view.rerender(<CompositionBar costs={CARPOOL_20K()} {...props} />);
    for (const c of first) expect(c.cancel).toHaveBeenCalled();
  });

  it("reduced motion: no animation", () => {
    stubReducedMotion(true);
    fakeLayout();
    const props = { selectedKey: null, onSelect: () => undefined };
    const view = render(<CompositionBar costs={CARPOOL_20K()} {...props} />);
    view.rerender(<CompositionBar costs={costFixture("costs-campus-carpool-fyp-100000")} {...props} />);
    expect(rec.calls).toHaveLength(0);
  });
});

describe("DiagramView reveal", () => {
  it("the Mermaid drawing replaces its skeleton with a 0.6 to 1 fade over base", async () => {
    const view = render(<DiagramView mermaid={'graph TD\nA["a"]\nB["b"]\nA --> B'} describedBy="list" label="Architecture diagram" />);
    await view.findByRole("img", { name: "Architecture diagram" });
    const reveal = rec.calls.find((c) => c.target.getAttribute("data-diagram") === "mermaid") as AnimateCall;
    expect(reveal.keyframes).toEqual([{ opacity: ENTER_OPACITY }, { opacity: 1 }]);
    expect(reveal.options.duration).toBe(DURATION_MS.base);
  });

  it("reduced motion: the drawing shows at once, fully opaque, with no animation", async () => {
    stubReducedMotion(true);
    const view = render(<DiagramView mermaid={'graph TD\nA["a"]\nB["b"]\nA --> B'} describedBy="list" label="Architecture diagram" />);
    const img = await view.findByRole("img", { name: "Architecture diagram" });
    expect(img).toBeVisible();
    expect(img.querySelector("svg[data-mermaid-svg]")).not.toBeNull();
    // Not left in the 0.6 starting state: no inline opacity, no animation, no skeleton.
    expect(img.style.opacity).toBe("");
    expect(view.container.querySelector('[data-diagram="loading"]')).toBeNull();
    expect(rec.calls).toHaveLength(0);
  });
});

describe("DiagramExplorer edge marker", () => {
  const diagram = () => {
    const parsed = parseSafeDiagram(auditFixture("audit-preset-campus-carpool-fyp").diagram.mermaid);
    if (!parsed.ok) throw new Error("fixture diagram should parse");
    return parsed.diagram;
  };
  const proto = SVGElement.prototype as SVGElement & { getTotalLength?: () => number; getPointAtLength?: (d: number) => { x: number; y: number } };

  beforeEach(() => {
    proto.getTotalLength = () => 100;
    proto.getPointAtLength = (d: number) => ({ x: d, y: d });
  });
  afterEach(() => {
    delete proto.getTotalLength;
    delete proto.getPointAtLength;
  });

  const markers = () => rec.calls.filter((c) => c.target.hasAttribute("data-edge-marker"));

  it("selecting a node sends one marker along each of its edges once, 40 ms apart, over travel", () => {
    const view = render(<DiagramExplorer diagram={diagram()} label="Architecture diagram" describedBy="list" />);
    expect(markers()).toHaveLength(0);
    const node = view.container.querySelector<SVGGElement>('[role="button"][data-node]') as SVGGElement;
    act(() => {
      fireEvent.click(node);
    });
    const active = view.container.querySelectorAll('[data-edge-path="active"]').length;
    expect(active).toBeGreaterThan(0);
    expect(markers()).toHaveLength(active);
    markers().forEach((c, i) => {
      namedOnly(c);
      expect(c.options).toMatchObject({ duration: DURATION_MS.travel, iterations: 1, delay: i * STAGGER_MS });
      expect(Number(c.options.delay)).toBeLessThanOrEqual(120 * i);
      expect(c.keyframes.at(-1)?.opacity).toBe(0);
    });
    // Active-edge styling and selection are unchanged.
    expect(node).toHaveAttribute("aria-pressed", "true");
    act(() => {
      fireEvent.click(view.container.querySelector("[data-canvas]") as Element);
    });
    for (const c of markers()) expect(c.cancel).toHaveBeenCalled();
    expect(view.container.querySelectorAll("[data-edge-marker]")).toHaveLength(0);
  });

  it("reduced motion: no marker travels", () => {
    stubReducedMotion(true);
    const view = render(<DiagramExplorer diagram={diagram()} label="Architecture diagram" describedBy="list" />);
    act(() => {
      fireEvent.click(view.container.querySelector('[role="button"][data-node]') as Element);
    });
    expect(markers()).toHaveLength(0);
  });
});
