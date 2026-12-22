/**
 * Results workspace (Requirements 4.1-4.14, 6.5, 6.8-6.12, 15.1-15.14;
 * DESIGN-SYSTEM.md 6.2, 8.6): the title block, the API notices, an optional
 * slot (the error note when a request failed), the reprice note, then sheets
 * S-01 to S-06 in the order of 4.13. One buildAuditView call prepares every
 * string from the shown CostResult; no component computes money.
 */
import { memo, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import type { AuditResponse, Component, CostResult, Diagram, FreeTierStep, Risk, UsageItem } from "../../api";
import type { BaselineState } from "../../hooks/useBaseline";
import type { RepriceStatus } from "../../hooks/useReprice";
import { useSelection } from "../../hooks/useSelection";
import { buildAuditView, type AuditView } from "../../lib/audit";
import { parseSafeDiagram } from "../../lib/diagramGrammar";
import { selectionLinks } from "../../lib/selection";
import { formatUsers } from "../../lib/format";
import { Button } from "../ui/Button";
import { Chapter } from "./Chapter";
import { ChapterStrip } from "./ChapterStrip";
import { chapterStatuses } from "./chapters";
import { SheetArchitecture } from "./SheetArchitecture";
import { SheetFreePath } from "./SheetFreePath";
import { SheetHiddenCosts } from "./SheetHiddenCosts";
import { SheetLineItems } from "./SheetLineItems";
import { SheetRisks } from "./SheetRisks";
import { SheetSummary } from "./SheetSummary";
import { IndeterminateProgress } from "./IndeterminateProgress";
import { TitleBlock } from "./TitleBlock";
import { lineRowId, sheetDomId } from "./sheets";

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
  /** Apply a `#select=` hash at mount: true only for the first result of the visit. */
  restoreSelection?: boolean;
  /** Gets the restored Selection's announcement; without it the Selection announces itself. Must be stable. */
  onRestoredSelection?: (message: string) => void;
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
        <IndeterminateProgress label={recalculatingText(reprice.targetUsers)} className="mt-2 bg-surface-2" />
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
  restoreSelection = false,
  onRestoredSelection,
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
      <ChapterStrip statuses={chapterStatuses(view)} />
      <Sheets
        resultKey={result}
        restoreSelection={restoreSelection}
        onRestoredSelection={onRestoredSelection}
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
  /** The shown AuditResponse; a new one clears the Selection. */
  resultKey: AuditResponse;
  restoreSelection: boolean;
  onRestoredSelection?: (message: string) => void;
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

/**
 * The six sheets. Memoised: their props change only with a new result, costs or state.
 * They share one Selection (Requirement 18, design.md matrix): a line outlines its
 * segment and highlights its row; a service or component outlines its segments and
 * highlights its rows; a node changes only the explorer. Only "Show in table" and
 * "Show cost in Line items" move focus and scroll, to S-02.
 */
const Sheets = memo(function Sheets({
  resultKey,
  restoreSelection,
  onRestoredSelection,
  view,
  costs,
  usage,
  risks,
  components,
  diagram,
  steps,
  baseline,
  busy,
  dimmed,
}: SheetsProps) {
  const nodes = useMemo(() => {
    const parsed = parseSafeDiagram(diagram.mermaid);
    return new Map<string, string>(parsed.ok ? parsed.diagram.nodes.map((n) => [n.id, n.label]) : []);
  }, [diagram.mermaid]);
  const context = useMemo(() => ({ lines: costs.summary.lines, components, nodes }), [costs.summary.lines, components, nodes]);
  const { selection, select } = useSelection({
    resultKey,
    context,
    restoreFromHash: restoreSelection,
    onRestored: onRestoredSelection,
  });
  const links = useMemo(() => selectionLinks(selection, context), [selection, context]);

  // The exact service filter from "Show cost in Line items", kept for this result only.
  const [filter, setFilter] = useState<{ resultKey: unknown; service: string } | null>(null);
  const serviceFilter = filter !== null && filter.resultKey === resultKey ? filter.service : null;

  // A request to show rows in S-02: rowId, or the first highlighted row when null.
  const [reveal, setReveal] = useState<{ seq: number; rowId: string | null }>({ seq: 0, rowId: null });
  useEffect(() => {
    if (reveal.seq === 0) return;
    const target =
      reveal.rowId !== null
        ? document.getElementById(reveal.rowId)
        : (document.querySelector<HTMLElement>(`#${sheetDomId("S-02")} tr[data-highlighted]`) ?? document.getElementById(sheetDomId("S-02")));
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({ block: "start" });
  }, [reveal]);

  const showInTable = useCallback(
    (pricingKey: string) => {
      const line = costs.summary.lines.find((l) => l.pricing_key === pricingKey);
      if (!line) return;
      if (serviceFilter !== null && line.service_name !== serviceFilter) setFilter(null);
      setReveal((r) => ({ seq: r.seq + 1, rowId: lineRowId(pricingKey) }));
    },
    [costs.summary.lines, serviceFilter],
  );
  const showCost = useCallback(
    (service: string) => {
      select({ kind: "service", key: service });
      setFilter({ resultKey, service });
      setReveal((r) => ({ seq: r.seq + 1, rowId: null }));
    },
    [select, resultKey],
  );
  const onSelectLine = useCallback((key: string | null) => select(key === null ? null : { kind: "line", key }), [select]);
  const architectureSelection = useMemo(
    () => ({
      openComponent: links.openComponent,
      openInDrawer: selection?.kind !== "service",
      linkedComponents: links.components,
      node: links.node,
      onSelectComponent: (index: number | null) => select(index === null ? null : { kind: "component", key: String(index) }),
      onSelectNode: (id: string | null) => select(id === null ? null : { kind: "node", key: id }),
    }),
    [links, select, selection?.kind],
  );

  const lineKey = selection?.kind === "line" ? selection.key : null;
  const outlined = selection?.kind === "service" || selection?.kind === "component" ? links.lineKeys : undefined;
  return (
    <>
      <Chapter id="cost">
        <SheetSummary
          view={view}
          costResult={costs}
          baseline={baseline}
          selectedKey={lineKey}
          onSelect={onSelectLine}
          outlinedKeys={outlined}
          onShowInTable={showInTable}
          busy={busy}
          dimmed={dimmed}
        />
        <SheetLineItems
          costs={costs}
          usage={usage}
          busy={busy}
          dimmed={dimmed}
          highlightedKeys={links.lineKeys}
          serviceFilter={serviceFilter}
          onClearServiceFilter={() => setFilter(null)}
          revealSeq={reveal.seq}
        />
      </Chapter>
      <Chapter id="architecture">
        <SheetArchitecture
          summary={view.projectSummary}
          components={components}
          diagram={diagram}
          notices={view.attribution.notices}
          lines={costs.summary.lines}
          steps={steps}
          onShowCost={showCost}
          selection={architectureSelection}
        />
      </Chapter>
      <Chapter id="free-path">
        <SheetFreePath steps={view.freeTierPath} />
      </Chapter>
      <Chapter id="risks">
        <SheetRisks risks={risks} />
        <SheetHiddenCosts traps={view.traps} />
      </Chapter>
    </>
  );
});
