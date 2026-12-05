/**
 * Results workspace (Requirements 4.1-4.14, 6.5, 6.8-6.12, 15.1-15.14;
 * DESIGN-SYSTEM.md 6.2, 8.6): the title block, the API notices, an optional
 * slot (the error note when a request failed), the reprice note, then sheets
 * S-01 to S-06 in the order of 4.13. One buildAuditView call prepares every
 * string from the shown CostResult; no component computes money.
 */
import { memo, useMemo, useState, type ReactNode } from "react";

import type { AuditResponse, Component, CostResult, Diagram, FreeTierStep, Risk, UsageItem } from "../../api";
import type { BaselineState } from "../../hooks/useBaseline";
import type { RepriceStatus } from "../../hooks/useReprice";
import { buildAuditView, type AuditView } from "../../lib/audit";
import { formatUsers } from "../../lib/format";
import { Button } from "../ui/Button";
import { SheetArchitecture } from "./SheetArchitecture";
import { SheetFreePath } from "./SheetFreePath";
import { SheetHiddenCosts } from "./SheetHiddenCosts";
import { SheetLineItems } from "./SheetLineItems";
import { SheetRisks } from "./SheetRisks";
import { SheetSummary } from "./SheetSummary";
import { TitleBlock } from "./TitleBlock";

export interface RepriceView {
  status: RepriceStatus;
  shownUsers: number;
  targetUsers: number;
  errorMessage: string | null;
  retry: () => void;
}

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
  reprice?: RepriceView;
  baseline?: BaselineState;
}

export function pendingText(shown: number, target: number): string {
  return `Showing ${formatUsers(shown)} users. Will recalculate for ${formatUsers(target)}.`;
}
export function recalculatingText(target: number): string {
  return `Recalculating for ${formatUsers(target)} users...`;
}
export function failedText(shown: number, message: string): string {
  return `Still showing ${formatUsers(shown)} users. The recalculation failed: ${message}`;
}

function RepriceNote({ reprice }: { reprice: RepriceView }) {
  if (reprice.status === "pending") {
    return (
      <p className="border-l-2 border-ink bg-surface py-2 pl-3 pr-3 text-sm text-text" data-reprice="pending">
        {pendingText(reprice.shownUsers, reprice.targetUsers)}
      </p>
    );
  }
  if (reprice.status === "recalculating") {
    return (
      <div className="border-l-2 border-ink bg-surface py-2 pl-3 pr-3 text-sm text-text" data-reprice="recalculating">
        <p>{recalculatingText(reprice.targetUsers)}</p>
        <div role="progressbar" aria-label={recalculatingText(reprice.targetUsers)} className="mt-2 h-1 w-full overflow-hidden bg-surface-2">
          <div className="h-full w-1/3 bg-ink motion-safe:animate-pulse" />
        </div>
      </div>
    );
  }
  if (reprice.status === "failed") {
    const message = reprice.errorMessage ?? "";
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 border-l-2 border-danger bg-surface py-2 pl-3 pr-3 text-sm text-text" data-reprice="failed">
        <p className="min-w-0 flex-1">{failedText(reprice.shownUsers, message.endsWith(".") ? message : `${message}.`)}</p>
        <Button variant="secondary" onClick={reprice.retry}>
          Try again
        </Button>
      </div>
    );
  }
  return null;
}

export function ResultsWorkspace({
  result,
  costs,
  revision,
  priceListDate,
  stale = false,
  loading = false,
  beforeSheets,
  reprice,
  baseline = { status: "none" },
}: ResultsWorkspaceProps) {
  const shownCosts = costs ?? result.costs;
  // Rebuilt only when the result or its costs change, not on every planner keystroke.
  const view = useMemo(() => buildAuditView(result, shownCosts), [result, shownCosts]);
  const status = reprice?.status ?? "idle";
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
      {reprice && <RepriceNote reprice={reprice} />}
      <Sheets
        view={view}
        costs={shownCosts}
        usage={result.audit.usage}
        risks={result.audit.risks}
        components={result.audit.components}
        diagram={result.diagram}
        steps={result.audit.free_tier_path}
        baseline={baseline}
        busy={loading || status === "recalculating"}
        dimmed={status === "pending" || status === "recalculating"}
      />
    </div>
  );
}

interface SheetsProps {
  view: AuditView;
  costs: CostResult;
  usage: readonly UsageItem[];
  risks: readonly Risk[];
  components: readonly Component[];
  diagram: Diagram;
  steps: readonly FreeTierStep[];
  baseline: BaselineState;
  busy: boolean;
  dimmed: boolean;
}

/** The six sheets. Memoised: their props change only with a new result, costs or state. */
const Sheets = memo(function Sheets({ view, costs, usage, risks, components, diagram, steps, baseline, busy, dimmed }: SheetsProps) {
  // Local line selection in S-01; task 14 replaces it with the shared Selection.
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const key = selectedKey !== null && costs.summary.lines.some((l) => l.pricing_key === selectedKey) ? selectedKey : null;
  return (
    <>
      <SheetSummary
        view={view}
        costResult={costs}
        baseline={baseline}
        selectedKey={key}
        onSelect={setSelectedKey}
        busy={busy}
        dimmed={dimmed}
      />
      <SheetLineItems costs={costs} usage={usage} busy={busy} dimmed={dimmed} />
      <SheetArchitecture
        summary={view.projectSummary}
        components={components}
        diagram={diagram}
        notices={view.attribution.notices}
        lines={costs.summary.lines}
        steps={steps}
      />
      <SheetFreePath steps={view.freeTierPath} />
      <SheetRisks risks={risks} />
      <SheetHiddenCosts traps={view.traps} />
    </>
  );
});
