/**
 * The Cost statement's ledger (redesign-shell-and-cost, Requirement 7): the
 * shown lines grouped by evidence tone into at most three ruled rows --
 * Priced, Free, Not priced. Amounts are API strings restated from CostView
 * (the Priced row repeats the headline `pkr` string, never a sum), or the
 * words "within allowance" / "unknown"; nothing is computed here.
 */
import type { CostView } from "../../lib/costs";

export type LedgerRowKey = "priced" | "free" | "not_priced";

export interface LedgerRow {
  key: LedgerRowKey;
  label: string;
  /** Distinct service names of the group's lines, in API order. */
  services: string[];
  /** "3 lines" / "1 line": a count of lines, never money. */
  countText: string;
  /** The restated API amount, or "within allowance", or "unknown". */
  amount: string;
  /** True only for the Not priced row, whose amount sits on a dashed rule. */
  unknown: boolean;
}

function distinctServices(services: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const service of services) {
    if (seen.has(service)) continue;
    seen.add(service);
    out.push(service);
  }
  return out;
}

function countText(n: number): string {
  return `${n} ${n === 1 ? "line" : "lines"}`;
}

export function buildLedger(costs: CostView): LedgerRow[] {
  const rows: LedgerRow[] = [];
  const priced = costs.lines.filter((l) => l.tone === "paid");
  const free = costs.lines.filter((l) => l.tone === "free");
  const notPriced = costs.lines.filter((l) => l.tone === "unknown");
  if (priced.length > 0) {
    rows.push({
      key: "priced",
      label: "Priced",
      services: distinctServices(priced.map((l) => l.service)),
      countText: countText(priced.length),
      amount: costs.pkr,
      unknown: false,
    });
  }
  if (free.length > 0) {
    rows.push({
      key: "free",
      label: "Free",
      services: distinctServices(free.map((l) => l.service)),
      countText: countText(free.length),
      amount: "within allowance",
      unknown: false,
    });
  }
  if (costs.unknownLineCount > 0) {
    rows.push({
      key: "not_priced",
      label: "Not priced",
      services: [...costs.coverage.unknownServices],
      countText: countText(costs.unknownLineCount),
      amount: "unknown",
      unknown: true,
    });
  }
  return rows;
}
