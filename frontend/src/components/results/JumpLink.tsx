/**
 * An in-page link that moves focus to another part of the results without
 * touching the URL hash, which is reserved for the Selection (Requirement
 * 18.4). The target must accept focus (tabIndex -1).
 */
import type { MouseEvent, ReactNode } from "react";

import { FOCUS_RING, MIN_TARGET, cx } from "../ui/styles";

export interface JumpLinkProps {
  targetId: string;
  children: ReactNode;
  className?: string;
}

export function JumpLink({ targetId, children, className }: JumpLinkProps) {
  function jump(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    const target = document.getElementById(targetId);
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({ block: "start" });
  }
  return (
    <a
      href={`#${targetId}`}
      onClick={jump}
      className={cx("inline-flex items-center rounded-control text-ink underline-offset-4 hover:underline", MIN_TARGET, FOCUS_RING, className)}
    >
      {children}
    </a>
  );
}
