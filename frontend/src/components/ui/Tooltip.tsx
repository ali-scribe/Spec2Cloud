/**
 * Tooltip (Requirement 9.8): opens immediately on focus and after 300 ms of
 * hover, closes with Esc, on blur and on pointer leave. Its text is always in
 * the DOM right after the trigger (visually hidden while closed) and linked by
 * aria-describedby, so it is never hover-only information.
 */
import {
  cloneElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

import { SHIFT_PX, enterKeyframes, play } from "../../lib/animate";
import { EASING, durationMs } from "../../lib/motion";
import { cx } from "./styles";

export const TOOLTIP_HOVER_DELAY_MS = 300;

export interface TooltipProps {
  content: string;
  /** One focusable element (a button, a link, a focusable segment). */
  children: ReactElement<{ "aria-describedby"?: string }>;
  /** Extra classes for the wrapper, for example "w-full" when the trigger must stretch. */
  className?: string;
}

export function Tooltip({ content, children, className }: TooltipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bubble = useRef<HTMLSpanElement>(null);

  // Opening fades from 0.6 and rises 4 px over `fast`; closing is instant. None under reduced motion.
  useLayoutEffect(() => {
    if (!open) return;
    const animation = play(bubble.current, enterKeyframes("y", -SHIFT_PX), { duration: durationMs("fast"), easing: EASING.out });
    return () => animation?.cancel();
  }, [open]);

  function clearTimer() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }

  useEffect(() => clearTimer, []);

  function onKeyDown(event: ReactKeyboardEvent) {
    if (event.key === "Escape" && open) {
      event.stopPropagation();
      clearTimer();
      setOpen(false);
    }
  }

  const existing = children.props["aria-describedby"];
  const trigger = cloneElement(children, { "aria-describedby": cx(existing, id) });

  return (
    <span
      className={cx("relative inline-flex", className)}
      onFocus={() => {
        clearTimer();
        setOpen(true);
      }}
      onBlur={() => {
        clearTimer();
        setOpen(false);
      }}
      onPointerEnter={() => {
        clearTimer();
        timer.current = setTimeout(() => setOpen(true), TOOLTIP_HOVER_DELAY_MS);
      }}
      onPointerLeave={() => {
        clearTimer();
        setOpen(false);
      }}
      onKeyDown={onKeyDown}
    >
      {trigger}
      <span
        ref={bubble}
        role="tooltip"
        id={id}
        data-open={open}
        className={cx(
          open
            ? "absolute top-full left-0 z-20 mt-2 w-max max-w-[280px] rounded-panel border border-rule bg-surface px-2 py-1 text-xs text-text shadow-float"
            : "sr-only",
        )}
      >
        {content}
      </span>
    </span>
  );
}