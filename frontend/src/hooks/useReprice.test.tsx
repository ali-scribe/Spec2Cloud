import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuditResponse, CostResult } from "../api";
import { bodyOf, deferred, mockApi, type MockReply } from "../test/fetchMock";
import { auditFixture, capturedReply, costFixture } from "../test/fixtures";
import { useReprice, type RepriceOptions } from "./useReprice";

const AUDIT = () => auditFixture("audit-preset-campus-carpool-fyp");
const AT_100K = () => costFixture("costs-campus-carpool-fyp-100000");
const AT_100 = () => costFixture("costs-campus-carpool-fyp-100");
const ok = (costs: CostResult): MockReply => ({ status: 200, body: costs });

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** Let promise callbacks run (fetch mock, response.text(), then the hook). */
async function settle() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function setup(audit: AuditResponse, options: Partial<RepriceOptions> = {}) {
  const onUpdated = vi.fn();
  const hook = renderHook((props: RepriceOptions) => useReprice(props), {
    initialProps: { result: audit, resultId: 1, users: audit.costs.summary.users, onUpdated, ...options },
  });
  const setUsers = (users: number) => hook.rerender({ result: audit, resultId: 1, onUpdated, ...options, users });
  return { ...hook, onUpdated, setUsers };
}

const costsCalls = (fn: ReturnType<typeof mockApi>) => fn.mock.calls.filter(([url]) => String(url) === "/api/costs");

describe("useReprice states and debounce", () => {
  it("starts idle with the audit's own costs", () => {
    mockApi({});
    const audit = AUDIT();
    const { result } = setup(audit);
    expect(result.current.status).toBe("idle");
    expect(result.current.costs).toBe(audit.costs);
  });

  it("waits 400 ms after the last change: pending, then recalculating, then updated", async () => {
    const gate = deferred();
    const fetchMock = mockApi({ "POST /api/costs": gate.promise });
    const audit = AUDIT();
    const { result, setUsers, onUpdated } = setup(audit);

    setUsers(50_000);
    expect(result.current.status).toBe("pending");
    expect(result.current.shownUsers).toBe(5_000);
    expect(result.current.targetUsers).toBe(50_000);
    await advance(300);
    setUsers(100_000);
    await advance(399);
    expect(costsCalls(fetchMock)).toHaveLength(0);
    expect(result.current.costs).toBe(audit.costs);
    await advance(1);
    expect(costsCalls(fetchMock)).toHaveLength(1);
    expect(result.current.status).toBe("recalculating");
    // No figure changes before the response.
    expect(result.current.costs).toBe(audit.costs);

    await act(async () => gate.release(ok(AT_100K())));
    await settle();
    expect(result.current.status).toBe("updated");
    expect(result.current.costs?.summary.users).toBe(100_000);
    expect(result.current.shownUsers).toBe(100_000);
    expect(onUpdated).toHaveBeenCalledTimes(1);
    expect(onUpdated).toHaveBeenCalledWith(1, 100_000);
  });

  it("sends exactly {usage: audit.usage, users} to /api/costs and never calls /api/audits", async () => {
    const fetchMock = mockApi({ "POST /api/costs": ok(AT_100K()) });
    const audit = AUDIT();
    const { setUsers } = setup(audit);
    setUsers(100_000);
    await advance(400);
    await settle();
    const index = fetchMock.mock.calls.findIndex(([url]) => String(url) === "/api/costs");
    expect(bodyOf(fetchMock, index)).toStrictEqual({ usage: audit.audit.usage, users: 100_000 });
    expect(fetchMock.mock.calls.some(([url]) => String(url) === "/api/audits")).toBe(false);
  });

  it("commit starts at once without waiting for the debounce", async () => {
    const fetchMock = mockApi({ "POST /api/costs": "pending" });
    const { result, setUsers } = setup(AUDIT());
    setUsers(100_000);
    act(() => result.current.commit());
    expect(costsCalls(fetchMock)).toHaveLength(1);
    expect(result.current.status).toBe("recalculating");
    await advance(400);
    expect(costsCalls(fetchMock)).toHaveLength(1);
  });
});

