/**
 * Risk severity as words and a stable order. Semantic only: components map
 * `level` to theme tokens. Order matches spec2cloud/schemas.SEVERITY_ORDER.
 */
import type { Risk, Severity } from "../api/types";

/** Most severe first. */
export const SEVERITIES: readonly Severity[] = ["High", "Medium", "Low"];

const RANK: Readonly<Record<Severity, number>> = { High: 3, Medium: 2, Low: 1 };
const LEVEL: Readonly<Record<Severity, "high" | "medium" | "low">> = {
  High: "high",
  Medium: "medium",
  Low: "low",
};

export function isSeverity(value: string): value is Severity {
  return (SEVERITIES as readonly string[]).includes(value);
}

export interface SeverityInfo {
  /** The value exactly as received. */
  value: string;
  known: boolean;
  /** "high" | "medium" | "low", or "unknown" for a value outside the contract. */
  level: "high" | "medium" | "low" | "unknown";
  /** HIGH, MEDIUM, LOW, or UNKNOWN. Never colour alone. */
  word: string;
  /** "HIGH risk", as the Streamlit badge. */
  badge: string;
  /** 3, 2, 1; 0 for unknown, so unknown sorts last and never counts as highest. */
  rank: number;
}

/** An unexpected value stays visible as UNKNOWN; it is never mapped to a known level. */
export function describeSeverity(value: string): SeverityInfo {
  if (isSeverity(value)) {
    const word = value.toUpperCase();
    return { value, known: true, level: LEVEL[value], word, badge: `${word} risk`, rank: RANK[value] };
  }
  return { value, known: false, level: "unknown", word: "UNKNOWN", badge: "UNKNOWN risk", rank: 0 };
}

/** Positive when `a` is less severe than `b`, for most-severe-first sorting. */
export function compareSeverity(a: string, b: string): number {
  return describeSeverity(b).rank - describeSeverity(a).rank;
}

/** A new array, most severe first; equal severities keep their API order. */
export function sortRisksBySeverity(risks: readonly Risk[]): Risk[] {
  return [...risks].sort((a, b) => compareSeverity(a.severity, b.severity));
}

/** The highest known severity, or null for no risks (or only unknown values). */
export function highestSeverity(risks: readonly Risk[]): Severity | null {
  let best: Severity | null = null;
  for (const risk of risks) {
    if (!isSeverity(risk.severity)) continue;
    if (best === null || RANK[risk.severity] > RANK[best]) best = risk.severity;
  }
  return best;
}
