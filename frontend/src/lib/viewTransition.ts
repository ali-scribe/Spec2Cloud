/**
 * Landing-to-planner navigation with the View Transitions API as a
 * progressive enhancement (design.md "Landing page"; Requirement 14.2).
 * Where `document.startViewTransition` is missing, or reduced motion is on,
 * it is a plain navigation. No polyfill, no dependency.
 *
 * Timing: once the transition is ready, the root crossfade is driven by the
 * Web Animations API on the `::view-transition-old(root)` and
 * `::view-transition-new(root)` pseudo-elements, over the `expressive` token
 * (300 ms) with the standard easing. The new view starts at 0.6 opacity, so
 * content is readable from the first frame. No CSS changes are needed.
 */
import { flushSync } from "react-dom";

import { DURATION_MS, EASING, prefersReducedMotion } from "./motion";

interface TransitionLike {
  ready?: Promise<unknown>;
}

type TransitionDocument = Document & { startViewTransition?: (update: () => void) => TransitionLike | undefined };

/** True when this navigation will use a view transition. */
export function canUseViewTransition(doc: Document = document): boolean {
  return typeof (doc as TransitionDocument).startViewTransition === "function" && !prefersReducedMotion();
}

/** Applies the 300 ms crossfade timing to a ready view transition. Safe where pseudo-element animation is missing. */
export function timeViewTransition(doc: Document, transition: TransitionLike | undefined): void {
  const root = doc.documentElement as (HTMLElement & { animate?: HTMLElement["animate"] }) | null;
  if (!transition?.ready || !root || typeof root.animate !== "function") return;
  const options = { duration: DURATION_MS.expressive, easing: EASING.standard };
  transition.ready
    .then(() => {
      root.animate([{ opacity: 1 }, { opacity: 0 }], { ...options, pseudoElement: "::view-transition-old(root)" });
      root.animate([{ opacity: 0.6 }, { opacity: 1 }], { ...options, pseudoElement: "::view-transition-new(root)" });
    })
    .catch(() => undefined);
}

export function navigateWithTransition(navigate: (to: string) => void, to: string, doc: Document = document): void {
  if (!canUseViewTransition(doc)) {
    navigate(to);
    return;
  }
  // flushSync makes React commit the new route inside the transition's update callback.
  const transition = (doc as TransitionDocument).startViewTransition?.call(doc, () => flushSync(() => navigate(to)));
  timeViewTransition(doc, transition);
}
