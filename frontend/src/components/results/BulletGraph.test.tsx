import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { CostResult } from "../../api";
import type { BaselineState } from "../../hooks/useBaseline";
import { PARTIAL_COMPARISON_NOTE } from "../../lib/comparison";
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
    ["increase", 3_000, 1_000],
    ["decrease", 500, 1_000],
    ["unchanged", 1_000, 1_000],
  ] as const)("%s: both API values, the bar and the 2 px tick, and the direction in words", (direction, now, base) => {
    const current = withPkr(AT_20K(), now, false);
    const baseline = withPkr(BASE(), base, false);
    const { container } = render(<BulletGraph current={current} baseline={ready(baseline)} />);
    const figure = container.querySelector('[data-baseline="compared"]') as HTMLElement;
    expect(figure).toHaveAttribute("data-direction", direction);
    expect(figure).toHaveTextContent(DIRECTION_TEXT[direction]);
    expect(figure).toHaveTextContent(`At 20,000 users (bar)${formatPkr(now)}`);
    expect(figure).toHaveTextContent(`At 5,000 users, baseline (tick)${formatPkr(base)}`);
    expect(figure.querySelector("[data-tick]")).toHaveClass("w-0.5", "bg-chart-baseline");
    // No computed money: no difference and no percentage.
    expect(figure.textContent).not.toMatch(/%|vs 5,000-user baseline|[+\u2212]Rs\./);
    // An increase is never green.
    expect(figure.innerHTML).not.toMatch(/free|green/);
    expect(figure).not.toHaveTextContent(PARTIAL_COMPARISON_NOTE);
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
  ])("baseline %s shows its sentence and no graph", (_name, baseline, text) => {
    const { container } = render(<BulletGraph current={AT_20K()} baseline={baseline} />);
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(container.querySelector("[data-bar]")).toBeNull();
  });

  it("a rate mismatch shows the exact sentence and no graph", () => {
    const baseline = structuredClone(BASE());
    baseline.summary.rate_pkr = 280;
    const { container } = render(<BulletGraph current={AT_20K()} baseline={ready(baseline)} />);
    expect(screen.getByText(RATE_MISMATCH_TEXT)).toBeInTheDocument();
    expect(container.querySelector("[data-bar]")).toBeNull();
  });
});
