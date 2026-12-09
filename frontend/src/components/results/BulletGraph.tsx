/**
 * Baseline comparison for S-01 (Requirement 19; DESIGN-SYSTEM.md 8.4).
 *
 * Shows the current and the 5,000-user baseline known monthly costs, both
 * exactly as the API returned them (net_known_pkr), as one bar and a 2 px
 * tick on a drawing scale from 0 to the larger value. The scale is drawing
 * only and is never printed.
 *
 * Below the graph it shows the delta text from compareToBaseline() ("+Rs. N
 * vs 5,000-user baseline", "−Rs. N …" or "no change …"), the single delta
 * subtraction Requirements 6.6 and 10.4 allow. No percentage is computed or
 * shown (Requirement 19.3). compareToBaseline() is the only source of the
 * direction, so the words, the delta and data-direction always agree. An
 * increase is neutral ink with a plus sign, never green (19.7).
 */
import { useLayoutEffect, useRef } from "react";

import type { CostResult } from "../../api";
import type { BaselineState } from "../../hooks/useBaseline";
import { cancelAll, flipFrom } from "../../lib/animate";
import { compareToBaseline } from "../../lib/comparison";
import { formatPkr, formatUsers } from "../../lib/format";

export const AT_BASELINE_TEXT = "This is the 5,000-user baseline";
export const FETCHING_BASELINE_TEXT = "Fetching the 5,000-user baseline...";
export const BASELINE_UNAVAILABLE_TEXT = "The 5,000-user baseline could not be loaded, so no comparison is shown.";
export const RATE_MISMATCH_TEXT =
  "The exchange rate changed between the two results, so they are not compared. Recalculate to compare.";

export const DIRECTION_TEXT = {
  increase: "Above the 5,000-user baseline",
  decrease: "Below the 5,000-user baseline",
  unchanged: "Same as the 5,000-user baseline",
} as const;

export interface BulletGraphProps {
  current: CostResult;
  baseline: BaselineState;
}

/** Drawing scales (Requirement 19.2): the bar and the tick as fractions of the larger API value. Never printed. */
function drawingScales(now: number, ref: number): { bar: number; tick: number } {
  const max = Math.max(now, ref);
  return { bar: max > 0 ? now / max : 0, tick: max > 0 ? ref / max : 0 };
}

export function BulletGraph({ current, baseline }: BulletGraphProps) {
  const comparison = compareToBaseline(current, baseline.status === "ready" ? baseline.baseline : null);
  const base = baseline.status === "ready" ? baseline.baseline : null;
  const scales = comparison.state === "compared" && base ? drawingScales(current.summary.net_known_pkr, base.summary.net_known_pkr) : null;

  // When the API values change, the bar rescales with scaleX from the left and the tick moves with
  // translateX from its old position, over `slow`. Not on first render; money text never animates.
  const track = useRef<HTMLDivElement>(null);
  const barEl = useRef<HTMLDivElement>(null);
  const tickEl = useRef<HTMLDivElement>(null);
  const previous = useRef<{ bar: number; tick: number } | null>(null);
  const bar = scales?.bar ?? null;
  const tick = scales?.tick ?? null;
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = bar === null || tick === null ? null : { bar, tick };
    if (!before || bar === null || tick === null) return;
    const width = track.current?.getBoundingClientRect().width ?? 0;
    const running = [
      flipFrom(barEl.current, { left: 0, width: before.bar * width }, { left: 0, width: bar * width }, false),
      flipFrom(tickEl.current, { left: before.tick * width, width: 2 }, { left: tick * width, width: 2 }, true),
    ];
    return () => cancelAll(running);
  }, [bar, tick]);

  if (comparison.state === "at_baseline") {
    return (
      <p className="mt-3 text-sm text-text-2" data-baseline="at_baseline">
        {AT_BASELINE_TEXT}
      </p>
    );
  }
  if (comparison.state === "unavailable") {
    const text =
      comparison.reason === "rate_mismatch"
        ? RATE_MISMATCH_TEXT
        : baseline.status === "loading"
          ? FETCHING_BASELINE_TEXT
          : BASELINE_UNAVAILABLE_TEXT;
    return (
      <p className="mt-3 text-sm text-text-2" data-baseline={comparison.reason} aria-busy={baseline.status === "loading" || undefined}>
        {text}
      </p>
    );
  }

  if (!base || !scales) return null;
  const now = current.summary.net_known_pkr;
  const ref = base.summary.net_known_pkr;
  // Drawing only (Requirement 19.2); neither ratio is printed.
  const barScale = scales.bar;
  const tickScale = scales.tick;
  const { direction } = comparison;

  return (
    <figure className="mt-3" data-baseline="compared" data-direction={direction}>
      <figcaption className="text-sm font-semibold">{DIRECTION_TEXT[direction]}</figcaption>
      <div ref={track} className="relative mt-2 h-4 w-full rounded-control bg-surface-2" aria-hidden="true">
        <div ref={barEl} className="h-4 origin-left rounded-control bg-chart-known" style={{ width: `${barScale * 100}%` }} data-bar="" />
        <div ref={tickEl} className="absolute top-[-4px] h-6 w-0.5 origin-left bg-chart-baseline" style={{ left: `calc(${tickScale * 100}% - 1px)` }} data-tick="" />
      </div>
      <dl className="mt-2 grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-text-2">At {formatUsers(current.summary.users)} users (bar)</dt>
          <dd className="font-mono tabular-nums">{formatPkr(now)}</dd>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-text-2">At 5,000 users, baseline (tick)</dt>
          <dd className="font-mono tabular-nums">{formatPkr(ref)}</dd>
        </div>
      </dl>
      <p className="mt-2 font-mono text-sm tabular-nums text-text" data-delta="">
        {comparison.text}
      </p>
      {comparison.partialNote && <p className="mt-2 text-sm text-text">{comparison.partialNote}</p>}
    </figure>
  );
}