describe("useReprice commit never sends a duplicate (D-7)", () => {
  it("the debounced request finished, then Enter with the same value: one request, Revision counted once", async () => {
    const fetchMock = mockApi({ "POST /api/costs": ok(AT_100K()) });
    const { result, setUsers, onUpdated } = setup(AUDIT());
    setUsers(100_000);
    await advance(400);
    await settle();
    expect(result.current.status).toBe("updated");
    expect(result.current.shownUsers).toBe(100_000);
    act(() => result.current.commit());
    await settle();
    expect(costsCalls(fetchMock)).toHaveLength(1);
    expect(onUpdated).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("updated");
    expect(result.current.updates).toBe(1);
  });

  it("Enter while the same value is already being fetched: no second request, and it still applies", async () => {
    const gate = deferred();
    const fetchMock = mockApi({ "POST /api/costs": gate.promise });
    const { result, setUsers, onUpdated } = setup(AUDIT());
    setUsers(100_000);
    await advance(400);
    expect(costsCalls(fetchMock)).toHaveLength(1);
    const signal = fetchMock.mock.calls[0]?.[1]?.signal as AbortSignal;
    act(() => result.current.commit());
    act(() => result.current.commit());
    expect(costsCalls(fetchMock)).toHaveLength(1);
    expect(signal.aborted).toBe(false);
    expect(result.current.status).toBe("recalculating");
    await act(async () => gate.release(ok(AT_100K())));
    await settle();
    expect(result.current.status).toBe("updated");
    expect(onUpdated).toHaveBeenCalledTimes(1);
  });

  it("two commits for a new value in the same tick send one request", () => {
    const fetchMock = mockApi({ "POST /api/costs": "pending" });
    const { result, setUsers } = setup(AUDIT());
    setUsers(100_000);
    act(() => {
      result.current.commit();
      result.current.commit();
    });
    expect(costsCalls(fetchMock)).toHaveLength(1);
  });

  it("Enter on the value that is already shown, before any change, sends nothing", async () => {
    const fetchMock = mockApi({});
    const { result } = setup(AUDIT());
    act(() => result.current.commit());
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.status).toBe("idle");
  });

  it("a genuinely different value after an update is requested as before", async () => {
    const fetchMock = mockApi({ "POST /api/costs": [ok(AT_100K()), ok(AT_100())] });
    const { result, setUsers, onUpdated } = setup(AUDIT());
    setUsers(100_000);
    await advance(400);
    await settle();
    setUsers(100);
    act(() => result.current.commit());
    expect(costsCalls(fetchMock)).toHaveLength(2);
    expect(bodyOf(fetchMock, fetchMock.mock.calls.findLastIndex(([url]) => String(url) === "/api/costs"))).toMatchObject({ users: 100 });
    await settle();
    expect(result.current.shownUsers).toBe(100);
    expect(onUpdated).toHaveBeenCalledTimes(2);
  });

  it("a new value during an older pending request aborts it and only the latest applies", async () => {
    const older = deferred();
    const fetchMock = mockApi({ "POST /api/costs": [older.promise, ok(AT_100())] });
    const { result, setUsers, onUpdated } = setup(AUDIT());
    setUsers(100_000);
    act(() => result.current.commit());
    const first = fetchMock.mock.calls[0]?.[1]?.signal as AbortSignal;
    setUsers(100);
    act(() => result.current.commit());
    expect(first.aborted).toBe(true);
    expect(costsCalls(fetchMock)).toHaveLength(2);
    await settle();
    await act(async () => older.release(ok(AT_100K())));
    await settle();
    expect(result.current.shownUsers).toBe(100);
    expect(onUpdated).toHaveBeenCalledTimes(1);
    expect(onUpdated).toHaveBeenCalledWith(1, 100);
  });

  it("after a failure, Enter on the same value retries", async () => {
    const fetchMock = mockApi({ "POST /api/costs": [new TypeError("Failed to fetch"), ok(AT_100K())] });
    const { result, setUsers, onUpdated } = setup(AUDIT());
    setUsers(100_000);
    await advance(400);
    await settle();
    expect(result.current.status).toBe("failed");
    act(() => result.current.commit());
    expect(costsCalls(fetchMock)).toHaveLength(2);
    await settle();
    expect(result.current.status).toBe("updated");
    expect(onUpdated).toHaveBeenCalledTimes(1);
  });
});

