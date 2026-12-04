/**
 * Planner state machine (design.md, State): idle -> loading -> success | error.
 *
 * - The request body is built only by createAudit(): exactly {preset, users}
 *   or {description, users}. No model, key, price, rate or total is sent.
 * - Only one audit request runs at a time; a submit while one is running is
 *   ignored, so a double click cannot send two requests.
 * - A failure while a result exists keeps the result and sets `stale`
 *   (Requirement 7.8).
 * - A new AuditResponse resets the Revision to 1 and increases `resultId`,
 *   which tells the Selection to clear (Requirements 15.3, 18.9).
 * - A cancelled request ("aborted") is never exposed as an error.
 * - After a reply with Retry-After, new submits are blocked until the wait
 *   ends (Requirement 7.4).
 * Nothing here is stored anywhere (Requirement 10.7).
 */
import { useCallback, useEffect, useReducer, useRef } from "react";

import { createAudit, isApiError, type ApiError, type AuditRequest, type AuditResponse } from "../api";
import { clientError } from "../api/errors";
import { BASELINE_USERS } from "../lib/limits";

export type PlannerStatus = "idle" | "loading" | "success" | "error";

/** What the user asked for, without users (the planner adds its users value). */
export type PlannerInput = { preset: string } | { description: string };

export interface PlannerState {
  status: PlannerStatus;
  result: AuditResponse | null;
  error: ApiError | null;
  /** True when the shown result is older than the latest (failed) request. */
  stale: boolean;
  /** The users control value. */
  users: number;
  lastRequest: AuditRequest | null;
  /** 1 for a new result's own costs; repricing (task 12) increases it. 0 before any result. */
  revision: number;
  /** Increases with every new AuditResponse; the Selection clears when it changes. */
  resultId: number;
  /** True while a Retry-After wait runs. */
  waiting: boolean;
}

type Action =
  | { type: "setUsers"; users: number }
  | { type: "start"; request: AuditRequest }
  | { type: "success"; result: AuditResponse }
  | { type: "failure"; error: ApiError }
  | { type: "cancelled" }
  | { type: "clearResult" }
  | { type: "waitOver" }
  /** A reprice response for the shown result arrived (task 12): Revision + 1. */
  | { type: "repriced"; resultId: number };

export const INITIAL_PLANNER_STATE: PlannerState = {
  status: "idle",
  result: null,
  error: null,
  stale: false,
  users: BASELINE_USERS,
  lastRequest: null,
  revision: 0,
  resultId: 0,
  waiting: false,
};

export function plannerReducer(state: PlannerState, action: Action): PlannerState {
  switch (action.type) {
    case "setUsers":
      return { ...state, users: action.users };
    case "start":
      return { ...state, status: "loading", error: null, lastRequest: action.request };
    case "success":
      return {
        ...state,
        status: "success",
        result: action.result,
        error: null,
        stale: false,
        revision: 1,
        resultId: state.resultId + 1,
      };
    case "failure":
      if (action.error.kind === "aborted") return plannerReducer(state, { type: "cancelled" });
      return {
        ...state,
        status: "error",
        error: action.error,
        stale: state.result !== null,
        waiting: (action.error.retryAfter ?? 0) > 0,
      };
    case "cancelled":
      return { ...state, status: state.result ? "success" : "idle", error: null };
    case "clearResult":
      return { ...state, result: null, stale: false, revision: 0 };
    case "waitOver":
      return { ...state, waiting: false };
    case "repriced":
      // Ignored when it belongs to an older result.
      if (state.result === null || action.resultId !== state.resultId) return state;
      return { ...state, revision: state.revision + 1 };
  }
}

export interface Planner {
  state: PlannerState;
  /** Start an audit with the current users value. Ignored while loading or waiting. */
  submit: (input: PlannerInput) => void;
  /** Send the last request again (with the current users value). */
  retry: () => void;
  setUsers: (users: number) => void;
  clearResult: () => void;
  /** Count one completed reprice of the result `resultId` in the Revision. */
  markRepriced: (resultId: number) => void;
}

function withUsers(input: PlannerInput, users: number): AuditRequest {
  return "preset" in input ? { preset: input.preset, users } : { description: input.description, users };
}

export function usePlanner(): Planner {
  const [state, dispatch] = useReducer(plannerReducer, INITIAL_PLANNER_STATE);
  const controller = useRef<AbortController | null>(null);
  // Mirrors of state for the callbacks, so a double click in one frame is still ignored.
  const busy = useRef(false);
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  });

  useEffect(() => {
    return () => {
      controller.current?.abort();
      controller.current = null;
      busy.current = false;
    };
  }, []);

  // Retry-After: re-enable submits only once the wait is over.
  const retryAfter = state.waiting ? (state.error?.retryAfter ?? 0) : 0;
  useEffect(() => {
    if (retryAfter <= 0) return;
    const timer = setTimeout(() => dispatch({ type: "waitOver" }), retryAfter * 1000);
    return () => clearTimeout(timer);
  }, [retryAfter, state.error]);

  const send = useCallback((request: AuditRequest) => {
    if (busy.current || latest.current.waiting) return;
    busy.current = true;
    const current = new AbortController();
    controller.current = current;
    dispatch({ type: "start", request });
    createAudit(request, { signal: current.signal }).then(
      (result) => {
        if (current.signal.aborted) return;
        busy.current = false;
        dispatch({ type: "success", result });
      },
      (error: unknown) => {
        if (current.signal.aborted) return;
        busy.current = false;
        dispatch({ type: "failure", error: isApiError(error) ? error : clientError("unexpected") });
      },
    );
  }, []);

  const submit = useCallback(
    (input: PlannerInput) => send(withUsers(input, latest.current.users)),
    [send],
  );

  const retry = useCallback(() => {
    const last = latest.current.lastRequest;
    if (!last) return;
    const input: PlannerInput = "preset" in last && last.preset !== undefined
      ? { preset: last.preset }
      : { description: last.description ?? "" };
    send(withUsers(input, latest.current.users));
  }, [send]);

  const setUsers = useCallback((users: number) => dispatch({ type: "setUsers", users }), []);
  const clearResult = useCallback(() => dispatch({ type: "clearResult" }), []);
  const markRepriced = useCallback((resultId: number) => dispatch({ type: "repriced", resultId }), []);

  return { state, submit, retry, setUsers, clearResult, markRepriced };
}
