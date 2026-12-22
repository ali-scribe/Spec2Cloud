/**
 * Shared motion helpers for Task 16.1 (Requirement 14; DESIGN-SYSTEM.md 9).
 *
 * Every helper uses the Web Animations API on `opacity` and `transform` only,
 * with durations from the motion tokens (lib/motion.ts). Each one:
 * - does nothing when `element.animate` is missing (jsdom, old browsers),
 *   when reduced motion is requested, or when the duration is 0;
 * - returns the Animation (or a cancel function) so callers cancel it on
 *   unmount or when a newer change replaces it;
 * - leaves the element's own static style as the finished state, so a
 *   skipped or cancelled animation always shows the correct content.
 */
import { useLayoutEffect, useRef, useState, type RefObject } from "react";

import {
  EASING,
  PROGRESS_CYCLE_MS,
  STAGGER_MAX_ITEMS,
  STAGGER_MS,
  durationMs,
  prefersReducedMotion,
  type DurationToken,
} from "./motion";

/** The progress cycle lives in lib/motion.ts with the other timing values; re-exported for existing imports. */
export { PROGRESS_CYCLE_MS };
/** Static width of the progress segment when it does not move (reduced motion). */
export const PROGRESS_STATIC_SCALE = 0.33;
/** Exits are about 30 % shorter than entries and never below 100 ms (DESIGN-SYSTEM.md 9.2). */
export const EXIT_MIN_MS = 100;
/** Content is readable from the first frame: entrances start at this opacity or higher. */
export const ENTER_OPACITY = 0.6;
/** Overlay entrance shift, within the 8 px limit. */
export const SHIFT_PX = 4;
export const DRAWER_SHIFT_PX = 8;
/** Caps for measured or sampled motion. */
export const MAX_FLIP_ITEMS = 15;
export const MAX_MARKER_EDGES = 30;
export const MARKER_SAMPLES = 12;

export type Cancel = () => void;

export interface PlayOptions {
  duration: number;
  delay?: number;
  easing?: string;
  iterations?: number;
  fill?: FillMode;
}

/** Starts one animation, or returns null when motion is not possible or not wanted. */
export function play(element: Element | null | undefined, keyframes: Keyframe[], options: PlayOptions): Animation | null {
  if (!element || typeof element.animate !== "function" || options.duration <= 0 || prefersReducedMotion()) return null;
  return element.animate(keyframes, {
    duration: options.duration,
    delay: options.delay ?? 0,
    easing: options.easing ?? EASING.standard,
    iterations: options.iterations ?? 1,
    fill: options.fill ?? "none",
  });
}

export function cancelAll(animations: readonly (Animation | null)[]): void {
  for (const a of animations) a?.cancel();
}

/** The exit duration for an entrance token: 0 under reduced motion. */
export function exitDurationMs(token: DurationToken, reduced: boolean = prefersReducedMotion()): number {
  const enter = durationMs(token, reduced);
  return enter === 0 ? 0 : Math.max(EXIT_MIN_MS, Math.round(enter * 0.7));
}

export type Axis = "y" | "x";

function shift(axis: Axis, px: number): string {
  return axis === "y" ? `translateY(${px}px)` : `translateX(${px}px)`;
}

/** Fade in from 0.6 and move into place by `px` (negative moves down from above). */
export function enterKeyframes(axis: Axis, px: number): Keyframe[] {
  return [
    { opacity: ENTER_OPACITY, transform: shift(axis, px) },
    { opacity: 1, transform: "none" },
  ];
}

export function exitKeyframes(axis: Axis, px: number): Keyframe[] {
  return [
    { opacity: 1, transform: "none" },
    { opacity: 0, transform: shift(axis, px) },
  ];
}

/** Skeleton-to-content reveal: children fade 0.6 to 1, staggered 40 ms, counted for at most 6 rows. */
export function revealChildren(root: Element | null | undefined, maxItems: number = STAGGER_MAX_ITEMS): Cancel {
  if (!root) return () => undefined;
  const running = [...root.children].map((child, index) =>
    play(child, [{ opacity: ENTER_OPACITY }, { opacity: 1 }], {
      duration: durationMs("base"),
      delay: Math.min(index, maxItems - 1) * STAGGER_MS,
      easing: EASING.out,
      fill: "backwards",
    }),
  );
  return () => cancelAll(running);
}

/** Reveal one element (opacity 0.6 to 1 over `base`). */
export function reveal(element: Element | null | undefined): Animation | null {
  return play(element, [{ opacity: ENTER_OPACITY }, { opacity: 1 }], { duration: durationMs("base"), easing: EASING.out });
}

export interface Box {
  left: number;
  width: number;
}

/**
 * Vertical FLIP for reordered list rows (redesign-shell-and-cost,
 * Requirement 9): the DOM order changes at once; every group whose row moved
 * animates from its old top to its new one with translateY only, over the
 * slow token. At most MAX_FLIP_ITEMS groups animate (more animates none);
 * reduced motion animates nothing (play refuses). Because transforms on
 * table rows are unreliable across engines, the caller marks a row AND its
 * companion rows (an open details row) with the same data-flip-id, and every
 * element of the group animates together, which reads as the row moving.
 */
export interface FlipListOptions {
  /** The element that contains the [data-flip-id] groups (the tbody). */
  root: RefObject<HTMLElement | null>;
  /** The ordered row keys; any change runs one FLIP pass. */
  ids: readonly string[];
}

