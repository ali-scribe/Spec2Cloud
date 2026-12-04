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
  useRef,
  useState,
  type ReactElement,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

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