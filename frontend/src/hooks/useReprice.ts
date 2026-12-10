/**
 * The users control state machine for a shown result (Requirements 6.1-6.16,
 * design.md "useReprice"). The only repricing logic in the app.
 *
 * States, derived from what is shown and what is wanted:
 * - idle: the shown costs match the users value (or there is no result).
 * - pending: the users value differs; no request yet (debounce running).
 * - recalculating: a POST /api/costs is in flight.
 * - updated: a reprice response replaced the shown costs and matches the users value.
 * - failed: the last request for this users value failed; old costs stay.
 *
 * Rules:
 * - one request 400 ms after the last change, or at once on `commit`;
 * - the body is exactly {usage: audit.usage, users} (calculateCosts builds it);
 *   /api/audits and Gemini are never called;
 * - a change of the users value aborts the request in flight, and a response
 *   only applies when it belongs to the latest request, so a stale response
 *   never wins;
 * - a users value whose CostResult is already held (the audit's own costs,
 *   or the 5,000-user baseline) is shown without a request;
 * - shown costs change only to a CostResult the API returned.
 */
import { useCallback, useEffect, useReducer, useRef } from "react";

import { calculateCosts, isApiError, type ApiError, type AuditResponse, type CostResult } from "../api";
import { clientError } from "../api/errors";
import { errorView } from "../lib/errors";
import { REPRICE_DEBOUNCE_MS, isValidUsers } from "../lib/limits";

export type RepriceStatus = "idle" | "pending" | "recalculating" | "updated" | "failed";

interface State {
  /** The result these costs belong to. */
  resultId: number;
  shown: CostResult | null;
  /** Users of the request in flight, or null. */
  inflight: number | null;
  requestId: number;
  failed: { users: number; error: ApiError } | null;
  /** True after a reprice response, until the users value changes. */
  updated: boolean;
  /** Counts completed reprice responses, for one announcement each. */
  updates: number;
}

type Action =
  | { type: "reset"; resultId: number; costs: CostResult | null }
  | { type: "start"; users: number; requestId: number }
  | { type: "success"; requestId: number; costs: CostResult }
  | { type: "failure"; requestId: number; users: number; error: ApiError }
  | { type: "aborted"; requestId: number }
  | { type: "showHeld"; costs: CostResult };

export function repriceReducer(state: State, action: Action): State {
  switch (action.type) {
    case "reset":
      return { ...state, resultId: action.resultId, shown: action.costs, inflight: null, failed: null, updated: false, updates: 0 };
    case "start":
      return { ...state, inflight: action.users, requestId: action.requestId, failed: null };
    case "success":
      if (action.requestId !== state.requestId) return state;
      return { ...state, shown: action.costs, inflight: null, failed: null, updated: true, updates: state.updates + 1 };
    case "failure":
      if (action.requestId !== state.requestId) return state;
      return { ...state, inflight: null, failed: { users: action.users, error: action.error } };
    case "aborted":
      return action.requestId === state.requestId ? { ...state, inflight: null } : state;
    case "showHeld":
      return { ...state, shown: action.costs, inflight: null, failed: null, updated: false };
  }
}

export interface RepriceOptions {
  /** The shown audit, or null when there is no result yet. */
  result: AuditResponse | null;
  /** Changes with every new AuditResponse (usePlanner.resultId). */
  resultId: number;
  /** The users value selected in the control. */
  users: number;
  /** CostResults already held for other users values (for example the baseline). */
  held?: readonly (CostResult | null | undefined)[];
  /**
   * Called exactly once per completed reprice response, with the result it
   * belongs to and its users value (Revision + 1, "Updated for M users").
   * Never called for a failed or cancelled request, or for held costs.
   */
  onUpdated?: (resultId: number, users: number) => void;
}

export interface Reprice {
  status: RepriceStatus;
  /** The CostResult to show. Only ever an API CostResult; null without a result. */
  costs: CostResult | null;
  /** Users of the shown costs (N) and the selected users value (M). */
  shownUsers: number | null;
  targetUsers: number;
  /** Safe message of the last failure, for "The recalculation failed: <message>." */
  errorMessage: string | null;
  updates: number;
  /** Start now instead of after the debounce (slider release, Enter). */
  commit: () => void;
  retry: () => void;
}

