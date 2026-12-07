import { afterEach, describe, expect, it, vi } from "vitest";

import { REDUCED_MOTION_QUERY } from "./motion";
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

  it("skips the transition under reduced motion", () => {
    stubReduced(true);
    const navigate = vi.fn();
    const start = vi.fn();
    navigateWithTransition(navigate, "/plan", fakeDoc(start));
    expect(start).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith("/plan");
  });
});
