import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { CostResult } from "../../api";
import type { BaselineState } from "../../hooks/useBaseline";
import { NO_CHANGE_TEXT, PARTIAL_COMPARISON_NOTE } from "../../lib/comparison";
import { formatPkr } from "../../lib/format";
import { auditFixture } from "../../test/fixtures";
import {
  AT_BASELINE_TEXT,
  BASELINE_UNAVAILABLE_TEXT,
  BulletGraph,
  DIRECTION_TEXT,
  FETCHING_BASELINE_TEXT,
  RATE_MISMATCH_TEXT,
} from "./BulletGraph";

const BASE = () => auditFixture("audit-preset-campus-carpool-fyp").costs;
const AT_20K = () => auditFixture("audit-preset-campus-carpool-fyp-20000").costs;
const ready = (baseline: CostResult): BaselineState => ({ status: "ready", baseline });

function withPkr(costs: CostResult, pkr: number, unknown = costs.summary.has_unknown): CostResult {
  const copy = structuredClone(costs);
  copy.summary.net_known_pkr = pkr;
  copy.summary.has_unknown = unknown;
  return copy;
}

describe("BulletGraph", () => {
  it.each([
    ["increase", 3_000, 1_000, "+Rs. 2,000 vs 5,000-user baseline"],
    ["decrease", 500, 1_000, "\u2212Rs. 500 vs 5,000-user baseline"],
    ["unchanged", 1_000, 1_000, NO_CHANGE_TEXT],
  ] as const)("%s: both API values, the bar and the 2 px tick, the direction in words and the delta below", (direction, now, base, delta) => {
    const current = withPkr(AT_20K(), now, false);
    const baseline = withPkr(BASE(), base, false);
    const { container } = render(<BulletGraph current={current} baseline={ready(baseline)} />);
    const figure = container.querySelector('[data-baseline="compared"]') as HTMLElement;
    expect(figure).toHaveAttribute("data-direction", direction);
    expect(figure).toHaveTextContent(DIRECTION_TEXT[direction]);
    expect(figure).toHaveTextContent(`At 20,000 users (bar)${formatPkr(now)}`);
    expect(figure).toHaveTextContent(`At 5,000 users, baseline (tick)${formatPkr(base)}`);
    expect(figure.querySelector("[data-tick]")).toHaveClass("w-0.5", "bg-chart-baseline");
    // The delta from compareToBaseline(), below the graph.
    const shown = figure.querySelector("[data-delta]") as HTMLElement;
    expect(shown).toHaveTextContent(delta);
    expect(shown.compareDocumentPosition(figure.querySelector("[data-bar]") as Node) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    // No percentage is shown.
    expect(figure.textContent).not.toMatch(/%/);
    expect(figure).not.toHaveTextContent(PARTIAL_COMPARISON_NOTE);
  });

  it("an increase is neutral ink with a plus sign, never green or a success colour", () => {
    const { container } = render(<BulletGraph current={withPkr(AT_20K(), 3_000, false)} baseline={ready(withPkr(BASE(), 1_000, false))} />);
    const figure = container.querySelector('[data-baseline="compared"]') as HTMLElement;
    const shown = figure.querySelector("[data-delta]") as HTMLElement;
    expect(shown.textContent?.startsWith("+")).toBe(true);
    expect(shown).toHaveClass("text-text");
    expect(figure.innerHTML).not.toMatch(/free|green|success/);
  });

  it.each<[number, number, keyof typeof DIRECTION_TEXT, string]>([
    [100.5, 100, "unchanged", NO_CHANGE_TEXT],
    [100, 100.4, "unchanged", NO_CHANGE_TEXT],
    [101.5, 100, "increase", "+Rs. 2 vs 5,000-user baseline"],
    [100, 101.5, "decrease", "\u2212Rs. 2 vs 5,000-user baseline"],
    [0.1 + 0.2, 0.3, "unchanged", NO_CHANGE_TEXT],
  ])("the rounded delta decides the direction (%s vs %s): words, data-direction and delta agree", (now, base, direction, delta) => {
    const { container } = render(<BulletGraph current={withPkr(AT_20K(), now, false)} baseline={ready(withPkr(BASE(), base, false))} />);
    const figure = container.querySelector('[data-baseline="compared"]') as HTMLElement;
    expect(figure).toHaveAttribute("data-direction", direction);
    expect(figure).toHaveTextContent(DIRECTION_TEXT[direction]);
    expect(figure.querySelector("[data-delta]")).toHaveTextContent(delta);
  });

  it("captured fixtures: Campus Carpool at 20,000 against its 5,000 audit shows the delta and the partial note", () => {
    render(<BulletGraph current={AT_20K()} baseline={ready(BASE())} />);
    expect(screen.getByText("+Rs. 1,896 vs 5,000-user baseline")).toBeInTheDocument();
    expect(screen.getByText(PARTIAL_COMPARISON_NOTE)).toBeInTheDocument();
  });

  it("scales for drawing from 0 to the larger API value", () => {
    const { container } = render(<BulletGraph current={withPkr(AT_20K(), 2_000)} baseline={ready(withPkr(BASE(), 1_000))} />);
    expect((container.querySelector("[data-bar]") as HTMLElement).style.width).toBe("100%");
    expect((container.querySelector("[data-tick]") as HTMLElement).style.left).toBe("calc(50% - 1px)");
  });

  it("adds the partial note when either side has unknown prices", () => {
    render(<BulletGraph current={withPkr(AT_20K(), 2_000, true)} baseline={ready(withPkr(BASE(), 1_000, false))} />);
    expect(screen.getByText(PARTIAL_COMPARISON_NOTE)).toBeInTheDocument();
  });

  it("at 5,000 users says it is the baseline and draws no graph", () => {
    const { container } = render(<BulletGraph current={BASE()} baseline={ready(BASE())} />);
    expect(screen.getByText(AT_BASELINE_TEXT)).toBeInTheDocument();
    expect(container.querySelector("[data-bar]")).toBeNull();
  });

  it.each<[string, BaselineState, string]>([
    ["loading", { status: "loading" }, FETCHING_BASELINE_TEXT],
    ["error", { status: "error" }, BASELINE_UNAVAILABLE_TEXT],
  ])("baseline %s shows its sentence and no graph and no delta", (_name, baseline, text) => {
    const { container } = render(<BulletGraph current={AT_20K()} baseline={baseline} />);
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(container.querySelector("[data-bar]")).toBeNull();
    expect(container.querySelector("[data-delta]")).toBeNull();
  });

  it("a rate mismatch shows the exact sentence and no graph and no delta", () => {
    const baseline = structuredClone(BASE());
    baseline.summary.rate_pkr = 280;
    const { container } = render(<BulletGraph current={AT_20K()} baseline={ready(baseline)} />);
    expect(screen.getByText(RATE_MISMATCH_TEXT)).toBeInTheDocument();
    expect(container.querySelector("[data-bar]")).toBeNull();
    expect(container.querySelector("[data-delta]")).toBeNull();
    expect(container.textContent).not.toMatch(/vs 5,000-user baseline|%/);
  });

  it("a baseline that is not for 5,000 users is never compared or rescaled", () => {
    const baseline = structuredClone(BASE());
    baseline.summary.users = 10_000;
    const { container } = render(<BulletGraph current={AT_20K()} baseline={ready(baseline)} />);
    expect(screen.getByText(BASELINE_UNAVAILABLE_TEXT)).toBeInTheDocument();
    expect(container.querySelector("[data-bar], [data-delta]")).toBeNull();
  });
});
