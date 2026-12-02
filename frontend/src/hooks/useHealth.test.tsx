import { renderHook, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { describe, expect, it } from "vitest";

import { callOf, mockFetch } from "../test/fetchMock";
import { healthFixture } from "../test/fixtures";
import { useHealth } from "./useHealth";

describe("useHealth", () => {
  it("makes one GET /api/health and returns the response", async () => {
    const fetchMock = mockFetch({ status: 200, body: healthFixture("health") });
    const { result } = renderHook(() => useHealth());
    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current).toEqual({ status: "ready", health: healthFixture("health") });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = callOf(fetchMock);
    expect(url).toBe("/api/health");
    expect(init.method).toBe("GET");
  });

  it("does not request again on re-render", async () => {
    const fetchMock = mockFetch({ status: 200, body: healthFixture("health-configured") });
    const { result, rerender } = renderHook(() => useHealth());
    await waitFor(() => expect(result.current.status).toBe("ready"));
    rerender();
    rerender();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reports a network failure as an error with its kind", async () => {
    mockFetch(new TypeError("Failed to fetch"));
    const { result } = renderHook(() => useHealth());
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.status === "error" && result.current.error.kind).toBe("client_network");
  });

  it("reports a malformed body as invalid_response, never as ready", async () => {
    mockFetch({ status: 200, body: { status: "ok" } });
    const { result } = renderHook(() => useHealth());
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.status === "error" && result.current.error.kind).toBe("invalid_response");
  });

  it("aborts the request on unmount and does not update afterwards", () => {
    const fetchMock = mockFetch({ status: 200, body: healthFixture("health") });
    const { result, unmount } = renderHook(() => useHealth());
    const [, init] = callOf(fetchMock);
    expect(init.signal?.aborted).toBe(false);
    unmount();
    expect(init.signal?.aborted).toBe(true);
    expect(result.current.status).toBe("loading");
  });

  // The duplicate request is the development-only StrictMode check
  // (mount, unmount, mount). Production sends one request.
  it("under StrictMode aborts the first request and keeps only the second reply", async () => {
    const second = healthFixture("health-configured");
    const fetchMock = mockFetch(
      { status: 200, body: healthFixture("health") },
      { status: 200, body: second },
    );
    const { result } = renderHook(() => useHealth(), { wrapper: StrictMode });
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(callOf(fetchMock, 0)[1].signal?.aborted).toBe(true);
    expect(callOf(fetchMock, 1)[1].signal?.aborted).toBe(false);
    expect(result.current).toEqual({ status: "ready", health: second });
  });
});
