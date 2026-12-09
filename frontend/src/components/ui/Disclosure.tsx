/**
 * Expandable section: a disclosure button with a chevron, heading text and an
 * optional count (DESIGN-SYSTEM.md section 11). Native button semantics give
 * Enter and Space; aria-expanded and aria-controls describe the state.
 * Motion: opening fades 0.6 to 1 and moves 4 px into place over `base`;
 * closing keeps the content (inert) until its short fade ends. Instant under
 * reduced motion. aria-expanded always follows the state at once.
 */
import { useId, useRef, useState, type ReactNode } from "react";

import { SHIFT_PX, enterKeyframes, exitKeyframes, useEnterExit, type EnterExitMotion } from "../../lib/animate";
import { formatQuantity } from "../../lib/format";
import { Icon } from "./Icon";
import { FOCUS_RING, MIN_TARGET, cx } from "./styles";

export interface DisclosureProps {
  title: string;
  children: ReactNode;
  count?: number;
  defaultOpen?: boolean;
  /** Controlled state, when the parent owns it. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** Opening fades 0.6 to 1 and settles 4 px; closing fades out first. No height animation. */
const MOTION: EnterExitMotion = {
  enter: enterKeyframes("y", -SHIFT_PX),
  exit: exitKeyframes("y", -SHIFT_PX),
  enterToken: "base",
  exitToken: "base",
};

export function Disclosure({ title, children, count, defaultOpen = false, open, onOpenChange }: DisclosureProps) {
  const id = useId();
  const [internal, setInternal] = useState(defaultOpen);
  const isOpen = open ?? internal;
  const panel = useRef<HTMLDivElement>(null);
  const { present, closing } = useEnterExit(isOpen, panel, MOTION);

  function toggle() {
    const next = !isOpen;
    if (open === undefined) setInternal(next);
    onOpenChange?.(next);
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={toggle}
        className={cx("inline-flex items-center gap-2 rounded-control py-1 text-left text-sm font-semibold", MIN_TARGET, FOCUS_RING)}
      >
        <Icon name={isOpen ? "chevron-down" : "chevron-right"} />
        <span>{title}</span>
        {count !== undefined && " "}
        {count !== undefined && <span className="font-mono font-normal tabular-nums text-text-2">{formatQuantity(count)}</span>}
      </button>
      <div id={id} ref={panel} hidden={!present} inert={closing || undefined} className="pt-2">
        {children}
      </div>
    </div>
  );
}