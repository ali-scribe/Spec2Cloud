import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mockColorScheme, resetThemeState } from "../test/matchMedia";
import { THEME_STORAGE_KEY, applyStoredTheme, readStoredTheme, systemTheme, useTheme } from "./useTheme";

beforeEach(resetThemeState);
afterEach(resetThemeState);

describe("useTheme first load", () => {
  it.each(["light", "dark"] as const)("follows a %s OS scheme and sets no data-theme", (scheme) => {
    mockColorScheme(scheme);
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe(scheme);
    expect(result.current.source).toBe("system");
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it("is dark when matchMedia is missing, matching the CSS default", () => {
    expect(systemTheme()).toBe("dark");
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe("dark");
  });

  it("follows OS changes while there is no choice", () => {
    const os = mockColorScheme("dark");
    const { result } = renderHook(() => useTheme());
    act(() => os.set("light"));
    expect(result.current.theme).toBe("light");
  });

  it("uses a stored choice over the OS scheme and applies it", () => {
    mockColorScheme("light");
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe("dark");
    expect(result.current.source).toBe("choice");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it.each(["", "blue", "DARK", "{}"])("ignores an invalid stored value %j", (value) => {
    mockColorScheme("light");
    window.localStorage.setItem(THEME_STORAGE_KEY, value);
    expect(readStoredTheme()).toBeNull();
    expect(renderHook(() => useTheme()).result.current.theme).toBe("light");
  });

  it("applyStoredTheme sets data-theme only when a choice is stored", () => {
    applyStoredTheme();
    expect(document.documentElement.dataset.theme).toBeUndefined();
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    applyStoredTheme();
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});

describe("useTheme toggle", () => {
  it("sets data-theme and writes only the theme key", () => {
    mockColorScheme("light");
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const { result } = renderHook(() => useTheme());

    act(() => result.current.toggle());
    expect(result.current.theme).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");

    act(() => result.current.toggle());
    expect(result.current.theme).toBe("light");
    expect(document.documentElement.dataset.theme).toBe("light");

    expect(setItem.mock.calls).toEqual([
      [THEME_STORAGE_KEY, "dark"],
      [THEME_STORAGE_KEY, "light"],
    ]);
    expect(Object.keys(window.localStorage)).toEqual([THEME_STORAGE_KEY]);
    expect(window.sessionStorage).toHaveLength(0);
    expect(document.cookie).toBe("");
  });

  it("stops following the OS once a choice is made", () => {
    const os = mockColorScheme("light");
    const { result } = renderHook(() => useTheme());
    act(() => result.current.toggle());
    act(() => os.set("light"));
    expect(result.current.theme).toBe("dark");
  });

  it("still switches when storage is blocked", () => {
    mockColorScheme("dark");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    const { result } = renderHook(() => useTheme());
    act(() => result.current.toggle());
    expect(result.current.theme).toBe("light");
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});
