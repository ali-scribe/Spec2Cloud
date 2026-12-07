import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { bodyOf, deferred, mockApi } from "../test/fetchMock";
import { capturedReply } from "../test/fixtures";
import { clearSamplePreviewCache, useSamplePreview } from "./useSamplePreview";

const PRESETS = capturedReply("presets");
const CARPOOL = capturedReply("audit-preset-campus-carpool-fyp");
const FOOD = capturedReply("audit-preset-lahore-food-rescue");
const PRESET_NAMES = (PRESETS.body as { presets: { name: string }[] }).presets.map((p) => p.name);

let observers: { callback: IntersectionObserverCallback; observed: Element[]; disconnected: boolean }[] = [];

class FakeObserver {
  entry: (typeof observers)[number];
  constructor(callback: IntersectionObserverCallback) {
    this.entry = { callback, observed: [], disconnected: false };
    observers.push(this.entry);
  }
  observe(el: Element) {
    this.entry.observed.push(el);
  }
  disconnect() {
    this.entry.disconnected = true;
  }
  unobserve() {}
  takeRecords() {
    return [];
  }
}

function intersect(isIntersecting = true) {
  for (const o of observers) {
    if (o.disconnected) continue;
    act(() => {
      o.callback(o.observed.map((target) => ({ target, isIntersecting }) as IntersectionObserverEntry), {} as IntersectionObserver);
    });
  }
}

/** A scroll, preceded by a wheel event when `withInput` (a genuine user scroll). */
function userScroll(withInput = true) {
  act(() => {
    if (withInput) window.dispatchEvent(new Event("wheel"));
    window.dispatchEvent(new Event("scroll"));
  });
}

const calls = (fetchMock: ReturnType<typeof mockApi>) => fetchMock.mock.calls.map(([url, init]) => `${(init?.method ?? "GET").toUpperCase()} ${String(url)}`);

function mount() {
  const hook = renderHook(() => useSamplePreview());
  const el = document.createElement("section");
  document.body.append(el);
  act(() => hook.result.current.rootRef(el));
  return hook;
}

let setItem: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  observers = [];
  clearSamplePreviewCache();
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  setItem = vi.spyOn(Storage.prototype, "setItem");
  document.cookie = "";
});
afterEach(() => {
  setItem.mockRestore();
});

