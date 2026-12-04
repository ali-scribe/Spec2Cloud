/**
 * Composition model for the S-01 bar (Requirements 15.5, 16.1-16.9, 16.14).
 *
 * Drawing only. The only arithmetic on money is the drawing scale of 15.5:
 * a paid line's bar length is its API net_cost_usd divided by the largest
 * net_cost_usd in the same view. That ratio is never printed. Everything
 * printed is an API value (formatted) or a count of lines. A line whose cost
 * is null never gets a length: it is drawn as a fixed dashed outline.
 */
import type { CostResult, LineCost, LineStatus } from "../api/types";
import { formatUsd } from "./format";
import { LINE_STATUS_TEXT, pricingItemName } from "./costs";

export type CompositionView = "composition" | "by_line" | "free_vs_paid";

export const VIEW_LABELS: Readonly<Record<CompositionView, string>> = {
  composition: "Composition",
  by_line: "By line",
  free_vs_paid: "Free vs paid",
};

export type CompositionGroup = "paid" | "free" | "unknown";

export const GROUP_LABELS: Readonly<Record<CompositionGroup, string>> = {
  paid: "Paid",
  free: "Within free allowance",
  unknown: "Price not verified or allowance not applied",
};

export interface CompositionLine {
  pricingKey: string;
  service: string;
  item: string;
  status: LineStatus;
  group: CompositionGroup;
  /** The API net_cost_usd, untouched. */
  netCostUsd: number | null;
  /** formatUsd of the API value, or "unknown". */
  amountText: string;
  /** Status words of Requirement 4.7 ("known cost" for a paid line). */
  statusText: string;
  /** Tooltip text: service, item, API amount and status words. */
  tooltip: string;
  /**
   * Drawing scale in [0, 1] for a line with a known positive cost; null for a
   * line drawn as a ring (free) or a dashed outline (unknown). Never printed.
   */
  scale: number | null;
}

export interface CompositionModel {
  lines: CompositionLine[];
  /** Paid lines, by API net_cost_usd, largest first (ties keep API order). */
  paid: CompositionLine[];
  free: CompositionLine[];
  unknown: CompositionLine[];
  /** "By line" order: paid by amount, then free, then unknown last. */
  byLine: CompositionLine[];
  counts: Readonly<Record<CompositionGroup, number>>;
  /** Every line is within its free allowance and nothing is unknown (16.9). */
  allFree: boolean;
  /** Sentence for the chart's aria-describedby, from counts only. */
  summary: string;
}

function groupOf(status: LineStatus): CompositionGroup {
  if (status === "paid") return "paid";
  if (status === "within_free_allowance") return "free";
  return "unknown";
}

function statusWords(line: LineCost): string {
  return line.status === "paid" ? "known cost" : LINE_STATUS_TEXT[line.status];
}

function linesText(n: number): string {
  return `${n} line${n === 1 ? "" : "s"}`;
}

/** Bar-length ratios for drawing: value / largest value. Exported for the property test. */
export function drawingScales(values: readonly (number | null)[]): (number | null)[] {
  let max = 0;
  for (const v of values) if (v !== null && Number.isFinite(v) && v > max) max = v;
  return values.map((v) => (v === null || !Number.isFinite(v) || v <= 0 || max === 0 ? null : v / max));
}

export function buildComposition(costs: CostResult): CompositionModel {
  const raw = costs.summary.lines;
  const scales = drawingScales(raw.map((l) => (l.status === "paid" ? l.net_cost_usd : null)));
  const lines: CompositionLine[] = raw.map((line, i) => {
    const service = line.service_name;
    const item = pricingItemName(line.pricing_key);
    const amountText = formatUsd(line.net_cost_usd);
    const statusText = statusWords(line);
    return {
      pricingKey: line.pricing_key,
      service,
      item,
      status: line.status,
      group: groupOf(line.status),
      netCostUsd: line.net_cost_usd,
      amountText,
      statusText,
      tooltip: `${service}, ${item}: ${amountText} (${statusText})`,
      scale: scales[i] ?? null,
    };
  });
  // Stable sort keeps API order for equal amounts.
  const paid = lines
    .filter((l) => l.group === "paid")
    .sort((a, b) => ((a.netCostUsd ?? 0) < (b.netCostUsd ?? 0) ? 1 : (a.netCostUsd ?? 0) > (b.netCostUsd ?? 0) ? -1 : 0));
  const free = lines.filter((l) => l.group === "free");
  const unknown = lines.filter((l) => l.group === "unknown");
  const counts = { paid: paid.length, free: free.length, unknown: unknown.length };
  const parts = [
    `${linesText(counts.paid)} with a known cost`,
    `${linesText(counts.free)} within a free allowance`,
    `${linesText(counts.unknown)} without a verified price or allowance`,
  ];
  return {
    lines,
    paid,
    free,
    unknown,
    byLine: [...paid, ...free, ...unknown],
    counts,
    allFree: lines.length > 0 && counts.free === lines.length,
    summary: `This bill has ${parts.join(", ")}. Bar lengths compare the known costs only.`,
  };
}
