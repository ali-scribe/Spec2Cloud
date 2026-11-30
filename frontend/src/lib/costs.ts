/**
 * CostResult → display model. Wording is copied from app.py (hero_text,
 * render_kpis, render_costs) and spec2cloud/export.py (net_display).
 *
 * Nothing is priced or converted here. PKR exists only for the totals the
 * API sends; cost lines are USD only, as in Streamlit. A null cost is shown
 * as "unknown" with its reason, never as 0.
 */
import type { CostResult, CostSummary, LineCost, LineStatus } from "../api/types";
import { formatPkr, formatQuantity, formatRate, formatUsd, formatUsers } from "./format";

export const SUMMARY_LABEL_COMPLETE = "Estimated monthly bill";
export const SUMMARY_LABEL_PARTIAL = "Known monthly cost (priced services only)";
export const FREE_ALLOWANCE_CAPTION = "Within verified free allowances. Allowances can change.";
export const PRICE_NOT_VERIFIED_NOTE =
  '"price not verified" means pricing.json has no checked rate for it, ' +
  "so it is left out of the total instead of counted as zero.";

export const LINE_STATUS_TEXT: Readonly<Record<Exclude<LineStatus, "paid">, string>> = {
  within_free_allowance: "$0.00 (within verified free allowance)",
  unknown_price: "unknown (billable usage, price not verified)",
  unknown_allowance: "unknown (free allowance cannot be applied)",
};

/** "paid" has a known amount, "free" is a verified $0, "unknown" has no known amount. */
export type LineTone = "paid" | "free" | "unknown";

const TONE: Readonly<Record<LineStatus, LineTone>> = {
  paid: "paid",
  within_free_allowance: "free",
  unknown_price: "unknown",
  unknown_allowance: "unknown",
};

/** "After free tier" text for a line (Requirement 4.7). */
export function lineStatusText(line: LineCost): string {
  return line.status === "paid" ? formatUsd(line.net_cost_usd) : LINE_STATUS_TEXT[line.status];
}

function servicesPhrase(n: number): string {
  const s = n !== 1 ? "s" : "";
  return `${n} service${s} ${n === 1 ? "has an" : "have"} unverified price${s}`;
}

export interface SummaryLabel {
  label: string;
  captions: string[];
}

/** app.py hero_text, string for string. `unknownNames` is coverage.unknown_services. */
export function summaryLabel(summary: CostSummary, unknownNames: readonly string[]): SummaryLabel {
  const services = servicesPhrase(unknownNames.length);
  if (summary.has_unknown) {
    if (summary.net_known_pkr < 0.5) {
      return {
        label: SUMMARY_LABEL_PARTIAL,
        captions: [
          "Rs. 0 is the known part only. This does not mean the deployment is free: " +
            `${services}, so the real total may be higher.`,
        ],
      };
    }
    return {
      label: SUMMARY_LABEL_PARTIAL,
      captions: [`Known cost only. The real total may be higher: ${services}.`],
    };
  }
  if (summary.net_known_usd === 0) {
    return { label: SUMMARY_LABEL_COMPLETE, captions: [FREE_ALLOWANCE_CAPTION] };
  }
  return { label: SUMMARY_LABEL_COMPLETE, captions: [] };
}

/** The amber notice from render_kpis, or null when every service is priced (Requirement 4.6). */
export function partialEstimateNotice(unknownNames: readonly string[]): string | null {
  if (unknownNames.length === 0) return null;
  const one = unknownNames.length === 1;
  return (
    `Partial estimate: ${unknownNames.join(", ")} ${one ? "has" : "have"} no verified price, ` +
    `so ${one ? "it is" : "they are"} not in this total.`
  );
}

/** The item part of a pricing key, as render_costs shows it ("cloud_run_requests.cpu_vcpu_seconds" → "cpu vcpu seconds"). */
export function pricingItemName(pricingKey: string): string {
  const dot = pricingKey.indexOf(".");
  const item = dot === -1 ? pricingKey : pricingKey.slice(dot + 1);
  return item.replaceAll("_", " ");
}

