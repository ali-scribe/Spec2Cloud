/**
 * Pure number formatting with a fixed locale (en-US), so output never depends
 * on the browser's locale. Rounding is half-even on the exact value, which is
 * what Python's f"{v:,.0f}" and f"{v:.2f}" do, so figures match Streamlit and
 * cloud-audit.md. No prices, rates or conversions are computed here.
 *
 * Every formatter returns "unknown" for null, undefined, NaN or Infinity:
 * a missing value is never shown as 0.
 */

export const LOCALE = "en-US";
export const UNKNOWN = "unknown";

type Maybe = number | null | undefined;

function isFiniteNumber(value: Maybe): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

const whole = new Intl.NumberFormat(LOCALE, {
  maximumFractionDigits: 0,
  roundingMode: "halfEven",
  signDisplay: "negative", // never "-0"
});

const usd2 = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  roundingMode: "halfEven",
  signDisplay: "negative",
});

const usd4 = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
  roundingMode: "halfEven",
  useGrouping: false,
});

const rate2 = usd2;

const compact = new Intl.NumberFormat(LOCALE, {
  notation: "compact",
  compactDisplay: "short",
  maximumFractionDigits: 1,
  roundingMode: "halfEven",
});

function decimalFormat(maxFractionDigits: number): Intl.NumberFormat {
  return new Intl.NumberFormat(LOCALE, {
    maximumFractionDigits: maxFractionDigits,
    roundingMode: "halfEven",
    signDisplay: "negative",
  });
}

/**
 * `value` rounded half-even to `digits` decimals, as an exact decimal string.
 *
 * Python rounds the exact binary value (f"{2.675:.2f}" is "2.67", because the
 * double is 2.67499…), but Intl rounds the shortest decimal form ("2.675" →
 * "2.68"). So the exact expansion from toFixed(100) is rounded here first, and
 * Intl only adds grouping. Assumes |value| < 1e21 (toFixed's limit).
 */
export function exactRound(value: number, digits: number): `${number}` {
  const negative = value < 0;
  const exact = Math.abs(value).toFixed(100);
  const [intPart = "0", fracPart = ""] = exact.split(".");
  const kept = fracPart.slice(0, digits);
  const rest = fracPart.slice(digits);
  const first = rest.charCodeAt(0) - 48;
  const tail = rest.slice(1);
  let digitsStr = intPart + kept;
  const lastKept = Number(digitsStr.slice(-1));
  const roundUp = first > 5 || (first === 5 && (/[1-9]/.test(tail) || lastKept % 2 === 1));
  if (roundUp) {
    digitsStr = (BigInt(digitsStr) + 1n).toString().padStart(digitsStr.length, "0");
  }
  const intDigits = digits === 0 ? digitsStr : digitsStr.slice(0, -digits) || "0";
  const fracDigits = digits === 0 ? "" : digitsStr.slice(-digits);
  const body = digits === 0 ? intDigits : `${intDigits}.${fracDigits}`;
  const isZero = !/[1-9]/.test(body);
  const result = negative && !isZero ? `-${body}` : body;
  // Built only from digits, an optional "-" and one ".", so it is a numeric string.
  return result as `${number}`;
}

/** Round half to even, like Python's round(x). Returns 0, never -0. */
export function roundHalfEven(value: number): number {
  if (!Number.isFinite(value)) return value;
  const floor = Math.floor(value);
  const fraction = value - floor; // exact for doubles
  let result: number;
  if (fraction > 0.5) result = floor + 1;
  else if (fraction < 0.5) result = floor;
  else result = floor % 2 === 0 ? floor : floor + 1;
  return result === 0 ? 0 : result;
}

/** "Rs. 12,345". Mirrors app.py rs(): f"Rs. {v:,.0f}". */
export function formatPkr(value: Maybe): string {
  return isFiniteNumber(value) ? `Rs. ${whole.format(exactRound(value, 0))}` : UNKNOWN;
}

/**
 * "$1,234.50", or "$0.0042" for 0 < v < 0.01. Mirrors export.fmt_usd exactly,
 * including Python's "$-1.50" for a negative value (the API never sends one).
 */
export function formatUsd(value: Maybe): string {
  if (!isFiniteNumber(value)) return UNKNOWN;
  if (value > 0 && value < 0.01) return `$${usd4.format(exactRound(value, 4))}`;
  return `$${usd2.format(exactRound(value, 2))}`;
}

/** Whole number with grouping, like f"{v:,.0f}": monthly quantities and user counts. */
export function formatQuantity(value: Maybe): string {
  return isFiniteNumber(value) ? whole.format(exactRound(value, 0)) : UNKNOWN;
}

/** User counts are exact, so they are never compacted. */
export function formatUsers(value: Maybe): string {
  return formatQuantity(value);
}

/** Grouped decimal with at most `maxFractionDigits` digits; trailing zeros dropped (0.1 + 0.2 → "0.3"). */
export function formatDecimal(value: Maybe, maxFractionDigits = 2): string {
  return isFiniteNumber(value) ? decimalFormat(maxFractionDigits).format(exactRound(value, maxFractionDigits)) : UNKNOWN;
}

/**
 * A percentage given in percentage points (12.5 → "12.5%"). With `signed`,
 * a non-zero value gets "+" or "−" (U+2212); a value that rounds to zero has no sign.
 */
export function formatPercent(value: Maybe, fractionDigits = 1, signed = false): string {
  if (!isFiniteNumber(value)) return UNKNOWN;
  const fmt = new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
    roundingMode: "halfEven",
    signDisplay: signed ? "exceptZero" : "negative",
  });
  return `${fmt.format(exactRound(value, fractionDigits)).replace("-", "\u2212")}%`;
}

/**
 * Short form for large, approximate quantities (1,000 → "1K", 1,500,000 →
 * "1.5M"). Never use it for money, user counts or anything that must be exact.
 */
export function formatCompact(value: Maybe): string {
  return isFiniteNumber(value) ? compact.format(value) : UNKNOWN;
}

/** "278.00 PKR/USD", like app.py f"{rate:,.2f} PKR/USD". The rate always comes from the API. */
export function formatRate(rate: Maybe): string {
  return isFiniteNumber(rate) ? `${rate2.format(exactRound(rate, 2))} PKR/USD` : UNKNOWN;
}
