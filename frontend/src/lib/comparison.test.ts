import { describe, expect, it } from "vitest";
import { auditFixture, costFixture } from "../test/fixtures";
import type { CostResult } from "../api/types";
import { compareToBaseline, NO_CHANGE_TEXT, PARTIAL_COMPARISON_NOTE } from "./comparison";

const BASE = auditFixture("audit-preset-campus-carpool-fyp").costs; // 5,000 users, Rs. 0, complete

function result(users: number, pkr: number, hasUnknown = false, rate = 278): CostResult {
  return {
    ...BASE,
    summary: { ...BASE.summary, users, net_known_pkr: pkr, has_unknown: hasUnknown, rate_pkr: rate },
    rate: { ...BASE.rate, rate },
  };
}

describe("compareToBaseline", () => {
  it("higher current cost", () => {
    expect(compareToBaseline(result(20_000, 1500.4), result(5000, 500))).toEqual({
      state: "compared",
      currentUsers: 20_000,
      baselineUsers: 5000,
      direction: "increase",
      differencePkr: 1000,
      text: "+Rs. 1,000 vs 5,000-user baseline",
      percent: expect.closeTo(200.08, 9),
      percentText: "+200.1%",
      partial: false,
      partialNote: null,
    });
  });

  it("lower current cost uses a minus sign, never a plus", () => {
    const c = compareToBaseline(result(100, 12), result(5000, 512));
    expect(c).toMatchObject({ direction: "decrease", differencePkr: -500, text: "\u2212Rs. 500 vs 5,000-user baseline" });
    expect(c.state === "compared" && c.percentText).toBe("\u221297.7%");
  });

  it("equal cost", () => {
    expect(compareToBaseline(result(100, 0), result(5000, 0))).toMatchObject({
      direction: "unchanged",
      differencePkr: 0,
      text: NO_CHANGE_TEXT,
      percent: null,
    });
  });

  it("a difference that rounds to zero is unchanged, half-even like Python round()", () => {
    expect(compareToBaseline(result(100, 100.5), result(5000, 100))).toMatchObject({
      direction: "unchanged",
      text: "no change vs 5,000-user baseline",
    });
    expect(compareToBaseline(result(100, 101.5), result(5000, 100))).toMatchObject({ differencePkr: 2 });
  });

  it("zero baseline gives no percentage (no Infinity or NaN)", () => {
    const c = compareToBaseline(result(20_000, 617.16), result(5000, 0));
    expect(c).toMatchObject({ direction: "increase", text: "+Rs. 617 vs 5,000-user baseline", percent: null, percentText: null });
  });

  it("floating-point noise in the totals does not show as a change", () => {
    const c = compareToBaseline(result(100, 0.1 + 0.2), result(5000, 0.3));
    expect(c).toMatchObject({ direction: "unchanged", differencePkr: 0 });
    expect(c.state === "compared" && Object.is(c.differencePkr, -0)).toBe(false);
  });

  it("at the baseline user count there is nothing to compare", () => {
    expect(compareToBaseline(result(5000, 10), result(5000, 10))).toEqual({ state: "at_baseline" });
    expect(compareToBaseline(result(5000, 10), null)).toEqual({ state: "at_baseline" });
  });

  it.each([
    [null, "missing_current"],
    [undefined, "missing_current"],
  ])("missing current (%s)", (current, reason) => {
    expect(compareToBaseline(current, BASE)).toEqual({ state: "unavailable", reason });
  });

  it("missing baseline", () => {
    expect(compareToBaseline(result(20_000, 10), undefined)).toEqual({ state: "unavailable", reason: "missing_baseline" });
  });

  it("a baseline for another user count is rejected, never rescaled", () => {
    expect(compareToBaseline(result(20_000, 10), result(10_000, 5))).toEqual({
      state: "unavailable",
      reason: "baseline_not_baseline_users",
    });
  });

  it("results priced at different exchange rates are not compared", () => {
    expect(compareToBaseline(result(20_000, 10, false, 276.49), result(5000, 5, false, 278))).toEqual({
      state: "unavailable",
      reason: "rate_mismatch",
    });
  });

  it.each([
    [true, false],
    [false, true],
    [true, true],
  ])("incomplete estimates are flagged (current unknown %s, baseline unknown %s)", (cu, bu) => {
    const c = compareToBaseline(result(20_000, 100, cu), result(5000, 50, bu));
    expect(c).toMatchObject({ partial: true, partialNote: PARTIAL_COMPARISON_NOTE });
  });

  it("captured fixtures: Campus Carpool at 20,000 against the 5,000 audit", () => {
    const current = auditFixture("audit-preset-campus-carpool-fyp-20000").costs;
    expect(compareToBaseline(current, BASE)).toMatchObject({
      state: "compared",
      direction: "increase",
      differencePkr: 1896,
      text: "+Rs. 1,896 vs 5,000-user baseline",
      percent: null, // the 5,000-user known cost is Rs. 0
      partial: true,
    });
  });

  it("captured fixtures: E-Commerce at 20,000 against its 5,000 audit", () => {
    const current = auditFixture("audit-preset-e-commerce-mvp-20000").costs;
    const baseline = auditFixture("audit-preset-e-commerce-mvp").costs;
    // 6,054.84 − 258.54 = 5,796.30 → 5,796; 5,796.30 / 258.54 = 2,241.9%
    expect(compareToBaseline(current, baseline)).toMatchObject({
      differencePkr: 5796,
      text: "+Rs. 5,796 vs 5,000-user baseline",
      percentText: "+2,241.9%",
    });
  });

  it("captured fixtures: repricing at 100 users against the 5,000 audit", () => {
    expect(compareToBaseline(costFixture("costs-campus-carpool-fyp-100"), BASE)).toMatchObject({
      currentUsers: 100,
      direction: "unchanged",
      text: NO_CHANGE_TEXT,
    });
  });

  it("does not mutate its inputs", () => {
    const current = result(20_000, 10);
    const baseline = result(5000, 5);
    const before = structuredClone([current, baseline]);
    compareToBaseline(current, baseline);
    expect([current, baseline]).toEqual(before);
  });
});
