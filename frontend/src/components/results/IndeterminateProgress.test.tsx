import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { PROGRESS_CYCLE_MS } from "../../lib/animate";
import { auditFixture } from "../../test/fixtures";
import { recordAnimations, stubReducedMotion } from "../../test/animations";
import { IndeterminateProgress } from "./IndeterminateProgress";
import { ResultsWorkspace } from "./ResultsWorkspace";
import { TitleBlock } from "./TitleBlock";

let rec: ReturnType<typeof recordAnimations>;
beforeEach(() => {
  stubReducedMotion(false);
  rec = recordAnimations();
});
afterEach(() => rec.restore());

const sweeps = () => rec.calls.filter((c) => c.target.hasAttribute("data-progress-bar"));

describe("IndeterminateProgress", () => {
  it("is a labelled progressbar with no value and a 1,200 ms scaleX sweep", () => {
    render(<IndeterminateProgress label="Generating your plan" />);
    const bar = screen.getByRole("progressbar", { name: "Generating your plan" });
    expect(bar).not.toHaveAttribute("aria-valuenow");
    expect(sweeps()).toHaveLength(1);
    expect(sweeps()[0]?.options).toMatchObject({ duration: PROGRESS_CYCLE_MS, iterations: Infinity });
    for (const k of sweeps()[0]?.keyframes ?? []) for (const key of Object.keys(k)) expect(["transform", "opacity", "offset"]).toContain(key);
  });

  it("stops the moment the request settles (unmount)", () => {
    const view = render(<IndeterminateProgress label="x" />);
    view.unmount();
    expect(sweeps()[0]?.cancel).toHaveBeenCalled();
  });

  it("is a static segment under reduced motion", () => {
    stubReducedMotion(true);
    const { container } = render(<IndeterminateProgress label="x" />);
    expect(sweeps()).toHaveLength(0);
    expect((container.querySelector("[data-progress-bar]") as HTMLElement).style.transform).toBe("scaleX(0.33)");
  });

  it("no Tailwind pulse treatment remains in the title block or the reprice note sources", () => {
    const sources = import.meta.glob<string>(["./TitleBlock.tsx", "./ResultsWorkspace.tsx"], { eager: true, query: "?raw", import: "default" });
    // Built from pieces so Tailwind's class scanner does not add the utility to the production CSS.
    const pulse = new RegExp(["animate", "pulse"].join("-"));
    for (const text of Object.values(sources)) expect(text).not.toMatch(pulse);
  });
});

describe("progress stops when the request settles", () => {
  it("TitleBlock: the sweep runs while loading and is cancelled when loading turns false", () => {
    const view = render(<TitleBlock variant="empty" loading />);
    expect(sweeps()).toHaveLength(1);
    expect(sweeps()[0]?.cancel).not.toHaveBeenCalled();
    view.rerender(<TitleBlock variant="empty" loading={false} />);
    expect(sweeps()[0]?.cancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("progressbar")).toBeNull();
    // Nothing new starts once the request has settled.
    expect(sweeps()).toHaveLength(1);
  });

  it("TitleBlock with a result: a new request's progress is cancelled when the result arrives", () => {
    const result = auditFixture("audit-preset-campus-carpool-fyp");
    const view = render(<TitleBlock variant="result" result={result} loading />);
    expect(sweeps()).toHaveLength(1);
    view.rerender(<TitleBlock variant="result" result={auditFixture("audit-preset-lahore-food-rescue")} />);
    expect(sweeps()[0]?.cancel).toHaveBeenCalled();
    expect(sweeps()).toHaveLength(1);
  });

  it.each(["updated", "failed", "idle"] as const)(
    "ResultsWorkspace: pending shows no progress, recalculating starts it, %s cancels it",
    (settled) => {
      const result = auditFixture("audit-preset-campus-carpool-fyp");
      const reprice = (status: "pending" | "recalculating" | typeof settled) => ({
        status,
        shownUsers: 5_000,
        targetUsers: 20_000,
        errorMessage: status === "failed" ? "The server could not be reached." : null,
        retry: () => undefined,
      });
      const view = render(<ResultsWorkspace result={result} revision={1} priceListDate={null} reprice={reprice("pending")} />);
      expect(sweeps()).toHaveLength(0);
      view.rerender(<ResultsWorkspace result={result} revision={1} priceListDate={null} reprice={reprice("recalculating")} />);
      expect(sweeps()).toHaveLength(1);
      expect(screen.getByRole("progressbar", { name: "Recalculating for 20,000 users..." })).toBeInTheDocument();
      view.rerender(<ResultsWorkspace result={result} revision={2} priceListDate={null} reprice={reprice(settled)} />);
      expect(sweeps()[0]?.cancel).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("progressbar", { name: /Recalculating/ })).toBeNull();
      expect(sweeps()).toHaveLength(1);
    },
  );
});

describe("TitleBlock rule", () => {
  const rules = () => rec.calls.filter((c) => c.target.hasAttribute("data-title-rule"));

  it("draws the 2 px ink rule left to right once per new result, over draw", () => {
    const result = auditFixture("audit-preset-campus-carpool-fyp");
    const view = render(<TitleBlock variant="result" result={result} />);
    expect(rules()).toHaveLength(1);
    expect(rules()[0]?.keyframes).toEqual([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }]);
    expect(rules()[0]?.options).toMatchObject({ duration: 450, iterations: 1 });
    const rule = view.container.querySelector("[data-title-rule]") as HTMLElement;
    expect(rule).toHaveClass("h-0.5", "origin-left", "bg-ink");
    expect(rule).toHaveAttribute("aria-hidden", "true");

    // A reprice (new costs, same result) does not redraw it.
    const repriced = auditFixture("audit-preset-campus-carpool-fyp-20000").costs;
    view.rerender(<TitleBlock variant="result" result={result} costs={repriced} revision={2} />);
    expect(rules()).toHaveLength(1);
    // A new Audit_Result draws it again and cancels the old one.
    view.rerender(<TitleBlock variant="result" result={auditFixture("audit-preset-campus-carpool-fyp")} />);
    expect(rules()).toHaveLength(2);
    expect(rules()[0]?.cancel).toHaveBeenCalled();
  });

  it("is complete at once under reduced motion, and the empty frame has no rule", () => {
    stubReducedMotion(true);
    const { container } = render(<TitleBlock variant="result" result={auditFixture("audit-preset-campus-carpool-fyp")} />);
    expect(rules()).toHaveLength(0);
    expect(container.querySelector("[data-title-rule]")).not.toBeNull();
    const empty = render(<TitleBlock variant="empty" />);
    expect(empty.container.querySelector("[data-title-rule]")).toBeNull();
  });
});
