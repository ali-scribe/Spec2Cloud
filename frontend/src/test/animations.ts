// Test helper: record Element.prototype.animate calls (jsdom has no Web Animations API).
import { vi } from "vitest";

import { REDUCED_MOTION_QUERY } from "../lib/motion";

export interface AnimateCall {
  target: Element;
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
  cancel: ReturnType<typeof vi.fn>;
}

/** Replace Element.prototype.animate with a recorder. Call the returned `restore` after the test. */
export function recordAnimations(): { calls: AnimateCall[]; restore: () => void } {
  const calls: AnimateCall[] = [];
  const original = Element.prototype.animate;
  Element.prototype.animate = function (this: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) {
    const cancel = vi.fn();
    calls.push({ target: this, keyframes, options, cancel });
    return { cancel } as unknown as Animation;
  } as unknown as typeof Element.prototype.animate;
  return {
    calls,
    restore: () => {
      Element.prototype.animate = original;
    },
  };
}

/** Stub matchMedia so only the reduced-motion query answers `reduced`. */
export function stubReducedMotion(reduced: boolean): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((media: string) => ({
      media,
      matches: reduced && media === REDUCED_MOTION_QUERY,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
    })),
  );
}

/** Pixel values of every translate in a keyframe list. */
export function translatePx(keyframes: Keyframe[]): number[] {
  return keyframes.flatMap((k) =>
    [...String(k.transform ?? "").matchAll(/translate[XY]?\(([-\d.]+)px(?:,\s*([-\d.]+)px)?\)/g)].flatMap((m) =>
      [m[1], m[2]].filter((v): v is string => v !== undefined).map(Number),
    ),
  );
}
