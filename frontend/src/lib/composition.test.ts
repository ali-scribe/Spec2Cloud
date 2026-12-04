import { describe, expect, it } from "vitest";

import type { CostResult, LineCost, LineStatus } from "../api/types";
import { costFixture, auditFixture } from "../test/fixtures";
import { buildComposition, drawingScales } from "./composition";

/** Hand-written deterministic generator (no library): a small linear congruential sequence. */
function* numbers(seed: number) {
  let x = seed;
  for (;;) {
    x = (x * 1103515245 + 12345) % 2147483648;
    yield x / 2147483648;
  }
}

const STATUSES: LineStatus[] = ["paid", "within_free_allowance", "unknown_price", "unknown_allowance"];

function generatedCosts(seed: number): CostResult {
  const rnd = numbers(seed);
  const next = () => rnd.next().value as number;
  const count = 1 + Math.floor(next() * 15);
  const lines: LineCost[] = Array.from({ length: count }, (_, i) => {
    const status = STATUSES[Math.floor(next() * STATUSES.length)] as LineStatus;
    const amount = status === "paid" ? Number((next() * 50).toFixed(4)) : status === "within_free_allowance" ? 0 : null;
    return {
      service_name: `Service ${i}`,
      pricing_key: `svc_${i}.item_${i}`,
      item_label: "unit",
      usage_unit: "unit",
      quantity_monthly: Math.floor(next() * 1e6),
      free_allowance_monthly: status === "unknown_allowance" ? null : 1000,
      paid_quantity_monthly: status === "unknown_allowance" ? null : 0,
      gross_cost_usd: amount,
      net_cost_usd: amount,
      status,
    };
  });
  const base = structuredClone(auditFixture("audit-preset-campus-carpool-fyp").costs);
  base.summary.lines = lines;
  return base;
}

const CASES = Array.from({ length: 120 }, (_, i) => i + 1);

describe("composition model (property style, deterministic)", () => {
  it.each(CASES)("case %i: lengths follow the API amounts and unknown lines never get a length", (seed) => {
    const costs = generatedCosts(seed);
    const model = buildComposition(costs);
    const byKey = new Map(costs.summary.lines.map((l) => [l.pricing_key, l]));

    for (const line of model.lines) {
      const api = byKey.get(line.pricingKey);
      expect(line.netCostUsd).toBe(api?.net_cost_usd ?? null);
      if (api?.net_cost_usd === null) {
        expect(line.scale).toBeNull();
        expect(line.amountText).toBe("unknown");
      }
      if (line.scale !== null) {
        expect(line.scale).toBeGreaterThan(0);
        expect(line.scale).toBeLessThanOrEqual(1);
      }
    }
    // Monotone: a larger API amount never draws shorter.
    const paid = model.lines.filter((l) => l.scale !== null);
    for (const a of paid) {
      for (const b of paid) {
        if ((a.netCostUsd ?? 0) > (b.netCostUsd ?? 0)) expect(a.scale as number).toBeGreaterThan(b.scale as number);
      }
    }
    // Groups partition the lines and the counts are counts of lines.
    expect(model.counts.paid + model.counts.free + model.counts.unknown).toBe(costs.summary.lines.length);
    expect(model.byLine).toHaveLength(costs.summary.lines.length);
    expect(model.byLine.slice(model.byLine.length - model.counts.unknown).every((l) => l.group === "unknown")).toBe(true);
    // Paid lines are ordered by API amount, largest first.
    for (let i = 1; i < model.paid.length; i += 1) {
      expect((model.paid[i - 1]?.netCostUsd ?? 0) >= (model.paid[i]?.netCostUsd ?? 0)).toBe(true);
    }
    // Nothing printed is a percentage, a share or a computed amount.
    const printed = [model.summary, ...model.lines.flatMap((l) => [l.amountText, l.statusText, l.tooltip])].join(" ");
    expect(printed).not.toMatch(/%|percent|share|subtotal/i);
  });

  it("drawingScales maps the largest value to 1 and non-positive or null values to null", () => {
    expect(drawingScales([2, 4, null, 0, 1])).toEqual([0.5, 1, null, null, 0.25]);
    expect(drawingScales([null, null])).toEqual([null, null]);
    expect(drawingScales([])).toEqual([]);
  });

  it("an all-free result is all rings and flagged allFree", () => {
    const costs = generatedCosts(7);
    costs.summary.lines = costs.summary.lines.map((l) => ({ ...l, status: "within_free_allowance", net_cost_usd: 0, gross_cost_usd: 0 }));
    const model = buildComposition(costs);
    expect(model.allFree).toBe(true);
    expect(model.lines.every((l) => l.scale === null && l.group === "free")).toBe(true);
  });

  it.each(["costs-campus-carpool-fyp-100", "costs-campus-carpool-fyp-100000"])("%s: amounts are the API's, formatted", (name) => {
    const costs = costFixture(name);
    const model = buildComposition(costs);
    for (const line of model.lines) {
      const api = costs.summary.lines.find((l) => l.pricing_key === line.pricingKey);
      expect(line.tooltip).toContain(line.amountText);
      expect(line.tooltip).toContain(api?.service_name ?? "?");
    }
  });
});
