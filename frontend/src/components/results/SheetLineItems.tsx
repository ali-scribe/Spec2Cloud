/**
 * S-02 Line items, read-only form (Requirements 4.7, 4.8, 15.7). One row per
 * line in costs.summary.lines, in API order: service and item, monthly usage
 * (an estimate), cost before and after the free allowance, with the evidence
 * marker. A null cost shows "unknown" with its reason, never 0. Each row has
 * an id so S-06 can point to it. Filters, sorting, row details, per-line bars
 * and stacked cards on small screens are added in task 12.
 */
import type { CostView } from "../../lib/costs";
import { EvidenceMarker } from "../ui/EvidenceMarker";
import { Sheet } from "./Sheet";
import { lineRowId } from "./sheets";

export function SheetLineItems({ costs, busy }: { costs: CostView; busy?: boolean }) {
  return (
    <Sheet id="S-02" busy={busy}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-sm">
          <caption className="sr-only">Monthly cost per line, before and after free allowances</caption>
          <thead className="bg-surface-2 text-left text-xs text-text-2">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">Service and item</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">Monthly usage (estimate)</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">Before free tier</th>
              <th scope="col" className="px-3 py-2 font-semibold">After free tier</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {costs.lines.map((line) => (
              <tr key={line.pricingKey} id={lineRowId(line.pricingKey)} tabIndex={-1} className="scroll-mt-4 focus:outline-2 focus:outline-focus" data-status={line.status}>
                <th scope="row" className="px-3 py-2 text-left font-normal">
                  <span className="block font-semibold">{line.service}</span>
                  <span className="block text-text-2">{line.item}</span>
                </th>
                <td className="px-3 py-2 text-right font-mono tabular-nums">
                  <span className="underline decoration-dotted underline-offset-4">{line.monthlyUsage}</span>
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{line.beforeFreeTier}</td>
                <td className="px-3 py-2">
                  <EvidenceMarker status={line.status} amountText={line.afterFreeTier} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 max-w-prose text-xs text-text-2">{costs.priceNotVerifiedNote}</p>
    </Sheet>
  );
}
