import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "../api";
import { bodyOf, callOf, deferred, mockApi } from "../test/fetchMock";
import { auditFixture, capturedReply } from "../test/fixtures";
import { INITIAL_PLANNER_STATE, plannerReducer, usePlanner } from "./usePlanner";

const PRESET_OK = capturedReply("audit-preset-campus-carpool-fyp");
const GEMINI_OK = capturedReply("audit-gemini-success");
const DESCRIPTION = "A ride sharing web app for university students in Lahore with trips and seats.";

afterEach(() => {
  vi.useRealTimers();
});

describe("plannerReducer", () => {
  const result = auditFixture("audit-preset-campus-carpool-fyp");
  const failure = new ApiError({ kind: "unknown", message: "x", status: 500, fromBackend: true });

  it("goes idle -> loading -> success, resetting the Revision to 1 and bumping resultId", () => {
    let s = plannerReducer(INITIAL_PLANNER_STATE, { type: "start", request: { preset: "P", users: 5_000 } });
    expect(s.status).toBe("loading");
    s = plannerReducer(s, { type: "success", result });
    expect(s).toMatchObject({ status: "success", result, revision: 1, resultId: 1, stale: false, error: null });
    s = plannerReducer({ ...s, revision: 4 }, { type: "success", result });
    expect(s).toMatchObject({ revision: 1, resultId: 2 });
  });

  it("goes loading -> error without a result, not stale", () => {
    const s = plannerReducer(INITIAL_PLANNER_STATE, { type: "failure", error: failure });
    expect(s).toMatchObject({ status: "error", error: failure, stale: false, result: null });
  });

  it("keeps the previous result and marks it stale on failure", () => {
    const shown = plannerReducer(INITIAL_PLANNER_STATE, { type: "success", result });
    const s = plannerReducer(plannerReducer(shown, { type: "start", request: { preset: "P", users: 100 } }), {
      type: "failure",
      error: failure,
    });
    expect(s).toMatchObject({ status: "error", result, stale: true, error: failure, resultId: 1 });
  });

  it.each([
    ["without a result", INITIAL_PLANNER_STATE, "idle"],
    ["with a result", plannerReducer(INITIAL_PLANNER_STATE, { type: "success", result }), "success"],
  ] as const)("never exposes aborted as an error (%s)", (_name, before, status) => {
    const loading = plannerReducer(before, { type: "start", request: { preset: "P", users: 5_000 } });
    const s = plannerReducer(loading, {
      type: "failure",
      error: new ApiError({ kind: "aborted", message: "x", status: null }),
    });
    expect(s.status).toBe(status);
    expect(s.error).toBeNull();
  });

  it("clears the previous result on request", () => {
    const shown = plannerReducer(INITIAL_PLANNER_STATE, { type: "success", result });
    const failed = plannerReducer(shown, { type: "failure", error: failure });
    const s = plannerReducer(failed, { type: "clearResult" });
    expect(s).toMatchObject({ result: null, stale: false, error: failure });
  });
});

