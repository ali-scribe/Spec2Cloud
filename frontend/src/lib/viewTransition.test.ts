import { afterEach, describe, expect, it, vi } from "vitest";

import { DURATION_MS, EASING, REDUCED_MOTION_QUERY } from "./motion";
import { canUseViewTransition, navigateWithTransition } from "./viewTransition";

function fakeDoc(start?: (update: () => void) => unknown): Document {
  return (start ? { startViewTransition: start } : {}) as unknown as Document;
}

function stubReduced(reduced: boolean) {
  vi.stubGlobal("matchMedia", (media: string) => ({ media, matches: reduced && media === REDUCED_MOTION_QUERY }));
}

afterEach(() => vi.unstubAllGlobals());

describe("navigateWithTransition", () => {
  it("navigates plainly when the API is missing", () => {
    stubReduced(false);
    const navigate = vi.fn();
    expect(canUseViewTransition(fakeDoc())).toBe(false);
    navigateWithTransition(navigate, "/plan", fakeDoc());
    expect(navigate).toHaveBeenCalledWith("/plan");
  });

  it("navigates inside startViewTransition when present", () => {
    stubReduced(false);
    const navigate = vi.fn();
    const start = vi.fn((update: () => void) => update());
    navigateWithTransition(navigate, "/plan?preset=A%20B", fakeDoc(start));
    expect(start).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("/plan?preset=A%20B");
  });

  it("times the root crossfade at 300 ms with the standard easing once the transition is ready", async () => {
    stubReduced(false);
    const animate = vi.fn();
    const ready = Promise.resolve();
    const doc = {
      documentElement: { animate },
      startViewTransition: (update: () => void) => {
        update();
        return { ready };
      },
    } as unknown as Document;
    navigateWithTransition(vi.fn(), "/plan", doc);
    await ready;
    await Promise.resolve();
    expect(animate).toHaveBeenCalledTimes(2);
    const pseudo = animate.mock.calls.map((c) => (c[1] as { pseudoElement: string }).pseudoElement);
    expect(pseudo).toEqual(["::view-transition-old(root)", "::view-transition-new(root)"]);
    for (const [frames, options] of animate.mock.calls as [Keyframe[], KeyframeAnimationOptions][]) {
      expect(options).toMatchObject({ duration: DURATION_MS.expressive, easing: EASING.standard });
      for (const k of frames) expect(Object.keys(k)).toEqual(["opacity"]);
    }
    expect((animate.mock.calls[1]?.[0] as Keyframe[])[0]).toEqual({ opacity: 0.6 });
  });

  it("skips the transition under reduced motion", () => {
    stubReduced(true);
    const navigate = vi.fn();
    const start = vi.fn();
    navigateWithTransition(navigate, "/plan", fakeDoc(start));
    expect(start).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith("/plan");
  });
});
