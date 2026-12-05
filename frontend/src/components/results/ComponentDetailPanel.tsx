/**
 * Detail of one component (Requirements 17.5, 17.6, 17.12; DESIGN-SYSTEM.md
 * 7.2): name, cloud service, category word and marker, purpose, then the
 * cost lines whose `service_name` equals the component's `cloud_service`
 * exactly, each with its API amount and status words, and the free-path step
 * for the same service when one matches exactly. Nothing is computed.
 */
import type { Component, FreeTierStep, LineCost } from "../../api";
import { NO_PRICED_LINES, freeStepForComponent, linesForComponent } from "../../lib/componentCosts";
import { pricingItemName } from "../../lib/costs";
import { formatUsd } from "../../lib/format";
import { Button } from "../ui/Button";
import { CategoryMarker } from "../ui/CategoryMarker";
import { EvidenceMarker } from "../ui/EvidenceMarker";

export const SHOW_COST_LABEL = "Show cost in Line items";

export interface ComponentDetailPanelProps {
  component: Component;
  lines: readonly LineCost[];
  steps: readonly FreeTierStep[];
  /** Move to S-02 filtered to this exact service (the workspace wires it). Hidden when absent. */
  onShowCost?: (cloudService: string) => void;
  /** Whether the panel renders its own heading (false inside a Drawer, which has one). */
  withHeading?: boolean;
}

export function ComponentDetailPanel({ component, lines, steps, onShowCost, withHeading = true }: ComponentDetailPanelProps) {
  const matched = linesForComponent(component, lines);
  const step = freeStepForComponent(component, steps);
  return (
    <div className="flex flex-col gap-3 text-sm" data-component-detail="">
      {withHeading && <h3 className="text-base font-semibold">{component.name}</h3>}
      <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1">
        <dt className="text-text-2">Cloud service</dt>
        <dd>{component.cloud_service}</dd>
        <dt className="text-text-2">Category</dt>
        <dd>
          <CategoryMarker category={component.category} />
        </dd>
        <dt className="text-text-2">Purpose</dt>
        <dd>{component.purpose}</dd>
      </dl>
      <div>
        <h4 className="font-semibold">Cost lines for {component.cloud_service}</h4>
        {matched.length === 0 ? (
          <p className="mt-1 text-text-2" data-no-priced-lines="">
            {NO_PRICED_LINES}
          </p>
        ) : (
          <ul className="mt-1 flex flex-col gap-1">
            {matched.map((line) => (
              <li key={line.pricing_key} className="flex flex-col">
                <span>{pricingItemName(line.pricing_key)}</span>
                <EvidenceMarker status={line.status} amountText={formatUsd(line.net_cost_usd)} />
              </li>
            ))}
          </ul>
        )}
      </div>
      {step && (
        <div data-free-step="">
          <h4 className="font-semibold">Free path for {step.service_name}</h4>
          <p className="mt-1">{step.alternative}</p>
          <p className="mt-1 text-text-2">{step.limits_and_overage}</p>
        </div>
      )}
      {onShowCost && matched.length > 0 && (
        <div>
          <Button variant="secondary" onClick={() => onShowCost(component.cloud_service)}>
            {SHOW_COST_LABEL}
          </Button>
        </div>
      )}
    </div>
  );
}
