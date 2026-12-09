import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { recordAnimations, stubReducedMotion, translatePx, type AnimateCall } from "../test/animations";
import {
  ENTER_OPACITY,
  EXIT_MIN_MS,
  MARKER_SAMPLES,
  PROGRESS_CYCLE_MS,
  SHIFT_PX,
  enterKeyframes,
  exitDurationMs,
  exitKeyframes,
  flipFrom,
  play,
  revealChildren,
  startProgress,
  travelAlong,
  useEnterExit,
} from "./animate";
import { BAND_LIMITS, DURATION_MS, STAGGER_MS } from "./motion";

let rec: ReturnType<typeof recordAnimations>;
let calls: AnimateCall[];
beforeEach(() => {
  stubReducedMotion(false);
  rec = recordAnimations();
  calls = rec.calls;
});
afterEach(() => {
  rec.restore();
});

const NAMED = new Set(["opacity", "transform", "offset"]);
function onlyNamedProperties(c: AnimateCall) {
  for (const k of c.keyframes) for (const key of Object.keys(k)) expect(NAMED.has(key)).toBe(true);
}

describe("play", () => {
  it("animates with the given options", () => {
    const el = document.createElement("div");
    const a = play(el, [{ opacity: 0.6 }, { opacity: 1 }], { duration: 180 });
    expect(a).not.toBeNull();
    expect(calls[0]?.options).toMatchObject({ duration: 180, iterations: 1, fill: "none" });
  });

  it("does nothing under reduced motion, with no element, or a 0 duration", () => {
    const el = document.createElement("div");
    expect(play(null, [], { duration: 180 })).toBeNull();
    expect(play(el, [], { duration: 0 })).toBeNull();
    stubReducedMotion(true);
    expect(play(el, [], { duration: 180 })).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it("does nothing where the Web Animations API is missing", () => {
    rec.restore();
    const el = document.createElement("div");
    expect(typeof el.animate).not.toBe("function");
    expect(play(el, [{ opacity: 1 }], { duration: 180 })).toBeNull();
  });
});

describe("keyframes and durations", () => {
  it("entrances start at 0.6 opacity or more and move at most 8 px", () => {
    for (const k of [enterKeyframes("y", -SHIFT_PX), enterKeyframes("x", 8)]) {
      expect(Number(k[0]?.opacity)).toBeGreaterThanOrEqual(ENTER_OPACITY);
      for (const px of translatePx(k)) expect(Math.abs(px)).toBeLessThanOrEqual(8);
      expect(k.at(-1)).toEqual({ opacity: 1, transform: "none" });
    }
    for (const px of translatePx(exitKeyframes("x", 8))) expect(Math.abs(px)).toBeLessThanOrEqual(8);
  });

  it("exits are about 30 % shorter than entries, never below 100 ms, and 0 under reduced motion", () => {
    expect(exitDurationMs("fast", false)).toBe(EXIT_MIN_MS);
    expect(exitDurationMs("slow", false)).toBe(182);
    expect(exitDurationMs("base", false)).toBe(126);
    expect(exitDurationMs("slow", true)).toBe(0);
  });
});

describe("revealChildren", () => {
  it("fades each child from 0.6 over base, staggered 40 ms, counted for at most 6 rows", () => {
    const root = document.createElement("div");
    for (let i = 0; i < 8; i += 1) root.append(document.createElement("p"));
    const cancel = revealChildren(root);
    expect(calls).toHaveLength(8);
    calls.forEach((c, i) => {
      onlyNamedProperties(c);
      expect(c.keyframes[0]).toEqual({ opacity: ENTER_OPACITY });
      expect(c.options.duration).toBe(DURATION_MS.base);
      expect(c.options.delay).toBe(Math.min(i, 5) * STAGGER_MS);
    });
    cancel();
    for (const c of calls) expect(c.cancel).toHaveBeenCalled();
  });
});

describe("flipFrom", () => {
  it("animates translateX and scaleX from the old box to none over slow", () => {
    const el = document.createElement("span");
    flipFrom(el, { left: 10, width: 50 }, { left: 30, width: 100 }, true);
    expect(calls[0]?.keyframes).toEqual([{ transform: "translateX(-20px) scaleX(0.5)" }, { transform: "none" }]);
    expect(calls[0]?.options.duration).toBe(DURATION_MS.slow);
  });

  it("scale only when translate is off, and nothing when the box did not change or has no width", () => {
    const el = document.createElement("span");
    flipFrom(el, { left: 10, width: 50 }, { left: 30, width: 100 }, false);
    expect(calls[0]?.keyframes[0]).toEqual({ transform: "translateX(0px) scaleX(0.5)" });
    expect(flipFrom(el, { left: 0, width: 100 }, { left: 0, width: 100 }, true)).toBeNull();
    expect(flipFrom(el, { left: 0, width: 100 }, { left: 0, width: 0 }, true)).toBeNull();
    expect(calls).toHaveLength(1);
  });
});

describe("startProgress", () => {
  it("is a scaleX sweep then fade, 1,200 ms per cycle, looping only while it runs", () => {
    const el = document.createElement("div");
    const a = startProgress(el);
    onlyNamedProperties(calls[0] as AnimateCall);
    expect(calls[0]?.options).toMatchObject({ duration: PROGRESS_CYCLE_MS, iterations: Infinity });
    expect(calls[0]?.keyframes.map((k) => k.transform)).toEqual(["scaleX(0)", "scaleX(1)", "scaleX(1)"]);
    a?.cancel();
    expect(calls[0]?.cancel).toHaveBeenCalled();
  });

  it("does not start under reduced motion", () => {
    stubReducedMotion(true);
    expect(startProgress(document.createElement("div"))).toBeNull();
  });
});

describe("travelAlong", () => {
  it("samples 12 points along the path once, over travel, then fades", () => {
    const path = Object.assign(document.createElementNS("http://www.w3.org/2000/svg", "path"), {
      getTotalLength: () => 110,
      getPointAtLength: (d: number) => ({ x: d, y: d / 2 }),
    });
    const marker = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    travelAlong(path, marker, 40);
    const c = calls[0] as AnimateCall;
    onlyNamedProperties(c);
    expect(c.keyframes).toHaveLength(MARKER_SAMPLES + 1);
    expect(c.keyframes[0]?.transform).toBe("translate(0px, 0px)");
    expect(c.keyframes.at(-1)).toMatchObject({ opacity: 0, offset: 1 });
    expect(c.options).toMatchObject({ duration: DURATION_MS.travel, delay: 40, iterations: 1 });
    const [lo, hi] = BAND_LIMITS.expressive;
    expect(Number(c.options.duration)).toBeGreaterThanOrEqual(lo);
    expect(Number(c.options.duration)).toBeLessThanOrEqual(hi);
  });

  it("does nothing where path measurement is missing", () => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    expect(travelAlong(path, document.createElement("span"))).toBeNull();
  });
});

describe("useEnterExit", () => {
  function setup(initial: boolean) {
    const el = document.createElement("div");
    const ref = { current: el };
    const motion = { enter: enterKeyframes("y", -SHIFT_PX), exit: exitKeyframes("y", -SHIFT_PX), enterToken: "fast" as const, exitToken: "fast" as const };
    return renderHook((open: boolean) => useEnterExit(open, ref, motion), { initialProps: initial });
  }

  it("does not animate the first render, plays the entrance on open, and keeps the element during the exit", () => {
    vi.useFakeTimers();
    try {
      const { result, rerender } = setup(false);
      expect(result.current).toEqual({ present: false, closing: false });
      expect(calls).toHaveLength(0);
      rerender(true);
      expect(result.current).toEqual({ present: true, closing: false });
      expect(calls[0]?.options).toMatchObject({ duration: DURATION_MS.fast });
      rerender(false);
      expect(result.current).toEqual({ present: true, closing: true });
      expect(calls[1]?.options).toMatchObject({ duration: EXIT_MIN_MS });
      act(() => vi.advanceTimersByTime(EXIT_MIN_MS));
      expect(result.current).toEqual({ present: false, closing: false });
    } finally {
      vi.useRealTimers();
    }
  });

  it("reopening during the exit cancels it and plays the entrance again", () => {
    const { result, rerender } = setup(true);
    expect(calls).toHaveLength(0);
    rerender(false);
    rerender(true);
    expect(result.current).toEqual({ present: true, closing: false });
    expect(calls[0]?.cancel).toHaveBeenCalled();
    expect(calls[1]?.keyframes[0]).toMatchObject({ opacity: ENTER_OPACITY });
  });

  it("closes at once under reduced motion or without the Web Animations API", () => {
    stubReducedMotion(true);
    const a = setup(true);
    a.rerender(false);
    expect(a.result.current.present).toBe(false);
    stubReducedMotion(false);
    rec.restore();
    const b = setup(true);
    b.rerender(false);
    expect(b.result.current.present).toBe(false);
  });

  it("cancels on unmount", () => {
    const { rerender, unmount } = setup(false);
    rerender(true);
    unmount();
    expect(calls[0]?.cancel).toHaveBeenCalled();
  });
});
