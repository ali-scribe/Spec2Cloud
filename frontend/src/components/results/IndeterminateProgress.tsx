/**
 * Indeterminate progress line (Requirement 14.6, 14.7; DESIGN-SYSTEM.md 9.3).
 * Render it only while a request runs: the sweep (scaleX 0 to 1 from the
 * left, then a fade, 1,200 ms per cycle) starts on mount and is cancelled on
 * unmount, so it stops the moment the request settles. It has no value, so
 * no percentage is ever invented. Under reduced motion it is a static
 * segment; the surrounding text says what is happening.
 */
import { useEffect, useRef } from "react";

import { PROGRESS_STATIC_SCALE, startProgress } from "../../lib/animate";
import { cx } from "../ui/styles";

export interface IndeterminateProgressProps {
  label: string;
  className?: string;
}

export function IndeterminateProgress({ label, className }: IndeterminateProgressProps) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const animation = startProgress(bar.current);
    return () => animation?.cancel();
  }, []);
  return (
    <div role="progressbar" aria-label={label} className={cx("h-1 w-full overflow-hidden", className)} data-progress="indeterminate">
      <div ref={bar} className="h-full w-full origin-left bg-ink" style={{ transform: `scaleX(${PROGRESS_STATIC_SCALE})` }} data-progress-bar="" />
    </div>
  );
}
