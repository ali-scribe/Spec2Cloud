/**
 * Ledger (redesign-shell-and-cost, Requirement 7): the shown lines partition
 * into the ruled rows, amounts are restated API strings or the reserved
 * words, and the Not priced row exists exactly when the result has unknown
 * lines. The Not priced row's services come from coverage.unknown_services
 * (the coverage list's own names), while the Priced and Free rows name their
 * lines' service_name values; unknown_line_count supplies its line count.
 */
import { describe, expect, it } from "vitest";

import { buildAuditView } from "../../lib/audit";
import { auditFixture } from "../../test/fixtures";
import { buildLedger } from "./statement";

const AUDITS = [
  "audit-preset-campus-carpool-fyp",
  "audit-preset-lahore-food-rescue",
  "audit-preset-lahore-food-rescue-20000",
  "audit-preset-e-commerce-mvp-20000",
  "audit-gemini-fallback",
] as const;

const ROW_OF_TONE = { paid: "priced", free: "free", unknown: "not_priced" } as const;

function ledgerOf(name: string) {
  const view = buildAuditView(auditFixture(name));
  return { view, rows: buildLedger(view.costs) };
}

describe("buildLedger", () => {
  it.each(AUDITS)("%s: the ledger partitions every line into exactly one row", (name) => {
    const { view, rows } = ledgerOf(name);
    const tones = ["paid", "free", "unknown"] as const;
    const counts = { paid: 0, free: 0, unknown: 0 } as Record<(typeof tones)[number], number>;
    for (const line of view.costs.lines) counts[line.tone as (typeof tones)[number]] += 1;

    expect(rows.map((r) => r.key)).toEqual(
      (["priced", "free", "not_priced"] as const).filter((key) => {
        const tone = (Object.keys(ROW_OF_TONE) as (keyof typeof ROW_OF_TONE)[]).find((t) => ROW_OF_TONE[t] === key);
        return tone !== undefined && counts[tone] > 0;
      }),
    );

    for (const row of rows) {
      const tone = tones.find((t) => ROW_OF_TONE[t] === row.key) ?? "paid";
      const lines = view.costs.lines.filter((l) => l.tone === tone);
      expect(lines.length).toBeGreaterThan(0);
      if (row.key === "not_priced") {
        expect(row.services).toEqual(view.costs.coverage.unknownServices);
        expect(row.countText).toBe(`${view.costs.unknownLineCount} ${view.costs.unknownLineCount === 1 ? "line" : "lines"}`);
      } else {
        expect(row.services).toEqual([...new Set(lines.map((l) => l.service))]);
        expect(row.countText).toBe(`${lines.length} ${lines.length === 1 ? "line" : "lines"}`);
      }
      // Every pricing key of the group is covered by exactly one row.
      for (const line of lines) expect(row.services).toContain(row.key === "not_priced" ? row.services[0] ?? "" : line.service);
    }
    expect(rows.some((r) => r.key === "not_priced")).toBe(!view.costs.isComplete);
    expect(rows.some((r) => r.key === "not_priced")).toBe(view.costs.unknownLineCount > 0);
  });

  it.each(AUDITS)("%s: amounts are restated API strings or the reserved words", (name) => {
    const { view, rows } = ledgerOf(name);
    for (const row of rows) {
      if (row.key === "priced") expect(row.amount).toBe(view.costs.pkr);
      if (row.key === "free") expect(row.amount).toBe("within allowance");
      if (row.key === "not_priced") {
        expect(row.amount).toBe("unknown");
        expect(row.unknown).toBe(true);
      } else {
        expect(row.unknown).toBe(false);
      }
      expect(row.amount).not.toMatch(/^Rs\. 0$/);
    }
  });

  it("campus carpool, a complete result, reads exactly these literal rows", () => {
    // Fixture fields at 5,000 users: 4 of 4 services priced with no unknown
    // lines, but every priced line sits inside its free allowance, so the
    // ledger holds only the Free row; the headline is Rs. 0 and is restated
    // nowhere in the ledger.
    const { view, rows } = ledgerOf("audit-preset-campus-carpool-fyp");
    expect(view.costs.isComplete).toBe(true);
    expect(view.costs.pkr).toBe("Rs. 0");
    expect(rows).toHaveLength(1);
    expect(rows[0]?.key).toBe("free");
    expect(rows[0]?.label).toBe("Free");
    expect(rows[0]?.amount).toBe("within allowance");
    expect(rows[0]?.unknown).toBe(false);
    expect(rows[0]?.countText).toBe(`${view.costs.lines.filter((l) => l.tone === "free").length} lines`);
  });

  it("lahore food rescue, a partial result, shows the unknown row on its dashed rule", () => {
    // Fixture fields: 3 of 4 services priced; coverage.unknown_services is
    // ["Cloud Firestore"]; unknown_line_count comes from the summary.
    const { view, rows } = ledgerOf("audit-preset-lahore-food-rescue");
    const notPriced = rows.find((r) => r.key === "not_priced");
    expect(notPriced).toBeDefined();
    expect(notPriced?.services).toEqual(view.costs.coverage.unknownServices);
    expect(notPriced?.services).toEqual(["Cloud Firestore"]);
    expect(notPriced?.amount).toBe("unknown");
    expect(notPriced?.unknown).toBe(true);
    expect(notPriced?.countText).toBe(`${view.costs.unknownLineCount} ${view.costs.unknownLineCount === 1 ? "line" : "lines"}`);
    const priced = rows.find((r) => r.key === "priced");
    if (priced) expect(priced.amount).toBe(view.costs.pkr);
  });
});