describe("useReprice races", () => {
  it("aborts the request in flight as soon as the users value changes", async () => {
    const fetchMock = mockApi({ "POST /api/costs": ["pending", ok(AT_100())] });
    const { result, setUsers } = setup(AUDIT());
    setUsers(100_000);
    await advance(400);
    const [, first] = costsCalls(fetchMock)[0] as [string, RequestInit];
    expect(first.signal?.aborted).toBe(false);
    setUsers(100);
    expect(first.signal?.aborted).toBe(true);
    await settle();
    expect(result.current.status).toBe("pending");
    await advance(400);
    await settle();
    expect(result.current.costs?.summary.users).toBe(100);
  });

  it("a stale response for an older value never overwrites the newer result", async () => {
    const slow = deferred();
    const fetchMock = mockApi({ "POST /api/costs": [slow.promise, ok(AT_100())] });
    const { result, setUsers, onUpdated } = setup(AUDIT());
    setUsers(100_000);
    await advance(400);
    setUsers(100);
    await advance(400);
    await settle();
    expect(result.current.costs?.summary.users).toBe(100);
    // The old request resolves late: it was aborted and is ignored.
    await act(async () => slow.release(ok(AT_100K())));
    await settle();
    expect(result.current.costs?.summary.users).toBe(100);
    expect(onUpdated).toHaveBeenCalledTimes(1);
    expect(costsCalls(fetchMock)).toHaveLength(2);
  });

  it("rapid changes send one request, for the last value only", async () => {
    const fetchMock = mockApi({ "POST /api/costs": ok(AT_100()) });
    const { setUsers } = setup(AUDIT());
    for (const users of [6_000, 7_000, 8_000, 9_000, 100]) {
      setUsers(users);
      await advance(100);
    }
    await advance(400);
    await settle();
    expect(costsCalls(fetchMock)).toHaveLength(1);
    expect(bodyOf(fetchMock, fetchMock.mock.calls.findIndex(([u]) => String(u) === "/api/costs"))).toMatchObject({ users: 100 });
  });

  it("aborts on unmount and never updates afterwards", async () => {
    const gate = deferred();
    const fetchMock = mockApi({ "POST /api/costs": gate.promise });
    const { result, setUsers, unmount, onUpdated } = setup(AUDIT());
    setUsers(100_000);
    act(() => result.current.commit());
    const [, init] = costsCalls(fetchMock)[0] as [string, RequestInit];
    unmount();
    expect(init.signal?.aborted).toBe(true);
    await act(async () => gate.release(ok(AT_100K())));
    await settle();
    expect(onUpdated).not.toHaveBeenCalled();
  });

  it("going back to the shown value before the debounce sends nothing", async () => {
    const fetchMock = mockApi({ "POST /api/costs": ok(AT_100K()) });
    const { result, setUsers } = setup(AUDIT());
    setUsers(100_000);
    await advance(200);
    setUsers(5_000);
    await advance(1_000);
    expect(costsCalls(fetchMock)).toHaveLength(0);
    expect(result.current.status).toBe("idle");
  });
});

