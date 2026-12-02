/**
 * Shared class strings for the base controls. Values come from the tokens in
 * src/styles/index.css (DESIGN-SYSTEM.md sections 10 and 11).
 */

/** 2 px focus ring in the focus token, 2 px offset (Requirement 9.2). */
export const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** Every interactive target is at least 24 x 24 px (WCAG 2.5.8, Requirement 9.9). */
export const MIN_TARGET = "min-h-6 min-w-6";

/** Join class names, skipping empty values. */
export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}