describe("usePlanner", () => {
  it("starts idle at 5,000 users", () => {
    const { result } = renderHook(() => usePlanner());
    expect(result.current.state).toMatchObject({ status: "idle", users: 5_000, result: null });
  });

  it("sends exactly {preset, users} for a preset", async () => {
    const fetchMock = mockApi({ "POST /api/audits": PRESET_OK });
    const { result } = renderHook(() => usePlanner());
    act(() => result.current.setUsers(20_000));
    act(() => result.current.submit({ preset: "Campus Carpool FYP" }));
    expect(result.current.state.status).toBe("loading");
    await waitFor(() => expect(result.current.state.status).toBe("success"));
    expect(bodyOf(fetchMock)).toStrictEqual({ preset: "Campus Carpool FYP", users: 20_000 });
    const [url, init] = callOf(fetchMock);
    expect(url).toBe("/api/audits");
    expect(new Headers(init.headers).get("Content-Type")).toBe("application/json");
    expect(result.current.state.result?.source).toBe("sample");
    expect(result.current.state.revision).toBe(1);
  });

  it("sends exactly {description, users} for a description, without trimming it", async () => {
    const fetchMock = mockApi({ "POST /api/audits": GEMINI_OK });
    const { result } = renderHook(() => usePlanner());
    act(() => result.current.submit({ description: `  ${DESCRIPTION} ` }));
    await waitFor(() => expect(result.current.state.status).toBe("success"));
    expect(bodyOf(fetchMock)).toStrictEqual({ description: `  ${DESCRIPTION} `, users: 5_000 });
  });

  it("ignores a second submit while a request runs (no duplicate)", async () => {
    const gate = deferred();
    const fetchMock = mockApi({ "POST /api/audits": gate.promise });
    const { result } = renderHook(() => usePlanner());
    act(() => {
      result.current.submit({ preset: "Campus Carpool FYP" });
      result.current.submit({ preset: "Campus Carpool FYP" });
    });
    act(() => result.current.submit({ description: DESCRIPTION }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => gate.release(PRESET_OK));
    await waitFor(() => expect(result.current.state.status).toBe("success"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("keeps the result and marks it stale when the next request fails, then retries the same request", async () => {
    const fetchMock = mockApi({
      "POST /api/audits": [PRESET_OK, capturedReply("error-500-unknown"), PRESET_OK],
    });
    const { result } = renderHook(() => usePlanner());
    act(() => result.current.submit({ preset: "Campus Carpool FYP" }));
    await waitFor(() => expect(result.current.state.status).toBe("success"));
    const first = result.current.state.result;
    act(() => result.current.submit({ description: DESCRIPTION }));
    await waitFor(() => expect(result.current.state.status).toBe("error"));
    expect(result.current.state).toMatchObject({ stale: true, result: first, resultId: 1 });
    expect(result.current.state.error?.kind).toBe("unknown");
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.state.status).toBe("success"));
    expect(bodyOf(fetchMock, 2)).toStrictEqual({ description: DESCRIPTION, users: 5_000 });
    expect(result.current.state).toMatchObject({ stale: false, resultId: 2, revision: 1 });
  });

  it.each([
    ["a backend validation error", capturedReply("error-422-input-short"), "input"],
    ["a quota error", capturedReply("error-429-quota"), "quota"],
    ["a gateway without a body", { status: 502, text: "" }, "backend_unavailable"],
    ["a network failure", new TypeError("Failed to fetch"), "client_network"],
  ] as const)("exposes %s with its kind", async (_name, reply, kind) => {
    mockApi({ "POST /api/audits": reply });
    const { result } = renderHook(() => usePlanner());
    act(() => result.current.submit({ description: DESCRIPTION }));
    await waitFor(() => expect(result.current.state.status).toBe("error"));
    expect(result.current.state.error?.kind).toBe(kind);
  });

  it("blocks submits until the Retry-After wait is over", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const limited = capturedReply("error-429-rate-limited");
    const seconds = Number(limited.headers["retry-after"]);
    expect(seconds).toBeGreaterThan(0);
    const fetchMock = mockApi({ "POST /api/audits": [limited, GEMINI_OK] });
    const { result } = renderHook(() => usePlanner());
    act(() => result.current.submit({ description: DESCRIPTION }));
    await waitFor(() => expect(result.current.state.status).toBe("error"));
    expect(result.current.state.waiting).toBe(true);
    act(() => result.current.retry());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // shouldAdvanceTime lets a little real time pass while waitFor polls, so leave a 1 s margin.
    act(() => vi.advanceTimersByTime(seconds * 1000 - 1000));
    expect(result.current.state.waiting).toBe(true);
    act(() => result.current.retry());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(2000));
    expect(result.current.state.waiting).toBe(false);
    act(() => result.current.retry());
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("aborts a running request on unmount and never reports it", () => {
    const fetchMock = mockApi({ "POST /api/audits": "pending" });
    const { result, unmount } = renderHook(() => usePlanner());
    act(() => result.current.submit({ preset: "Campus Carpool FYP" }));
    const [, init] = callOf(fetchMock);
    unmount();
    expect(init.signal?.aborted).toBe(true);
  });

  it("stores nothing", async () => {
    mockApi({ "POST /api/audits": GEMINI_OK });
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const { result } = renderHook(() => usePlanner());
    act(() => result.current.submit({ description: DESCRIPTION }));
    await waitFor(() => expect(result.current.state.status).toBe("success"));
    expect(setItem).not.toHaveBeenCalled();
  });
});

describe("plannerReducer repriced (task 12)", () => {
  const result = auditFixture("audit-preset-campus-carpool-fyp");

  it("increases the Revision by exactly one per completed reprice of the shown result", () => {
    const shown = plannerReducer(INITIAL_PLANNER_STATE, { type: "success", result });
    const once = plannerReducer(shown, { type: "repriced", resultId: shown.resultId });
    const twice = plannerReducer(once, { type: "repriced", resultId: shown.resultId });
    expect([shown.revision, once.revision, twice.revision]).toEqual([1, 2, 3]);
  });

  it("ignores a reprice that belongs to an older result or arrives without a result", () => {
    const shown = plannerReducer(INITIAL_PLANNER_STATE, { type: "success", result });
    expect(plannerReducer(shown, { type: "repriced", resultId: shown.resultId - 1 })).toBe(shown);
    expect(plannerReducer(INITIAL_PLANNER_STATE, { type: "repriced", resultId: 0 })).toBe(INITIAL_PLANNER_STATE);
  });

  it("a new result resets the Revision to 1 after reprices", () => {
    const shown = plannerReducer(INITIAL_PLANNER_STATE, { type: "success", result });
    const repriced = plannerReducer(shown, { type: "repriced", resultId: shown.resultId });
    expect(plannerReducer(repriced, { type: "success", result }).revision).toBe(1);
  });
});
