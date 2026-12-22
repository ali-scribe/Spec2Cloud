/**
 * A numbered result sheet (DESIGN-SYSTEM.md sections 2 and 11): surface panel,
 * decorative rule, 24 px padding, a header row with the mono identifier and
 * the plain-name h2, and optional actions on the right. The section is
 * labelled by its heading and can take focus for in-page jumps.
 */
import type { ReactNode } from "react";

import { sheetDomId, SHEETS, type SheetId } from "./sheets";
import { cx } from "../ui/styles";

export interface SheetProps {
  id: SheetId;
  children: ReactNode;
  actions?: ReactNode;
  busy?: boolean;
  /** Cost-chapter sheets drop the panel chrome for ruled rows and whitespace. */
  flat?: boolean;
  className?: string;
}

export function Sheet({ id, children, actions, busy, flat = false, className }: SheetProps) {
  const domId = sheetDomId(id);
  const name = SHEETS.find((s) => s.id === id)?.name ?? id;
  return (
    <section
      id={domId}
      aria-labelledby={`${domId}-heading`}
      aria-busy={busy || undefined}
      tabIndex={-1}
      data-sheet={id}
      className={cx(
        "focus:outline-none",
        flat ? "border-t border-rule pt-4 sm:pt-6" : "rounded-panel border border-rule bg-surface p-4 sm:p-6",
        className,
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={`${domId}-heading`} className="flex items-baseline gap-3 text-lg font-semibold">
          <span className="font-mono text-sm font-normal text-text-2">{id}</span>{" "}
          <span>{name}</span>
        </h3>
        {actions}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}
