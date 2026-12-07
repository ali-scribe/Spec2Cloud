/**
 * S-05 Watch out for (Requirements 4.10, 4.14, 15.12; DESIGN-SYSTEM.md 8.7):
 * the audit's risk notes, each with its severity marker and word, title,
 * explanation and a monospace "Fix:" line. API order by default; "Sort by
 * severity" uses the existing sortRisksBySeverity helper.
 *
 * `variant="preview"` (landing Sample_Preview) renders the same list and
 * toggle without the S-05 sheet frame and heading.
 */
import { useState } from "react";

import type { Risk } from "../../api";
import { riskView } from "../../lib/audit";
import { sortRisksBySeverity } from "../../lib/severity";
import { SeverityMarker } from "../ui/SeverityMarker";
import { FOCUS_RING, MIN_TARGET, cx } from "../ui/styles";
import { Sheet } from "./Sheet";

export const SORT_LABEL = "Sort by severity";

export function SheetRisks({ risks, variant = "sheet" }: { risks: readonly Risk[]; variant?: "sheet" | "preview" }) {
  const [sorted, setSorted] = useState(false);
  const shown = (sorted ? sortRisksBySeverity(risks) : [...risks]).map(riskView);
  const toggle = (
    <button
      type="button"
      aria-pressed={sorted}
      onClick={() => setSorted((v) => !v)}
      className={cx(
        "inline-flex h-8 items-center rounded-control border px-3 text-sm",
        sorted ? "border-ink bg-selected text-text" : "border-control text-text hover:bg-hover",
        MIN_TARGET,
        FOCUS_RING,
      )}
    >
      {SORT_LABEL}
    </button>
  );
  const list = (
      <ol className="flex flex-col gap-4">
        {shown.map((risk, index) => (
          <li key={`${risk.title}-${index}`} className="border-l-2 border-rule pl-4" data-risk-severity={risk.severity.level}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-mono text-sm text-text-2">{index + 1}</span>
              <SeverityMarker severity={risk.severity.value} className="text-sm font-semibold" />
            </div>
            <h3 className="mt-1 font-semibold">{risk.title}</h3>
            <p className="mt-1 max-w-prose text-sm text-text">{risk.explanation}</p>
            <p className="mt-2 max-w-prose font-mono text-sm text-text" data-fix="">
              {risk.fix}
            </p>
          </li>
        ))}
      </ol>
  );
  if (variant === "preview") {
    return (
      <div className="flex flex-col gap-3" data-risks-preview="">
        <div className="flex justify-end">{toggle}</div>
        {list}
      </div>
    );
  }
  return (
    <Sheet id="S-05" actions={toggle}>
      {list}
    </Sheet>
  );
}
