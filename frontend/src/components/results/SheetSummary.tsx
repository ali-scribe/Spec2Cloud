/**
 * S-01 Summary (Requirements 4.3-4.6, 15.9-15.11; DESIGN-SYSTEM.md 8.1).
 * The PKR figure, its summary label and captions, the USD line with the rate
 * label, the partial-estimate notice, the fallback-rate warning and the four
 * key figures with their (i) popovers. Every string comes from buildCostView
 * or the audit; nothing is calculated here. The composition bar (task 12.1)
 * and the baseline comparison (task 12.4) follow the PKR figure.
 */
import type { ReactNode } from "react";

import type { CostResult } from "../../api";
import type { BaselineState } from "../../hooks/useBaseline";
import type { AuditView } from "../../lib/audit";
import { Badge } from "../ui/Badge";
import { SeverityMarker } from "../ui/SeverityMarker";
import { BulletGraph } from "./BulletGraph";
import { CompositionBar } from "./CompositionBar";
import { InfoPopover } from "./InfoPopover";
import { MoneyFigure } from "./MoneyFigure";
import { JumpLink } from "./JumpLink";
import { Sheet } from "./Sheet";
import { sheetDomId } from "./sheets";

export const KEY_FIGURES = {
  monthly: {
    label: "Monthly cost (PKR)",
    field: "costs.summary.net_known_pkr",
    assumption:
      "Known cost after free allowances, in PKR at the shown rate. Services without a checked price are not included.",
  },
  priced: {
    label: "Priced services",
    field: "costs.coverage.priced_services",
    assumption: "A service counts as priced when every one of its lines has a known cost.",
  },
  usd: {
    label: "Known cost (USD)",
    field: "costs.summary.net_known_usd",
    assumption: "The sum of the lines with a known price, after free allowances. Unknown lines are left out, not counted as zero.",
  },
  risk: {
    label: "Highest risk",
    field: "highest_severity",
    assumption: "The most severe of the three risks in this result. Gemini writes them for a description; a sample has its own.",
  },
} as const;

function Figure({
  figure,
  children,
}: {
  figure: (typeof KEY_FIGURES)[keyof typeof KEY_FIGURES];
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 py-2 sm:px-4 sm:first:pl-0" data-key-figure={figure.field}>
      <dt className="flex items-center gap-1 text-xs text-text-2">
        <span>{figure.label}</span>
        <InfoPopover figure={figure.label} field={figure.field} assumption={figure.assumption} />
      </dt>
      <dd className="text-base">{children}</dd>
    </div>
  );
}

export interface SheetSummaryProps {
  view: AuditView;
  /** The CostResult behind `view.costs` (for the bar and the baseline graph). */
  costResult: CostResult;
  baseline: BaselineState;
  selectedKey: string | null;
  onSelect: (pricingKey: string | null) => void;
  /** Segments outlined for a selected service or component. */
  outlinedKeys?: ReadonlySet<string>;
  onShowInTable?: (pricingKey: string) => void;
  busy?: boolean;
  /** Figures are dimmed while a reprice is pending or running (Requirement 6.5). */
  dimmed?: boolean;
}

export function SheetSummary({
  view,
  costResult,
  baseline,
  selectedKey,
  onSelect,
  outlinedKeys,
  onShowInTable,
  busy,
  dimmed = false,
}: SheetSummaryProps) {
  const { costs } = view;
  return (
    <Sheet id="S-01" busy={busy}>
      <div className={dimmed ? "opacity-60" : undefined} data-dimmed={dimmed || undefined}>
      <p className="text-sm font-semibold" data-summary-label="">
        {costs.label}
      </p>
      <p className="mt-1 font-mono text-figure tabular-nums">
        <MoneyFigure value={costs.pkr} name="pkr" />
      </p>
      <p className="mt-1 font-mono text-sm tabular-nums text-text-2" data-usd-caption="">
        {costs.usdCaption}
      </p>
      {costs.captions.map((caption) => (
        <p key={caption} className="mt-2 max-w-prose text-sm text-text">
          {caption}
        </p>
      ))}
      {costs.partialNotice && (
        <p className="mt-3 max-w-prose border-l-2 border-warn pl-3 text-sm text-text" data-partial-notice="">
          {costs.partialNotice}
        </p>
      )}
      {!costs.rate.live && (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-text" data-fallback-rate="">
          <Badge tone="warn">{costs.rate.label}</Badge>
          <span>The exchange rate is a fallback, not live. PKR figures use it.</span>
        </p>
      )}
      <BulletGraph current={costResult} baseline={baseline} />
      </div>
      <CompositionBar
        costs={costResult}
        selectedKey={selectedKey}
        onSelect={onSelect}
        outlinedKeys={outlinedKeys}
        onShowInTable={onShowInTable}
        dimmed={dimmed}
      />
      <div className={dimmed ? "opacity-60" : undefined}>
      <dl className="mt-4 grid grid-cols-1 divide-y divide-rule border-t border-rule sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <Figure figure={KEY_FIGURES.monthly}>
          <span className="font-mono tabular-nums">{costs.pkr}</span>
        </Figure>
        <Figure figure={KEY_FIGURES.priced}>
          <span className="font-mono tabular-nums">{costs.coverage.text}</span>
        </Figure>
        <Figure figure={KEY_FIGURES.usd}>
          <span className="font-mono tabular-nums">{costs.usd}</span>
        </Figure>
        <Figure figure={KEY_FIGURES.risk}>
          <span className="inline-flex flex-wrap items-center gap-2">
            <SeverityMarker severity={view.highestSeverity.value} />
            <JumpLink targetId={sheetDomId("S-05")} className="text-sm">
              See the risks
            </JumpLink>
          </span>
        </Figure>
      </dl>
      </div>
    </Sheet>
  );
}
