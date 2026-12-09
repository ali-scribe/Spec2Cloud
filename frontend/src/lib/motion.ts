/**
 * Motion tokens (docs/design/DESIGN-SYSTEM.md section 9.2), mirrored from
 * src/styles/index.css for code that needs JavaScript timing (Web Animations
 * API, View Transitions). motion.test.ts checks both stay equal.
 *
 * Bands: micro 100-180 ms, functional 180-300 ms, expressive about
 * 300-500 ms per element, one-shot. Under reduced motion every duration is 0.
 */

export const DURATION_MS = {
  instant: 0,
  fast: 120,
  base: 180,
  slow: 260,
  expressive: 300,
  travel: 400,
  draw: 450,
} as const;

export type DurationToken = keyof typeof DURATION_MS;
export type MotionBand = "micro" | "functional" | "expressive";

/** Which band each duration token belongs to (instant is the reduced-motion value). */
export const DURATION_BAND: Readonly<Record<Exclude<DurationToken, "instant">, MotionBand>> = {
  fast: "micro",
  base: "functional",
  slow: "functional",
  expressive: "expressive",
  travel: "expressive",
  draw: "expressive",
};

/** Inclusive limits of each band, in ms. */
export const BAND_LIMITS: Readonly<Record<MotionBand, readonly [number, number]>> = {
  micro: [100, 180],
  functional: [180, 300],
  expressive: [300, 500],
};

/**
 * One cycle of the indeterminate progress line (DESIGN-SYSTEM.md 9.2). This is
 * not an entrance or exit duration and sits outside the three bands: it is
 * the only motion allowed to repeat, and only while a request is pending.
 * Under reduced motion the line does not move at all.
 */
export const PROGRESS_CYCLE_MS = 1200;

export const STAGGER_MS = 40;
export const STAGGER_MAX_ITEMS = 6;
export const EXPRESSIVE_STAGGER_MS = 120;

export const EASING = {
  standard: "cubic-bezier(0.2, 0, 0, 1)",
  out: "cubic-bezier(0.16, 1, 0.3, 1)",
  in: "cubic-bezier(0.4, 0, 1, 1)",
} as const;

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** True when the user asked for reduced motion. False where matchMedia is missing. */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/** The duration to use for a token: 0 under reduced motion. */
export function durationMs(token: DurationToken, reduced: boolean = prefersReducedMotion()): number {
  return reduced ? 0 : DURATION_MS[token];
}