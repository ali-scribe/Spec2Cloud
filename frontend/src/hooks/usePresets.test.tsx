import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { callOf, mockApi } from "../test/fetchMock";
import { capturedReply } from "../test/fixtures";
import { usePresets } from "./usePresets";

describe("usePresets", () => {
  it("makes one GET /api/presets and returns the captured list", async () => {
    const fetchMock = mockApi({ "GET /api/presets": capturedReply("presets") });
    const { result, rerender } = renderHook(() => usePresets());
    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    rerender();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(callOf(fetchMock)).toEqual(["/api/presets", expect.objectContaining({ method: "GET" })]);
    const names = result.current.status === "ready" ? result.current.presets.presets.map((p) => p.name) : [];
    expect(names).toEqual(["Campus Carpool FYP", "Lahore Food Rescue", "E-Commerce MVP"]);
  });

  it("reports a network failure as an error, with no presets", async () => {
    mockApi({ "GET /api/presets": new TypeError("Failed to fetch") });
    const { result } = renderHook(() => usePresets());
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.status === "error" && result.current.error.kind).toBe("client_network");
  });

  it("rejects a malformed list instead of showing it", async () => {
    mockApi({ "GET /api/presets": { status: 200, body: { presets: [{ name: 1 }] } } });
    const { result } = renderHook(() => usePresets());
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.status === "error" && result.current.error.kind).toBe("invalid_response");
  });

  it("aborts on unmount", () => {
    const fetchMock = mockApi({ "GET /api/presets": "pending" });
    const { unmount } = renderHook(() => usePresets());
    const [, init] = callOf(fetchMock);
    unmount();
    expect(init.signal?.aborted).toBe(true);
  });
});
