/**
 * The change against the 5,000-user baseline (Requirements 6.6, 10.4, 19.3; D3).
 *
 * Both totals come from the API: the current CostResult and a baseline
 * CostResult the caller already holds (the Audit_Result requested at 5,000,
 * or one POST /api/costs at 5,000). This module never calls the API and
 * never scales a cost by users. Its only arithmetic is the single delta
 * subtraction that Requirement 10.4 allows: it subtracts two server totals,
 * rounds half-even like app.py (round()), and labels the result. It computes
 * no percentage, share or ratio (Requirement 19.3).
 */
import type { CostResult } from "../api/types";
import { formatPkr, roundHalfEven } from "./format";
import { BASELINE_USERS } from "./limits";

export const BASELINE_SUFFIX = "vs 5,000-user baseline";
export const NO_CHANGE_TEXT = `no change ${BASELINE_SUFFIX}`;
export const PARTIAL_COMPARISON_NOTE =
  "Compares known costs only. Services without a verified price are not included.";
const MINUS = "\u2212";

export type ComparisonDirection = "increase" | "decrease" | "unchanged";

export type ComparisonUnavailableReason =
  | "missing_current"
  | "missing_baseline"
  /** The baseline result is not for 5,000 users. */
  | "baseline_not_baseline_users"
  /** The two results use different exchange rates, so their PKR totals are not comparable. */
  | "rate_mismatch";

export interface ComparisonUnavailable {
  state: "unavailable";
  reason: ComparisonUnavailableReason;
}

/** The current result is the baseline itself; Streamlit shows no delta. */
export interface ComparisonAtBaseline {
  state: "at_baseline";
}

export interface ComparisonCompared {
  state: "compared";
  currentUsers: number;
  baselineUsers: number;
  /** From the rounded difference, so it always agrees with `text`. */
  direction: ComparisonDirection;
  /** Current minus baseline net_known_pkr, rounded half-even to whole rupees. */
  differencePkr: number;
  /** "+Rs. 1,896 vs 5,000-user baseline", "−Rs. 12 …" or "no change …". */
  text: string;
  /** True when either result has unknown prices: only known costs are compared. */
  partial: boolean;
  partialNote: string | null;
}

export type Comparison = ComparisonUnavailable | ComparisonAtBaseline | ComparisonCompared;

export function compareToBaseline(
  current: CostResult | null | undefined,
  baseline: CostResult | null | undefined,
): Comparison {
  if (!current) return { state: "unavailable", reason: "missing_current" };
  if (current.summary.users === BASELINE_USERS) return { state: "at_baseline" };
  if (!baseline) return { state: "unavailable", reason: "missing_baseline" };
  if (baseline.summary.users !== BASELINE_USERS) {
    return { state: "unavailable", reason: "baseline_not_baseline_users" };
  }
  if (current.summary.rate_pkr !== baseline.summary.rate_pkr) {
    return { state: "unavailable", reason: "rate_mismatch" };
  }

  const now = current.summary.net_known_pkr;
  const base = baseline.summary.net_known_pkr;
  const differencePkr = roundHalfEven(now - base);
  const direction: ComparisonDirection =
    differencePkr > 0 ? "increase" : differencePkr < 0 ? "decrease" : "unchanged";
  const text =
    direction === "unchanged"
      ? NO_CHANGE_TEXT
      : `${direction === "increase" ? "+" : MINUS}${formatPkr(Math.abs(differencePkr))} ${BASELINE_SUFFIX}`;
  const partial = current.summary.has_unknown || baseline.summary.has_unknown;

  return {
    state: "compared",
    currentUsers: current.summary.users,
    baselineUsers: baseline.summary.users,
    direction,
    differencePkr,
    text,
    partial,
    partialNote: partial ? PARTIAL_COMPARISON_NOTE : null,
  };
}
