/**
 * Planner workspace (DESIGN-SYSTEM.md 6.1, Requirement 3 and 8):
 * - from 1024 px: the input panel (360 px, sticky) beside the results
 *   (at most 880 px), inside the 1440 px content width; below that it stacks;
 * - from 768 to 1023 px, once a result exists, the panel collapses to a
 *   one-line summary with "Edit";
 * - `?preset=<name>` requests that preset once, only when the name is in the
 *   list from GET /api/presets; any other value is ignored.
 * - with a result, the title block and sheets S-01 to S-06; from 1440 px
 *   a 160 px sheet index rail sits beside them;
 * - changing the users value with a result reprices it through useReprice
 *   (POST /api/costs only); each completed response increases the Revision
 *   once and is announced once.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";

import { PlannerForm } from "../components/planner/PlannerForm";
import { useAnnounce } from "../components/layout/LiveRegion";
import { SheetIndexRail } from "../components/layout/SheetIndexRail";
import { ChapterStrip } from "../components/results/ChapterStrip";
import { CLEAR_PREVIOUS_LABEL, ErrorState } from "../components/results/ErrorState";
import { ResultsWorkspace } from "../components/results/ResultsWorkspace";
import { EMPTY_SENTENCE, GENERATING_TEXT, TitleBlock } from "../components/results/TitleBlock";
import { sheetStatuses } from "../components/results/sheets";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { useBaseline } from "../hooks/useBaseline";
import { useHealthState } from "../hooks/useHealth";
import { usePlanner } from "../hooks/usePlanner";
import { usePresets } from "../hooks/usePresets";
import { useReprice } from "../hooks/useReprice";
import { buildAuditView } from "../lib/audit";
import { errorView, type RecoveryAction } from "../lib/errors";
import { formatUsers } from "../lib/format";

export { CLEAR_PREVIOUS_LABEL };
export const EDIT_LABEL = "Edit";

export function readyText(projectName: string): string {
  return `Plan ready: ${projectName}`;
}

export function PlannerPage() {
  const health = useHealthState();
  const presets = usePresets();
  const { state, submit, retry, setUsers, clearResult, markRepriced } = usePlanner();
  const announce = useAnnounce();
  const [description, setDescription] = useState("");
  const [editing, setEditing] = useState(false);
  const [params] = useSearchParams();
  const deepLinkDone = useRef(false);
  const descriptionRef = useRef<HTMLDivElement>(null);
  const presetsRef = useRef<HTMLElement>(null);
  const loading = state.status === "loading";

  // ?preset=<name>: only a name the server listed, and only once per visit to the page.
  const wanted = params.get("preset");
  useEffect(() => {
    if (deepLinkDone.current || wanted === null || presets.status !== "ready") return;
    deepLinkDone.current = true;
    if (presets.presets.presets.some((p) => p.name === wanted)) submit({ preset: wanted });
  }, [wanted, presets, submit]);

  // One announcement per state change (Requirement 3.5, 9.10). Errors use role="alert" instead.
  const { status, result, resultId } = state;
  useEffect(() => {
    if (status === "loading") announce(GENERATING_TEXT);
  }, [status, announce]);
  const projectName = result?.audit.project_name ?? null;
  // A Selection restored from the hash hands its words here: the results' effects run
  // before this page's in the same commit, so the ready message can include them, in
  // order, as one announcement (the live region keeps only the latest message).
  const restoredAnnouncement = useRef<string | null>(null);
  const onRestoredSelection = useCallback((message: string) => {
    restoredAnnouncement.current = message;
  }, []);
  useEffect(() => {
    // resultId changes once per new AuditResponse, so this announces each result once.
    if (resultId > 0 && projectName !== null) {
      const restored = restoredAnnouncement.current;
      restoredAnnouncement.current = null;
      announce(restored ? `${readyText(projectName)}. ${restored}` : readyText(projectName));
    }
  }, [resultId, projectName, announce]);

  // Repricing (task 12): the 5,000-user baseline and one state machine for the shown result.
  const baseline = useBaseline(result);
  const onRepriced = useCallback(
    (id: number, users: number) => {
      markRepriced(id);
      announce(`Updated for ${formatUsers(users)} users`);
    },
    [markRepriced, announce],
  );
  const reprice = useReprice({
    result,
    resultId,
    users: state.users,
    held: baseline.status === "ready" ? [baseline.baseline] : [],
    onUpdated: onRepriced,
  });
  const shownCosts = reprice.costs;

  // A new result collapses the panel again (768-1023 px only).
  const [seenResult, setSeenResult] = useState(0);
  if (seenResult !== resultId) {
    setSeenResult(resultId);
    setEditing(false);
  }

  // A `#select=` hash is applied once, to the first result of this visit (Requirement 18.4, 18.9).
  const [firstResultId, setFirstResultId] = useState<number | null>(null);
  if (result !== null && firstResultId === null) setFirstResultId(resultId);

  const view = state.error ? errorView(state.error) : null;
  const lastPreset = state.lastRequest && "preset" in state.lastRequest ? (state.lastRequest.preset ?? null) : null;
  const currentPreset = result && result.source === "sample" ? lastPreset : null;

  function focusIn(element: HTMLElement | null, selector: string) {
    element?.querySelector<HTMLElement>(selector)?.focus();
  }

  function onAction(action: RecoveryAction) {
    if (action === "retry" || action === "wait_and_retry") retry();
    if (action === "load_sample") {
      setEditing(true);
      focusIn(presetsRef.current, "button:not(:disabled)");
    }
    if (action === "edit_description" || action === "fix_fields") {
      setEditing(true);
      focusIn(descriptionRef.current, "textarea");
    }
  }

  const errorState = view ? (
    <ErrorState view={view} stale={state.stale} waiting={state.waiting} onAction={onAction} onClearPrevious={clearResult} />
  ) : null;
  const railStatuses = useMemo(
    () => (result && shownCosts ? sheetStatuses(buildAuditView(result, shownCosts)) : null),
    [result, shownCosts],
  );
  const priceListDate = health.status === "ready" ? health.health.pricing_last_verified : null;
  const collapsed = result !== null && !editing;

  return (
    <div className="mx-auto max-w-content px-4 py-6 sm:px-6 lg:py-8">
      <h1 className="text-xl font-semibold">Planner</h1>
      <div className="mt-6 flex flex-col gap-6 lg:grid lg:grid-cols-[22.5rem_minmax(0,55rem)] lg:items-start lg:gap-8 2xl:grid-cols-[22.5rem_minmax(0,55rem)_10rem]">
        <div className="lg:sticky lg:top-4" data-input-panel="">
          {collapsed && result && (
            <div
              className="hidden items-center justify-between gap-4 rounded-panel border border-rule bg-surface-2 px-4 py-3 md:flex lg:hidden"
              data-summary-row=""
            >
              <p className="min-w-0 truncate text-sm">
                {result.audit.project_name}, <span className="font-mono tabular-nums">{formatUsers(shownCosts?.summary.users ?? result.costs.summary.users)}</span> users
              </p>
              <Button variant="secondary" onClick={() => setEditing(true)}>
                {EDIT_LABEL}
              </Button>
            </div>
          )}
          <div
            className={collapsed ? "md:max-lg:hidden" : undefined}
            data-form-panel=""
          >
            <div className="rounded-panel border border-rule bg-surface-2 p-4 sm:p-6">
              <PlannerForm
                presets={presets}
                health={health}
                description={description}
                onDescriptionChange={setDescription}
                users={state.users}
                onUsersChange={setUsers}
                onUsersCommit={reprice.commit}
                onGenerate={(text) => submit({ description: text })}
                onPickPreset={(name) => submit({ preset: name })}
                loading={loading}
                waiting={state.waiting}
                currentPreset={currentPreset}
                fieldErrors={view?.fieldErrors ?? {}}
                descriptionError={view && view.kind === "input" ? view.message : undefined}
                descriptionRef={descriptionRef}
                presetsRef={presetsRef}
              />
            </div>
          </div>
        </div>
        <section aria-label="Results" aria-busy={loading || undefined} className="flex min-w-0 flex-col gap-4">
          {result ? (
            <ResultsWorkspace
              result={result}
              costs={shownCosts ?? undefined}
              revision={state.revision}
              priceListDate={priceListDate}
              stale={state.stale}
              loading={loading}
              beforeSheets={errorState}
              baseline={baseline}
              restoreSelection={resultId === firstResultId}
              onRestoredSelection={onRestoredSelection}
              reprice={
                reprice.shownUsers !== null
                  ? {
                      status: reprice.status,
                      shownUsers: reprice.shownUsers,
                      targetUsers: reprice.targetUsers,
                      errorMessage: reprice.errorMessage,
                      retry: reprice.retry,
                    }
                  : undefined
              }
            />
          ) : (
            <>
              <ChapterStrip statuses={null} />
              <TitleBlock variant="empty" loading={loading} />
              {errorState}
              {!loading && !view && <EmptyState message={EMPTY_SENTENCE} />}
            </>
          )}
        </section>
        {railStatuses && (
          <div className="hidden 2xl:block" data-rail-column="">
            <SheetIndexRail statuses={railStatuses} />
          </div>
        )}
      </div>
    </div>
  );
}