export function useReprice({ result, resultId, users, held = [], onUpdated }: RepriceOptions): Reprice {
  const [state, dispatch] = useReducer(repriceReducer, undefined, () => ({
    resultId,
    shown: result?.costs ?? null,
    inflight: null,
    requestId: 0,
    failed: null,
    updated: false,
    updates: 0,
  }));
  // The latest request and the users value it asks for. Set synchronously when it starts, so a second
  // commit in the same tick still sees it. Kept after a successful response until that response has
  // rendered: the debounce effect then runs for the new shown value and clears it (abort() on a
  // finished request does nothing). Until then the shown users value read by `start` is still the old
  // one, so this entry is what stops a same-value commit in that gap. Cleared at once on failure, so
  // Try again still runs, and replaced or aborted when a different value starts or the value changes.
  const controller = useRef<{ abort: AbortController; users: number } | null>(null);
  const nextId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shownUsers = state.shown?.summary.users ?? null;
  const latest = useRef({ result, resultId, users, held, onUpdated, shownUsers });
  useEffect(() => {
    latest.current = { result, resultId, users, held, onUpdated, shownUsers };
  });

  // A new result (or none) starts again from its own costs.
  if (state.resultId !== resultId || (result === null && state.shown !== null)) {
    dispatch({ type: "reset", resultId, costs: result?.costs ?? null });
  }

  const start = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const { result: audit, resultId: id, users: target, held: known, onUpdated: notify, shownUsers: now } = latest.current;
    if (!audit || !isValidUsers(target)) return;
    // No duplicate: the same value is already being fetched, or is already shown with nothing in flight
    // (for example the debounce fired and finished before Enter). Retry after a failure still runs,
    // because a failed value is never the shown one.
    if (controller.current?.users === target) return;
    if (target === now && controller.current === null) return;
    controller.current?.abort.abort();
    controller.current = null;
    const reuse = [audit.costs, ...known].find((c) => c && c.summary.users === target);
    if (reuse) {
      if (reuse.summary.users !== now) dispatch({ type: "showHeld", costs: reuse });
      return;
    }
    const requestId = ++nextId.current;
    const current = new AbortController();
    controller.current = { abort: current, users: target };
    dispatch({ type: "start", users: target, requestId });
    calculateCosts({ usage: audit.audit.usage, users: target }, { signal: current.signal }).then(
      (costs) => {
        if (current.signal.aborted) return;
        dispatch({ type: "success", requestId, costs });
        notify?.(id, costs.summary.users);
      },
      (error: unknown) => {
        if (current.signal.aborted || (isApiError(error) && error.kind === "aborted")) {
          dispatch({ type: "aborted", requestId });
          return;
        }
        controller.current = null;
        dispatch({ type: "failure", requestId, users: target, error: isApiError(error) ? error : clientError("unexpected") });
      },
    );
  }, []);

  // Debounce: any change of the users value aborts the request in flight and
  // restarts the 400 ms wait. Going back to the shown value just cancels.
  const hasResult = result !== null;
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (controller.current) {
      controller.current.abort.abort();
      controller.current = null;
    }
    if (!hasResult || users === shownUsers) return;
    timer.current = setTimeout(start, REPRICE_DEBOUNCE_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [users, shownUsers, resultId, hasResult, start]);

  // Unmount cancels everything.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      controller.current?.abort.abort();
    },
    [],
  );

  let status: RepriceStatus;
  if (!hasResult || shownUsers === null) status = "idle";
  else if (state.inflight !== null) status = "recalculating";
  else if (users !== shownUsers) status = state.failed && state.failed.users === users ? "failed" : "pending";
  else status = state.updated ? "updated" : "idle";

  return {
    status,
    costs: state.shown,
    shownUsers,
    targetUsers: users,
    errorMessage: state.failed ? errorView(state.failed.error).message : null,
    updates: state.updates,
    commit: start,
    retry: start,
  };
}
