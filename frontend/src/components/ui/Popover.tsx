/**
 * Info popover (Requirement 15.10): a button opens a non-modal panel that
 * names where a figure comes from. Focus moves into the panel; Esc or an
 * outside click closes it and returns focus to the button. It never traps the
 * keyboard: Tab simply moves on.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { SHIFT_PX, enterKeyframes, exitKeyframes, useEnterExit, type EnterExitMotion } from "../../lib/animate";
import { Icon } from "./Icon";
import { FOCUS_RING, MIN_TARGET, cx } from "./styles";

/** Enters over `fast` (fade from 0.6 and a 4 px rise); exits in about 100 ms, kept inert until then. */
const MOTION: EnterExitMotion = {
  enter: enterKeyframes("y", -SHIFT_PX),
  exit: exitKeyframes("y", -SHIFT_PX),
  enterToken: "fast",
  exitToken: "fast",
};

export interface PopoverProps {
  /** Accessible name of the opener, for example "About the known monthly cost". */
  label: string;
  title: string;
  children: ReactNode;
}

export function Popover({ label, title, children }: PopoverProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLSpanElement>(null);
  const { present, closing } = useEnterExit(open, panel, MOTION);

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    function onPointerDown(event: PointerEvent) {
      if (root.current && event.target instanceof Node && !root.current.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function close() {
    setOpen(false);
    opener.current?.focus();
  }

  return (
    <span ref={root} className="relative inline-flex">
      <button
        ref={opener}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => (open ? close() : setOpen(true))}
        className={cx("inline-flex items-center justify-center rounded-control text-text-2 hover:text-text", MIN_TARGET, FOCUS_RING)}
      >
        <Icon name="info" />
      </button>
      {present && (
        <div
          ref={panel}
          inert={closing || undefined}
          id={id}
          role="dialog"
          aria-modal="false"
          aria-labelledby={`${id}-title`}
          tabIndex={-1}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !closing) {
              event.stopPropagation();
              close();
            }
          }}
          className={cx(
            "absolute top-full left-0 z-20 mt-2 w-[320px] max-w-[90vw] rounded-panel border border-rule bg-surface p-3 text-sm text-text shadow-float",
            FOCUS_RING,
          )}
        >
          <p id={`${id}-title`} className="font-semibold">
            {title}
          </p>
          <div className="mt-1 text-text-2">{children}</div>
        </div>
      )}
    </span>
  );
}