/**
 * Client-side hints that mirror backend limits. The server stays
 * authoritative: it rejects out-of-range values with 422.
 * Sources: spec2cloud/pricing.py (MIN_USERS, MAX_USERS), spec2cloud/schemas.py
 * (BASELINE_USERS), spec2cloud/settings.py (description limits).
 */

export const MIN_USERS = 100;
export const MAX_USERS = 100_000;
export const USERS_STEP = 100;
/** Usage in every audit is stated for this many monthly users. */
export const BASELINE_USERS = 5_000;

export const MIN_DESCRIPTION_CHARS = 15;
export const MAX_DESCRIPTION_CHARS = 4_000;

/** Debounce before repricing after the users value changes (Requirement 6.3). */
export const REPRICE_DEBOUNCE_MS = 400;

/** True for a whole number from 100 to 100,000 in steps of 100. */
export function isValidUsers(value: number): boolean {
  return (
    Number.isSafeInteger(value) &&
    value >= MIN_USERS &&
    value <= MAX_USERS &&
    value % USERS_STEP === 0
  );
}

export type DescriptionStatus = "too_short" | "ok" | "too_long";

/** Length check on the trimmed text, as the core does it. */
export function descriptionStatus(text: string): { status: DescriptionStatus; length: number } {
  const length = text.trim().length;
  if (length < MIN_DESCRIPTION_CHARS) return { status: "too_short", length };
  if (length > MAX_DESCRIPTION_CHARS) return { status: "too_long", length };
  return { status: "ok", length };
}
