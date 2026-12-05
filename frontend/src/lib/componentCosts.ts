/**
 * Component-to-cost join (Requirements 17.5, 17.6; design.md "B2").
 *
 * A cost line belongs to a component only when `line.service_name` is
 * exactly equal (===) to `component.cloud_service`: no trimming, no case
 * folding, no substring and no similarity. A diagram node is never joined to
 * anything (Requirement 17.7): node labels and component names share no key.
 */
import type { Component, FreeTierStep, LineCost } from "../api/types";

export const NO_PRICED_LINES = "No priced lines for this service";

export function linesForComponent(component: Pick<Component, "cloud_service">, lines: readonly LineCost[]): LineCost[] {
  return lines.filter((line) => line.service_name === component.cloud_service);
}

/** The free-path step for the same service, by the same exact rule, or null. */
export function freeStepForComponent(
  component: Pick<Component, "cloud_service">,
  steps: readonly FreeTierStep[],
): FreeTierStep | null {
  return steps.find((step) => step.service_name === component.cloud_service) ?? null;
}
