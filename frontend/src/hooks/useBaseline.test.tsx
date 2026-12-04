import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { bodyOf, callOf, mockApi } from "../test/fetchMock";
import { auditFixture, costFixture } from "../test/fixtures";
import { useBaseline } from "./useBaseline";

const costsCalls = (fn: ReturnType<typeof mockApi>) => fn.mock.calls.filter(([url]) => String(url) === "/api/costs");

describe("useBaseline", () => {
  it("uses the audit's own costs at 5,000 users and makes no request", () => {
    const fetchMock = mockApi({});
    const audit = auditFixture("audit-preset-campus-carpool-fyp");
    const { result, rerender } = renderHook(() => useBaseline(audit));
    rerender();
    expect(result.current).toEqual({ status: "ready", baseline: audit.costs });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fetches the 5,000-user baseline once for another users value, with the audit's usage", async () => {
    const baseline = auditFixture("audit-preset-campus-carpool-fyp").costs;
    const fetchMock = mockApi({ "POST /api/costs": { status: 200, body: baseline } });
    const audit = auditFixture("audit-preset-campus-carpool-fyp-20000");
    const { result, rerender } = renderHook(() => useBaseline(audit));
    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    rerender();
    rerender();
    expect(costsCalls(fetchMock)).toHaveLength(1);
    expect(bodyOf(fetchMock)).toStrictEqual({ usage: audit.audit.usage, users: 5_000 });
    expect(result.current.status === "ready" && result.current.baseline.summary.users).toBe(5_000);
  });

  it("returns the same object across renders, so memoised sheets do not re-render", async () => {
    mockApi({ "POST /api/costs": { status: 200, body: costFixture("costs-campus-carpool-fyp-100") } });
    const audit = auditFixture("audit-preset-campus-carpool-fyp-20000");
    const { result, rerender } = renderHook(() => useBaseline(audit));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });

  it("reports an error, never a guessed baseline", async () => {
    mockApi({ "POST /api/costs": new TypeError("Failed to fetch") });
    const audit = auditFixture("audit-preset-campus-carpool-fyp-20000");
    const { result } = renderHook(() => useBaseline(audit));
    await waitFor(() => expect(result.current.status).toBe("error"));
  });

  it("aborts on unmount, and is none without a result", () => {
    const fetchMock = mockApi({ "POST /api/costs": "pending" });
    const audit = auditFixture("audit-preset-campus-carpool-fyp-20000");
    const { unmount } = renderHook(() => useBaseline(audit));
    const [, init] = callOf(fetchMock);
    unmount();
    expect(init.signal?.aborted).toBe(true);
    expect(renderHook(() => useBaseline(null)).result.current).toEqual({ status: "none" });
  });
});