describe("useReprice failure, retry and held costs", () => {
  it("keeps the previous figures on failure, then Try again succeeds", async () => {
    const fetchMock = mockApi({ "POST /api/costs": [capturedReply("error-500-internal-error"), ok(AT_100K())] });
    const audit = AUDIT();
    const { result, setUsers, onUpdated } = setup(audit);
    setUsers(100_000);
    await advance(400);
    await settle();
    expect(result.current.status).toBe("failed");
    expect(result.current.costs).toBe(audit.costs);
    expect(result.current.shownUsers).toBe(5_000);
    expect(result.current.errorMessage).toBe("Something went wrong. Please try again.");
    expect(onUpdated).not.toHaveBeenCalled();
    act(() => result.current.retry());
    expect(result.current.status).toBe("recalculating");
    await settle();
    expect(result.current.status).toBe("updated");
    expect(onUpdated).toHaveBeenCalledTimes(1);
    expect(costsCalls(fetchMock)).toHaveLength(2);
  });

  it("a network failure shows the fixed client message", async () => {
    mockApi({ "POST /api/costs": new TypeError("Failed to fetch") });
    const { result, setUsers } = setup(AUDIT());
    setUsers(100_000);
    await advance(400);
    await settle();
    expect(result.current.status).toBe("failed");
    expect(result.current.errorMessage).toBe("Cannot reach the Spec2Cloud server. Check your connection or try again.");
  });

  it("returning to 5,000 reuses the audit's own costs with no request and no revision", async () => {
    const fetchMock = mockApi({ "POST /api/costs": ok(AT_100K()) });
    const audit = AUDIT();
    const { result, setUsers, onUpdated } = setup(audit);
    setUsers(100_000);
    await advance(400);
    await settle();
    setUsers(5_000);
    await advance(400);
    await settle();
    expect(result.current.costs).toBe(audit.costs);
    expect(result.current.status).toBe("idle");
    expect(costsCalls(fetchMock)).toHaveLength(1);
    expect(onUpdated).toHaveBeenCalledTimes(1);
  });

  it("reuses a held baseline instead of requesting it again", async () => {
    const fetchMock = mockApi({});
    const audit = auditFixture("audit-preset-campus-carpool-fyp-20000");
    const baseline = AUDIT().costs;
    const { result, setUsers } = setup(audit, { held: [baseline] });
    setUsers(5_000);
    await advance(400);
    expect(costsCalls(fetchMock)).toHaveLength(0);
    expect(result.current.costs).toBe(baseline);
  });

  it("an invalid users value sends nothing", async () => {
    const fetchMock = mockApi({ "POST /api/costs": ok(AT_100K()) });
    const { result, setUsers } = setup(AUDIT());
    setUsers(150);
    await advance(400);
    act(() => result.current.commit());
    expect(costsCalls(fetchMock)).toHaveLength(0);
  });

  it("a new result resets to its own costs", async () => {
    mockApi({ "POST /api/costs": ok(AT_100K()) });
    const first = AUDIT();
    const second = auditFixture("audit-preset-e-commerce-mvp");
    const onUpdated = vi.fn();
    const { result, rerender } = renderHook((props: RepriceOptions) => useReprice(props), {
      initialProps: { result: first, resultId: 1, users: 5_000, onUpdated },
    });
    rerender({ result: first, resultId: 1, users: 100_000, onUpdated });
    await advance(400);
    await settle();
    expect(result.current.costs?.summary.users).toBe(100_000);
    rerender({ result: second, resultId: 2, users: 5_000, onUpdated });
    expect(result.current.costs).toBe(second.costs);
    expect(result.current.status).toBe("idle");
    expect(result.current.updates).toBe(0);
  });

  it("without a result it is idle and sends nothing", async () => {
    const fetchMock = mockApi({});
    const { result, rerender } = renderHook((props: RepriceOptions) => useReprice(props), {
      initialProps: { result: null, resultId: 0, users: 5_000 },
    });
    rerender({ result: null, resultId: 0, users: 20_000 });
    await advance(1_000);
    act(() => result.current.commit());
    expect(result.current.status).toBe("idle");
    expect(result.current.costs).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

/**
 * The gap between a reprice response and its render: the response handler has
 * run (onUpdated was called) but React has not rendered the new costs yet.
 * Everything inside one act() callback stays unrendered until the callback
 * returns, so `inGap` releases the response, lets its promise chain finish
 * and then runs `during` while `result.current` still shows the old costs.
 */
describe("useReprice in the gap between a response and its render", () => {
  async function inGap(
    release: () => void,
    done: () => boolean,
    during: () => void,
    stillShown: () => number | null,
  ): Promise<void> {
    await act(async () => {
      release();
      for (let i = 0; i < 50 && !done(); i += 1) await vi.advanceTimersByTimeAsync(0);
      expect(done()).toBe(true);
      // Proof that this is the gap: the hook has not rendered the response.
      expect(stillShown()).toBe(5_000);
      during();
    });
  }

  it("Enter for the same value after the response but before its render: one request, revision counted once", async () => {
    const gate = deferred();
    const fetchMock = mockApi({ "POST /api/costs": gate.promise });
    const { result, setUsers, onUpdated } = setup(AUDIT());
    setUsers(100_000);
    await advance(400);
    expect(costsCalls(fetchMock)).toHaveLength(1);
    await inGap(
      () => gate.release(ok(AT_100K())),
      () => onUpdated.mock.calls.length === 1,
      () => result.current.commit(),
      () => result.current.shownUsers,
    );
    await settle();
    await advance(1_000);
    expect(costsCalls(fetchMock)).toHaveLength(1);
    expect(onUpdated).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("updated");
    expect(result.current.shownUsers).toBe(100_000);
  });

  it("a new value right after the gap is still requested, and both responses count once each", async () => {
    const gate = deferred();
    const fetchMock = mockApi({ "POST /api/costs": [gate.promise, ok(AT_100())] });
    const { result, setUsers, onUpdated } = setup(AUDIT());
    setUsers(100_000);
    await advance(400);
    await inGap(
      () => gate.release(ok(AT_100K())),
      () => onUpdated.mock.calls.length === 1,
      () => {},
      () => result.current.shownUsers,
    );
    setUsers(100);
    act(() => result.current.commit());
    expect(costsCalls(fetchMock)).toHaveLength(2);
    expect(bodyOf(fetchMock, fetchMock.mock.calls.findLastIndex(([url]) => String(url) === "/api/costs"))).toMatchObject({ users: 100 });
    await settle();
    expect(result.current.shownUsers).toBe(100);
    expect(onUpdated.mock.calls).toEqual([
      [1, 100_000],
      [1, 100],
    ]);
  });

  it("after a failure, Enter for the same value in the same gap still retries", async () => {
    const gate = deferred();
    const fetchMock = mockApi({ "POST /api/costs": [gate.promise, ok(AT_100K())] });
    const { result, setUsers, onUpdated } = setup(AUDIT());
    setUsers(100_000);
    await advance(400);
    let settled = 0;
    await act(async () => {
      gate.release(new TypeError("Failed to fetch"));
      // The failure handler leaves no trace before the render, so give its promise chain ample turns.
      for (settled = 0; settled < 50; settled += 1) await vi.advanceTimersByTimeAsync(0);
      expect(result.current.shownUsers).toBe(5_000);
      result.current.commit();
    });
    expect(settled).toBe(50);
    expect(costsCalls(fetchMock)).toHaveLength(2);
    await settle();
    expect(result.current.status).toBe("updated");
    expect(onUpdated).toHaveBeenCalledTimes(1);
  });

  it("once rendered, leaving and returning to the shown value sends nothing; a new value sends one request", async () => {
    const fetchMock = mockApi({ "POST /api/costs": [ok(AT_100K()), ok(AT_100())] });
    const { result, setUsers } = setup(AUDIT());
    setUsers(100_000);
    await advance(400);
    await settle();
    expect(result.current.shownUsers).toBe(100_000);
    setUsers(90_000);
    await advance(200);
    setUsers(100_000);
    await advance(1_000);
    expect(costsCalls(fetchMock)).toHaveLength(1);
    act(() => result.current.commit());
    expect(costsCalls(fetchMock)).toHaveLength(1);
    setUsers(100);
    await advance(400);
    await settle();
    expect(costsCalls(fetchMock)).toHaveLength(2);
    expect(result.current.shownUsers).toBe(100);
  });

  it("unmounting in the gap raises no error and sends or announces nothing more", async () => {
    const errors = vi.spyOn(console, "error");
    const gate = deferred();
    const fetchMock = mockApi({ "POST /api/costs": gate.promise });
    const { result, setUsers, onUpdated, unmount } = setup(AUDIT());
    setUsers(100_000);
    await advance(400);
    await inGap(
      () => gate.release(ok(AT_100K())),
      () => onUpdated.mock.calls.length === 1,
      () => unmount(),
      () => result.current.shownUsers,
    );
    await advance(1_000);
    expect(costsCalls(fetchMock)).toHaveLength(1);
    expect(onUpdated).toHaveBeenCalledTimes(1);
    expect(errors).not.toHaveBeenCalled();
  });
});
