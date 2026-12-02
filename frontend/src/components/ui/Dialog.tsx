/**
 * Modal dialog built on the native <dialog> element (DESIGN-SYSTEM.md section
 * 11). Only for confirmations that cannot be inline; none is planned in the
 * MVP. Focus stays inside while it is open (Tab wraps), Esc closes it, and
 * focus returns to the element that opened it.
 */
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";

import { FOCUS_RING, cx } from "./styles";

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function Dialog({ open, onClose, title, children }: DialogProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const node = dialog.current;
    if (!open || !node) return;
    const returnTo = document.activeElement;
    if (typeof node.showModal === "function" && !node.open) node.showModal();
    else node.setAttribute("open", "");
    heading.current?.focus();
    return () => {
      if (typeof node.close === "function" && node.open) node.close();
      else node.removeAttribute("open");
      if (returnTo instanceof HTMLElement) returnTo.focus();
    };
  }, [open]);

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== "Tab" || !dialog.current) return;
    const items = Array.from(dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && (document.activeElement === first || document.activeElement === heading.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  if (!open) return null;
  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      onKeyDown={onKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto w-[560px] max-w-[90vw] rounded-panel border border-rule bg-surface p-6 text-text shadow-float backdrop:bg-page/80"
    >
      <h2 id={id} ref={heading} tabIndex={-1} className={cx("text-lg font-semibold", FOCUS_RING)}>
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </dialog>
  );
}