describe("useSamplePreview", () => {
  it("requests nothing at mount and stays idle", async () => {
    const fetchMock = mockApi({ "GET /api/presets": PRESETS, "POST /api/audits": CARPOOL });
    const { result } = mount();
    await act(async () => {});
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.status).toBe("idle");
    expect(observers).toHaveLength(1);
  });

  it("a visible preview at load (the observer's first callback) requests nothing", async () => {
    const fetchMock = mockApi({ "GET /api/presets": PRESETS, "POST /api/audits": CARPOOL });
    const { result } = mount();
    intersect();
    await act(async () => {});
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.status).toBe("idle");
  });

  it("a scroll with no user input before it (scroll restoration, a script) requests nothing", async () => {
    const fetchMock = mockApi({ "GET /api/presets": PRESETS, "POST /api/audits": CARPOOL });
    mount();
    intersect();
    userScroll(false);
    await act(async () => {});
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["wheel", "touchmove", "keydown", "pointerdown"])("each user input (%s) followed by a scroll in view loads", async (type) => {
    const fetchMock = mockApi({ "GET /api/presets": PRESETS, "POST /api/audits": CARPOOL });
    const { result } = mount();
    intersect();
    act(() => {
      window.dispatchEvent(new Event(type));
      window.dispatchEvent(new Event("scroll"));
    });
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(calls(fetchMock)).toEqual(["GET /api/presets", "POST /api/audits"]);
  });

  it("user input without a scroll requests nothing", async () => {
    const fetchMock = mockApi({ "GET /api/presets": PRESETS, "POST /api/audits": CARPOOL });
    mount();
    intersect();
    act(() => {
      window.dispatchEvent(new Event("pointerdown"));
    });
    await act(async () => {});
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("a user scroll while the preview is out of view requests nothing; scrolling it into view loads", async () => {
    const fetchMock = mockApi({ "GET /api/presets": PRESETS, "POST /api/audits": CARPOOL });
    const { result } = mount();
    intersect(false);
    userScroll();
    await act(async () => {});
    expect(fetchMock).not.toHaveBeenCalled();
    intersect(true);
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(calls(fetchMock)).toEqual(["GET /api/presets", "POST /api/audits"]);
  });

  it("a user scroll with the preview in view loads presets then the first preset, and stops observing", async () => {
    const gate = deferred();
    const fetchMock = mockApi({ "GET /api/presets": PRESETS, "POST /api/audits": gate.promise });
    const { result } = mount();
    intersect();
    userScroll();
    await waitFor(() => expect(result.current.status).toBe("loading"));
    await waitFor(() => expect(calls(fetchMock)).toEqual(["GET /api/presets", "POST /api/audits"]));
    expect(bodyOf(fetchMock, 1)).toStrictEqual({ preset: PRESET_NAMES[0] });
    expect(observers.every((o) => o.disconnected)).toBe(true);
    await act(async () => gate.release(CARPOOL));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.selectedPreset).toBe(PRESET_NAMES[0]);
    expect(result.current.result?.audit.project_name).toBe((CARPOOL.body as { audit: { project_name: string } }).audit.project_name);
    expect(result.current.presets?.presets.map((p) => p.name)).toEqual(PRESET_NAMES);
  });

  it("focus (activate) loads it too, only once", async () => {
    const fetchMock = mockApi({ "GET /api/presets": PRESETS, "POST /api/audits": CARPOOL });
    const { result } = mount();
    act(() => result.current.activate());
    act(() => result.current.activate());
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(calls(fetchMock)).toEqual(["GET /api/presets", "POST /api/audits"]);
  });

  it("scroll, focus and Explore together make one presets and one audit request", async () => {
    const fetchMock = mockApi({ "GET /api/presets": PRESETS, "POST /api/audits": CARPOOL });
    const { result } = mount();
    intersect();
    userScroll();
    act(() => result.current.activate());
    userScroll();
    intersect();
    act(() => result.current.activate());
    await waitFor(() => expect(result.current.status).toBe("ready"));
    await act(async () => {});
    expect(calls(fetchMock)).toEqual(["GET /api/presets", "POST /api/audits"]);
  });

  it("caches each preset for the visit: switching back makes no request, a remount reuses the cache", async () => {
    const fetchMock = mockApi({ "GET /api/presets": PRESETS, "POST /api/audits": [CARPOOL, FOOD] });
    const first = mount();
    act(() => first.result.current.activate());
    await waitFor(() => expect(first.result.current.status).toBe("ready"));
    act(() => first.result.current.selectPreset(PRESET_NAMES[1] as string));
    await waitFor(() => expect(first.result.current.selectedPreset).toBe(PRESET_NAMES[1]));
    await waitFor(() => expect(first.result.current.status).toBe("ready"));
    act(() => first.result.current.selectPreset(PRESET_NAMES[0] as string));
    await waitFor(() => expect(first.result.current.selectedPreset).toBe(PRESET_NAMES[0]));
    expect(first.result.current.status).toBe("ready");
    expect(calls(fetchMock)).toEqual(["GET /api/presets", "POST /api/audits", "POST /api/audits"]);
    first.unmount();

    const second = mount();
    act(() => second.result.current.activate());
    await waitFor(() => expect(second.result.current.status).toBe("ready"));
    expect(calls(fetchMock)).toHaveLength(3);
  });

  it("writes nothing to localStorage, sessionStorage or cookies", async () => {
    mockApi({ "GET /api/presets": PRESETS, "POST /api/audits": CARPOOL });
    const { result } = mount();
    act(() => result.current.activate());
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(setItem).not.toHaveBeenCalled();
    expect(document.cookie).toBe("");
  });

  it("a presets failure gives error and is not cached", async () => {
    const fetchMock = mockApi({ "GET /api/presets": [new TypeError("Failed to fetch"), PRESETS], "POST /api/audits": CARPOOL });
    const first = mount();
    act(() => first.result.current.activate());
    await waitFor(() => expect(first.result.current.status).toBe("error"));
    expect(first.result.current.error?.kind).toBe("client_network");
    expect(first.result.current.result).toBeNull();
    first.unmount();
    const second = mount();
    act(() => second.result.current.activate());
    await waitFor(() => expect(second.result.current.status).toBe("ready"));
    expect(calls(fetchMock).filter((c) => c === "GET /api/presets")).toHaveLength(2);
  });

  it("an audit error gives error with the API error", async () => {
    mockApi({ "GET /api/presets": PRESETS, "POST /api/audits": capturedReply("error-500-unknown") });
    const { result } = mount();
    act(() => result.current.activate());
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error).not.toBeNull();
    expect(result.current.result).toBeNull();
  });

  it("unmounting aborts the request in flight", async () => {
    const fetchMock = mockApi({ "GET /api/presets": PRESETS, "POST /api/audits": "pending" });
    const { result, unmount } = mount();
    act(() => result.current.activate());
    await waitFor(() => expect(calls(fetchMock)).toHaveLength(2));
    const signal = fetchMock.mock.calls[1]?.[1]?.signal as AbortSignal;
    unmount();
    expect(signal.aborted).toBe(true);
  });
});
