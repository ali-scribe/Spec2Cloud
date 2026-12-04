/**
 * Results workspace (Requirements 4.1-4.14, 15.1-15.14; DESIGN-SYSTEM.md 6.2):
 * the title block, the API notices, an optional slot (the error note when a
 * request failed), then sheets S-01 to S-06 in the order of 4.13. One
 * buildAuditView call prepares every string; no component computes money.
 */
import { memo, useMemo, type ReactNode } from "react";

import type { AuditResponse, CostResult, Risk } from "../../api";
import { buildAuditView, type AuditView } from "../../lib/audit";
import { SheetArchitecture } from "./SheetArchitecture";
import { SheetFreePath } from "./SheetFreePath";
import { SheetHiddenCosts } from "./SheetHiddenCosts";
import { SheetLineItems } from "./SheetLineItems";
import { SheetRisks } from "./SheetRisks";
import { SheetSummary } from "./SheetSummary";
import { TitleBlock } from "./TitleBlock";

export interface ResultsWorkspaceProps {
  result: AuditResponse;
  /** The CostResult to show; defaults to the audit's own costs. */
  costs?: CostResult;
  revision: number;
  priceListDate: string | null;
  stale?: boolean;
  loading?: boolean;
  /** Rendered between the title block and S-01 (the error note). */
  beforeSheets?: ReactNode;
}

export function ResultsWorkspace({
  result,
  costs,
  revision,
  priceListDate,
  stale = false,
  loading = false,
  beforeSheets,
}: ResultsWorkspaceProps) {
  const shownCosts = costs ?? result.costs;
  // Rebuilt only when the result or its costs change, not on every planner keystroke.
  const view = useMemo(() => buildAuditView(result, shownCosts), [result, shownCosts]);
  return (
    <div className="flex flex-col gap-4" data-results-workspace="">
      <TitleBlock
        variant="result"
        result={result}
        costs={costs}
        revision={revision}
        priceListDate={priceListDate}
        stale={stale}
        loading={loading}
      />
      {view.attribution.notices.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label="Notices">
          {view.attribution.notices.map((notice, index) => (
            <li key={`${notice}-${index}`} className="border-l-2 border-warn bg-surface py-2 pl-3 pr-3 text-sm text-text" data-notice="">
              <span className="font-semibold">Notice: </span>
              {notice}
            </li>
          ))}
        </ul>
      )}
      {beforeSheets}
      <Sheets view={view} risks={result.audit.risks} loading={loading} />
    </div>
  );
}

/** The six sheets. Memoised: their props change only with a new result, costs or loading state. */
const Sheets = memo(function Sheets({ view, risks, loading }: { view: AuditView; risks: readonly Risk[]; loading: boolean }) {
  return (
    <>
      <SheetSummary view={view} busy={loading} />
      <SheetLineItems costs={view.costs} busy={loading} />
      <SheetArchitecture summary={view.projectSummary} components={view.components} diagram={view.diagram} />
      <SheetFreePath steps={view.freeTierPath} />
      <SheetRisks risks={risks} />
      <SheetHiddenCosts traps={view.traps} />
    </>
  );
});