export interface CostLineView {
  pricingKey: string;
  service: string;
  /** From the pricing key, as the Streamlit table shows it. */
  item: string;
  /** The API's item_label (for example "1,000,000 requests / month"), as cloud-audit.md shows it. */
  pricingUnit: string;
  /** "30,000,000 requests". */
  monthlyUsage: string;
  /** Free allowance in the line's unit, or "unknown" / null when none applies. */
  freeAllowance: string | null;
  beforeFreeTier: string;
  afterFreeTier: string;
  status: LineStatus;
  tone: LineTone;
  isUnknown: boolean;
}

export function costLineView(line: LineCost): CostLineView {
  const unit = line.usage_unit.trim();
  return {
    pricingKey: line.pricing_key,
    service: line.service_name,
    item: pricingItemName(line.pricing_key),
    pricingUnit: line.item_label,
    monthlyUsage: `${formatQuantity(line.quantity_monthly)} ${unit}`.trim(),
    freeAllowance:
      line.free_allowance_monthly === null
        ? line.status === "unknown_allowance"
          ? "unknown"
          : null
        : `${formatQuantity(line.free_allowance_monthly)} ${unit}`.trim(),
    beforeFreeTier: formatUsd(line.gross_cost_usd),
    afterFreeTier: lineStatusText(line),
    status: line.status,
    tone: TONE[line.status],
    isUnknown: TONE[line.status] === "unknown",
  };
}

export interface CostView {
  users: number;
  usersText: string;
  label: string;
  captions: string[];
  /** True only when every line has a known cost. */
  isComplete: boolean;
  /** The primary figure: net_known_pkr as "Rs. N". */
  pkr: string;
  /** Secondary: net_known_usd. */
  usd: string;
  /** "≈ $6.82 USD at 278.00 PKR/USD (fallback, not live)." */
  usdCaption: string;
  rate: { text: string; label: string; live: boolean };
  coverage: {
    priced: number;
    total: number;
    /** "3 of 4". */
    text: string;
    unknownServices: string[];
  };
  partialNotice: string | null;
  unknownLineCount: number;
  lines: CostLineView[];
  unknownLines: CostLineView[];
  droppedKeys: string[];
  /** "Ignored unknown pricing keys: …", or null. */
  droppedKeysText: string | null;
  notes: string[];
  priceNotVerifiedNote: string;
}

/** Everything the cost summary and table need, from one API CostResult. */
export function buildCostView(result: CostResult): CostView {
  const { summary, rate, coverage } = result;
  const unknownServices = [...coverage.unknown_services];
  const { label, captions } = summaryLabel(summary, unknownServices);
  const lines = summary.lines.map(costLineView);
  const droppedKeys = [...summary.dropped_keys];
  return {
    users: summary.users,
    usersText: formatUsers(summary.users),
    label,
    captions,
    isComplete: !summary.has_unknown,
    pkr: formatPkr(summary.net_known_pkr),
    usd: formatUsd(summary.net_known_usd),
    usdCaption: `≈ ${formatUsd(summary.net_known_usd)} USD at ${formatRate(rate.rate)} (${rate.label}).`,
    rate: { text: formatRate(rate.rate), label: rate.label, live: rate.live },
    coverage: {
      priced: coverage.priced_services,
      total: coverage.total_services,
      text: `${coverage.priced_services} of ${coverage.total_services}`,
      unknownServices,
    },
    partialNotice: partialEstimateNotice(unknownServices),
    unknownLineCount: summary.unknown_line_count,
    lines,
    unknownLines: lines.filter((l) => l.isUnknown),
    droppedKeys,
    droppedKeysText:
      droppedKeys.length > 0 ? `Ignored unknown pricing keys: ${droppedKeys.join(", ")}` : null,
    notes: [...summary.notes],
    priceNotVerifiedNote: PRICE_NOT_VERIFIED_NOTE,
  };
}
