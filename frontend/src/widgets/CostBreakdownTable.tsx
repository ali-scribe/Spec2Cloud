import { motion } from "motion/react";
import { useMemo, useState } from "react";

import type { LineCost, LineStatus } from "../api";
import { Badge } from "../ui/Badge";
import { formatQty, formatUsd } from "../utils/formatters";

const STATUS_META: Record<LineStatus, { label: string; tone: "emerald" | "sky" | "amber" | "rose"; bar: string }> = {
  paid: { label: "Paid", tone: "sky", bar: "bg-[var(--accent-sky)]" },
  within_free_allowance: { label: "Free allowance", tone: "emerald", bar: "bg-[var(--accent-emerald)]" },
  unknown_price: { label: "Price unknown", tone: "amber", bar: "bg-[var(--accent-amber)]" },
  unknown_allowance: { label: "Allowance unknown", tone: "amber", bar: "bg-[var(--accent-amber)]" },
};

type FilterMode = "all" | "paid" | "free" | "unknown";

interface CostBreakdownTableProps {
  lines: LineCost[];
}

export function CostBreakdownTable({ lines }: CostBreakdownTableProps) {
  const [filter, setFilter] = useState<FilterMode>("all");

  const filteredLines = useMemo(() => {
    if (filter === "all") return lines;
    if (filter === "paid") return lines.filter((l) => l.status === "paid");
    if (filter === "free") return lines.filter((l) => l.status === "within_free_allowance");
    return lines.filter((l) => l.status === "unknown_price" || l.status === "unknown_allowance");
  }, [lines, filter]);

  const counts = useMemo(() => {
    return {
      all: lines.length,
      paid: lines.filter((l) => l.status === "paid").length,
      free: lines.filter((l) => l.status === "within_free_allowance").length,
      unknown: lines.filter((l) => l.status === "unknown_price" || l.status === "unknown_allowance")
        .length,
    };
  }, [lines]);

  return (
    <div className="surface-card overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-3.5">
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Monthly usage and cost lines
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Bars show free-allowance utilization. Every null rate stays unknown, never zero.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: `All (${counts.all})` },
              { id: "paid", label: `Paid (${counts.paid})` },
              { id: "free", label: `Free (${counts.free})` },
              { id: "unknown", label: `Unknown (${counts.unknown})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                filter === item.id
                  ? "border-[var(--accent-emerald-border)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-default)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 text-xs font-medium text-[var(--text-secondary)]">
              <th className="px-5 py-3">Service / item</th>
              <th className="px-4 py-3">Allowance used</th>
              <th className="px-4 py-3 text-right">Monthly qty</th>
              <th className="px-4 py-3 text-right">Free allowance</th>
              <th className="px-4 py-3 text-right">Gross USD</th>
              <th className="px-4 py-3 text-right">Net USD</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {filteredLines.map((line, idx) => {
              const meta = STATUS_META[line.status];
              const hasAllowance =
                typeof line.free_allowance_monthly === "number" &&
                line.free_allowance_monthly > 0;
              const rawPct = hasAllowance
                ? (line.quantity_monthly / line.free_allowance_monthly!) * 100
                : 0;
              const clampedPct = Math.min(100, Math.max(0, rawPct));
              return (
                <tr
                  key={`${line.pricing_key}-${idx}`}
                  className="transition-colors hover:bg-[var(--bg-elevated)]/40"
                >
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-[var(--text-primary)]">{line.item_label}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                      {line.pricing_key}
                    </div>
                  </td>
                  <td className="w-40 px-4 py-3.5">
                    {hasAllowance ? (
                      <div>
                        <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                          <span>{Math.round(rawPct)}%</span>
                          {rawPct > 100 && <span className="text-[var(--accent-amber)]">over</span>}
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${clampedPct}%` }}
                            transition={{ type: "spring", stiffness: 220, damping: 28 }}
                            className={`h-full rounded-full ${meta.bar}`}
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-[var(--text-primary)] tabular-nums">
                    {formatQty(line.quantity_monthly)}{" "}
                    <span className="text-[var(--text-muted)]">{line.usage_unit}</span>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                    {formatQty(line.free_allowance_monthly)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                    {formatUsd(line.gross_cost_usd)}
                  </td>
                  <td
                    className={`px-4 py-3.5 text-right font-mono text-xs font-semibold tabular-nums ${
                      line.net_cost_usd === null
                        ? "text-[var(--accent-amber)]"
                        : "text-[var(--text-primary)]"
                    }`}
                  >
                    {formatUsd(line.net_cost_usd)}
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </td>
                </tr>
              );
            })}
            {filteredLines.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-sm text-[var(--text-muted)]">
                  No usage lines match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
