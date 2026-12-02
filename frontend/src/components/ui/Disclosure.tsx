/**
 * Expandable section: a disclosure button with a chevron, heading text and an
 * optional count (DESIGN-SYSTEM.md section 11). Native button semantics give
 * Enter and Space; aria-expanded and aria-controls describe the state.
 */
import { useId, useState, type ReactNode } from "react";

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

export function Disclosure({ title, children, count, defaultOpen = false, open, onOpenChange }: DisclosureProps) {
  const id = useId();
  const [internal, setInternal] = useState(defaultOpen);
  const isOpen = open ?? internal;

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
      <div id={id} hidden={!isOpen} className="pt-2">
        {children}
      </div>
    </div>
  );
}