export function useFlipList({ root, ids }: FlipListOptions): void {
  const tops = useRef(new Map<string, number>());
  const running = useRef<Animation[]>([]);
  useLayoutEffect(() => {
    const container = root.current;
    const store = tops.current;
    const before = new Map(store);
    const groups = new Map<string, Element[]>();
    if (container) {
      for (const el of Array.from(container.querySelectorAll<HTMLElement>("[data-flip-id]"))) {
        const key = el.dataset.flipId ?? "";
        const list = groups.get(key) ?? [];
        list.push(el);
        groups.set(key, list);
      }
    }
    const measured = new Map<string, number>();
    for (const [key, els] of groups) measured.set(key, els[0]?.getBoundingClientRect().top ?? 0);

    const moving = [...measured.keys()].filter(
      (key) => before.has(key) && Math.abs((before.get(key) ?? 0) - (measured.get(key) ?? 0)) > 0.5,
    );
    cancelAll(running.current);
    running.current = [];
    if (moving.length > 0 && moving.length <= MAX_FLIP_ITEMS) {
      for (const key of moving) {
        const dy = (before.get(key) ?? 0) - (measured.get(key) ?? 0);
        for (const el of groups.get(key) ?? []) {
          const animation = play(el, [{ transform: `translateY(${dy}px)` }, { transform: "none" }], {
            duration: durationMs("slow"),
            easing: EASING.standard,
          });
          if (animation) running.current.push(animation);
        }
      }
    }
    store.clear();
    for (const [key, top] of measured) store.set(key, top);
    return () => {
      cancelAll(running.current);
      running.current = [];
    };
  }, [root, ids]);
}


/**
 * FLIP: the element already has its new layout; it animates from where it
 * was (`previous`) to where it is (`next`) with translateX and scaleX only.
 * The element needs `transform-origin: left`. Returns null when nothing moved.
 */
export function flipFrom(element: Element | null | undefined, previous: Box, next: Box, translate: boolean): Animation | null {
  if (next.width <= 0) return null;
  const sx = previous.width / next.width;
  const dx = translate ? previous.left - next.left : 0;
  if (!Number.isFinite(sx) || !Number.isFinite(dx)) return null;
  if (Math.abs(sx - 1) < 0.001 && Math.abs(dx) < 0.5) return null;
  return play(element, [{ transform: `translateX(${dx}px) scaleX(${sx})` }, { transform: "none" }], {
    duration: durationMs("slow"),
    easing: EASING.standard,
  });
}

/** The indeterminate progress sweep: scaleX 0 to 1 from the left, then fade; repeats only while it runs. */
export function startProgress(element: Element | null | undefined): Animation | null {
  return play(
    element,
    [
      { transform: "scaleX(0)", opacity: 1, offset: 0 },
      { transform: "scaleX(1)", opacity: 1, offset: 0.75 },
      { transform: "scaleX(1)", opacity: 0, offset: 1 },
    ],
    { duration: PROGRESS_CYCLE_MS, iterations: Infinity, easing: EASING.standard },
  );
}

type PathLike = Element & { getTotalLength?: () => number; getPointAtLength?: (distance: number) => { x: number; y: number } };

/** One pass of a marker along an SVG path (12 sampled points), then it fades; never repeats. */
export function travelAlong(path: PathLike | null | undefined, marker: Element | null | undefined, delay = 0): Animation | null {
  if (!path || typeof path.getTotalLength !== "function" || typeof path.getPointAtLength !== "function") return null;
  const length = path.getTotalLength();
  if (!Number.isFinite(length) || length <= 0) return null;
  const frames: Keyframe[] = [];
  for (let i = 0; i < MARKER_SAMPLES; i += 1) {
    const p = path.getPointAtLength((length * i) / (MARKER_SAMPLES - 1));
    frames.push({ transform: `translate(${p.x}px, ${p.y}px)`, opacity: 1, offset: (0.9 * i) / (MARKER_SAMPLES - 1) });
  }
  const end = path.getPointAtLength(length);
  frames.push({ transform: `translate(${end.x}px, ${end.y}px)`, opacity: 0, offset: 1 });
  return play(marker, frames, { duration: durationMs("travel"), delay, easing: EASING.standard });
}

export interface EnterExitMotion {
  enter: Keyframe[];
  exit: Keyframe[];
  enterToken: DurationToken;
  exitToken: DurationToken;
}

/**
 * Keeps an overlay mounted while it animates out. `present` says whether to
 * render it; `closing` is true during the exit (render it `inert`). Without
 * motion (reduced motion, no Web Animations API) it closes at once.
 * Opening plays the entrance; the first render does not animate.
 */
export function useEnterExit<T extends Element>(
  open: boolean,
  ref: RefObject<T | null>,
  { enter, exit, enterToken, exitToken }: EnterExitMotion,
): { present: boolean; closing: boolean } {
  const [present, setPresent] = useState(open);
  const exitMs = exitDurationMs(exitToken);
  const canExit = exitMs > 0 && typeof Element !== "undefined" && typeof Element.prototype.animate === "function";
  if (open && !present) setPresent(true);
  if (!open && present && !canExit) setPresent(false);
  const closing = present && !open;

  const wasOpen = useRef(open);
  useLayoutEffect(() => {
    const before = wasOpen.current;
    wasOpen.current = open;
    if (!open || before) return;
    const a = play(ref.current, enter, { duration: durationMs(enterToken), easing: EASING.out });
    return () => a?.cancel();
  }, [open, ref, enter, enterToken]);

  useLayoutEffect(() => {
    if (!closing) return;
    const a = play(ref.current, exit, { duration: exitMs, easing: EASING.in, fill: "forwards" });
    const timer = setTimeout(() => setPresent(false), exitMs);
    return () => {
      clearTimeout(timer);
      a?.cancel();
    };
  }, [closing, exitMs, ref, exit]);

  return { present, closing };
}
