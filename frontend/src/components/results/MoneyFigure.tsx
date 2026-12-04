/**
 * A money figure that changes only between API strings (Requirements 6.14,
 * 14.8). On a new value the old and the new string crossfade over the base
 * duration (180 ms); the DOM never holds any other string, so no
 * intermediate amount is ever shown. Under reduced motion the swap is
 * instant. The old copy is hidden from assistive technology; the planner's
 * live region announces the update once.
 */
import { useEffect, useRef, useState } from "react";

import { durationMs } from "../../lib/motion";
import { cx } from "../ui/styles";

export interface MoneyFigureProps {
  /** A formatted API value, for example "Rs. 1,896". */
  value: string;
  className?: string;
  /** Marks the figure for tests and styles, for example "pkr". */
  name?: string;
}

interface Frame {
  current: string;
  previous: string | null;
}

export function MoneyFigure({ value, className, name }: MoneyFigureProps) {
  const [frame, setFrame] = useState<Frame>({ current: value, previous: null });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const incoming = useRef<HTMLSpanElement>(null);
  const outgoing = useRef<HTMLSpanElement>(null);

  // A new value: keep the old one for the crossfade (instant under reduced motion).
  if (frame.current !== value) {
    setFrame({ current: value, previous: durationMs("base") > 0 ? frame.current : null });
  }

  useEffect(() => {
    if (frame.previous === null) return;
    const duration = durationMs("base");
    const options = { duration, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "forwards" as const };
    incoming.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], options);
    outgoing.current?.animate?.([{ opacity: 1 }, { opacity: 0 }], options);
    timer.current = setTimeout(() => setFrame((f) => ({ ...f, previous: null })), duration);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [frame]);

  return (
    <span className={cx("relative inline-grid", className)} data-figure={name}>
      <span ref={incoming} className="col-start-1 row-start-1" data-money="current">
        {frame.current}
      </span>
      {frame.previous !== null && (
        <span ref={outgoing} aria-hidden="true" className="col-start-1 row-start-1" data-money="previous">
          {frame.previous}
        </span>
      )}
    </span>
  );
}
