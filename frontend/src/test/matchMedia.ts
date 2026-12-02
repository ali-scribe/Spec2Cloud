// Test helper: a controllable window.matchMedia (jsdom has none).
import { vi } from "vitest";

export interface ColorSchemeMock {
  /** Change the OS scheme and fire "change" on every query created so far. */
  set(scheme: "light" | "dark"): void;
}

export function mockColorScheme(initial: "light" | "dark"): ColorSchemeMock {
  let scheme = initial;
  const queries: { media: string; listeners: Set<() => void> }[] = [];
  const matches = (media: string) => media.includes("prefers-color-scheme: light") && scheme === "light";

  vi.stubGlobal(
    "matchMedia",
    vi.fn((media: string) => {
      const entry = { media, listeners: new Set<() => void>() };
      queries.push(entry);
      return {
        media,
        get matches() {
          return matches(media);
        },
        onchange: null,
        addEventListener: (_type: string, fn: () => void) => entry.listeners.add(fn),
        removeEventListener: (_type: string, fn: () => void) => entry.listeners.delete(fn),
        addListener: (fn: () => void) => entry.listeners.add(fn),
        removeListener: (fn: () => void) => entry.listeners.delete(fn),
        dispatchEvent: () => true,
      };
    }),
  );

  return {
    set(next) {
      scheme = next;
      for (const q of queries) for (const fn of q.listeners) fn();
    },
  };
}

/** Clear everything a theme test can leave behind. */
export function resetThemeState(): void {
  window.localStorage.clear();
  window.sessionStorage.clear();
  delete document.documentElement.dataset.theme;
}
