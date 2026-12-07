/**
 * Landing-to-planner navigation with the View Transitions API as a
 * progressive enhancement (design.md "Landing page"; Requirement 14.2).
 * Where `document.startViewTransition` is missing, or reduced motion is on,
 * it is a plain navigation. No polyfill, no dependency.
 */
import { flushSync } from "react-dom";

import { prefersReducedMotion } from "./motion";

type TransitionDocument = Document & { startViewTransition?: (update: () => void) => unknown };

/** True when this navigation will use a view transition. */
export function canUseViewTransition(doc: Document = document): boolean {
  return typeof (doc as TransitionDocument).startViewTransition === "function" && !prefersReducedMotion();
}

export function navigateWithTransition(navigate: (to: string) => void, to: string, doc: Document = document): void {
  if (!canUseViewTransition(doc)) {
    navigate(to);
    return;
  }
  // flushSync makes React commit the new route inside the transition's update callback.
  (doc as TransitionDocument).startViewTransition?.call(doc, () => flushSync(() => navigate(to)));
}
