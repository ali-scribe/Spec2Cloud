/**
 * Drawer (DESIGN-SYSTEM.md section 11): a side panel for the component detail
 * on small screens. Not modal and does not trap the keyboard; Esc or the close
 * button closes it and focus returns to the element that opened it.
 * Motion: enters over `slow` (opacity from 0.6, 8 px from the right) and
 * exits in about 180 ms while inert; instant under reduced motion.
 */
import { useEffect, useId, useRef, type ReactNode } from "react";

import { DRAWER_SHIFT_PX, enterKeyframes, exitKeyframes, useEnterExit, type EnterExitMotion } from "../../lib/animate";
import { Icon } from "./Icon";
import { FOCUS_RING, MIN_TARGET, cx } from "./styles";

/** Enters over `slow` (fade from 0.6 and 8 px from the right); exits in about 180 ms, inert meanwhile. */
const MOTION: EnterExitMotion = {
  enter: enterKeyframes("x", DRAWER_SHIFT_PX),
  exit: exitKeyframes("x", DRAWER_SHIFT_PX),
  enterToken: "slow",
  exitToken: "slow",
};

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

export function Drawer({ open, onClose, title, children }: DrawerProps) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const returnTo = useRef<Element | null>(null);
  const panel = useRef<HTMLElement>(null);
  const { present, closing } = useEnterExit(open, panel, MOTION);

  useEffect(() => {
    if (!open) return;
    returnTo.current = document.activeElement;
    heading.current?.focus();
    return () => {
      const target = returnTo.current;
      if (target instanceof HTMLElement) target.focus();
    };
  }, [open]);

  if (!present) return null;
  return (
    <aside
      ref={panel}
      // While it animates out it can no longer be used, and focus has already returned.
      inert={closing || undefined}
      role="dialog"
      aria-modal="false"
      aria-labelledby={id}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !closing) {
          event.stopPropagation();
          onClose();
        }
      }}
      className="fixed inset-y-0 right-0 z-30 w-full overflow-y-auto border-l border-rule bg-surface p-6 shadow-float md:w-[400px]"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={id} ref={heading} tabIndex={-1} className={cx("text-lg font-semibold", FOCUS_RING)}>
          {title}
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className={cx("inline-flex items-center justify-center rounded-control text-text-2 hover:text-text", MIN_TARGET, FOCUS_RING)}
        >
          <Icon name="close" />
        </button>
      </div>
      <div className="mt-4">{children}</div>
    </aside>
  );
}