/**
 * Formatting helpers for Spec2Cloud's new UI.
 * Never displays null/undefined/NaN as 0 — always returns "unknown".
 */

export const UNKNOWN_LABEL = "unknown";

function isNum(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

const intFmt = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

const decFmt = (digits: number) =>
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

const flexFmt = (maxDigits: number) =>
  new Intl.NumberFormat("en-US", {
    maximumFractionDigits: maxDigits,
  });

export function formatPkr(value: number | null | undefined): string {
  if (!isNum(value)) return UNKNOWN_LABEL;
  return `Rs. ${intFmt.format(Math.round(value))}`;
}

export function formatUsd(value: number | null | undefined): string {
  if (!isNum(value)) return UNKNOWN_LABEL;
  if (value > 0 && value < 0.01) return `$${decFmt(4).format(value)}`;
  return `$${decFmt(2).format(value)}`;
}

export function formatQty(value: number | null | undefined): string {
  if (!isNum(value)) return UNKNOWN_LABEL;
  if (Math.abs(value) < 10 && !Number.isInteger(value)) {
    return flexFmt(2).format(value);
  }
  return intFmt.format(Math.round(value));
}

export function formatUsers(value: number | null | undefined): string {
  if (!isNum(value)) return UNKNOWN_LABEL;
  return intFmt.format(Math.round(value));
}

export function formatRate(value: number | null | undefined): string {
  if (!isNum(value)) return UNKNOWN_LABEL;
  return `${decFmt(2).format(value)} PKR/USD`;
}

export function formatCompactUsers(users: number): string {
  if (users >= 1000) {
    const k = users / 1000;
    return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1)}K`;
  }
  return String(users);
}

export function severityRank(severity: "High" | "Medium" | "Low"): number {
  if (severity === "High") return 0;
  if (severity === "Medium") return 1;
  return 2;
}
