/**
 * S-02 Line items (Requirements 4.7, 4.8, 8.6, 15.7, 15.14, 16.10-16.15).
 *
 * A native table with five columns: Service and item, Monthly usage
 * (estimate), Before free tier, After free tier and Status. Figures are API
 * values formatted by lib/format; a null cost shows "unknown" with its
 * reason, never 0. Filters ("All", "Paid", "Within free allowance", "Not
 * priced") show line counts. Sorting by After free tier (API net_cost_usd,
 * unknown always last) or by service name sets aria-sort; rows reorder with
 * no animation. Each row expands to show the monthly quantity, the free
 * allowance, the paid quantity, the item label and the audit.usage
 * assumptions for its pricing key. Below 768 px each row becomes a stacked
 * card with all five values. Row ids let S-06 point to a row.
 *
 * Shared Selection (Requirements 17.11, 18.2, 18.3): rows in
 * `highlightedKeys` get the selected surface and a 2 px ink rule; a selection
 * never filters. Only "Show cost in Line items" sets `serviceFilter`, which
 * keeps the rows whose `service_name` equals it exactly, until "Show all
 * lines" removes it. A new `revealSeq` resets the status filter to "All" so
 * the row being shown is not hidden by it.
 */
import { Fragment, useId, useMemo, useRef, useState } from "react";

import type { CostResult, LineCost, LineStatus, UsageItem } from "../../api";
import { costLineView, PRICE_NOT_VERIFIED_NOTE } from "../../lib/costs";
import { formatQuantity, formatUsd } from "../../lib/format";
import { EvidenceMarker } from "../ui/EvidenceMarker";
import { Icon } from "../ui/Icon";
import { SegmentedControl } from "../ui/SegmentedControl";
import { TextButton } from "../ui/TextButton";
import { FOCUS_RING, MIN_TARGET, cx } from "../ui/styles";
import { useFlipList } from "../../lib/animate";
import { Sheet } from "./Sheet";
import { lineRowId } from "./sheets";

export type LineFilter = "all" | "paid" | "free" | "not_priced";
export type SortKey = "after" | "service";
export type SortDirection = "ascending" | "descending";

const FILTER_MATCH: Readonly<Record<LineFilter, (s: LineStatus) => boolean>> = {
  all: () => true,
  paid: (s) => s === "paid",
  free: (s) => s === "within_free_allowance",
  not_priced: (s) => s === "unknown_price" || s === "unknown_allowance",
};

const FILTER_LABEL: Readonly<Record<LineFilter, string>> = {
  all: "All",
  paid: "Paid",
  free: "Within free allowance",
  not_priced: "Not priced",
};

export const COLUMNS = ["Service and item", "Monthly usage (estimate)", "Before free tier", "After free tier", "Status"] as const;
export const NO_MATCH_TEXT = "No lines match this filter.";

/** Rows in display order. Sorting compares API values; it never computes one. */
export function orderLines(lines: readonly LineCost[], sort: { key: SortKey; direction: SortDirection } | null): LineCost[] {
  const rows = [...lines];
  if (!sort) return rows;
  const sign = sort.direction === "ascending" ? 1 : -1;
  if (sort.key === "service") {
    return rows.sort(
      (a, b) =>
        sign * (a.service_name.localeCompare(b.service_name) || a.pricing_key.localeCompare(b.pricing_key)),
    );
  }
  // Unknown costs have no order; they always come last.
  return rows.sort((a, b) => {
    if (a.net_cost_usd === null && b.net_cost_usd === null) return 0;
    if (a.net_cost_usd === null) return 1;
    if (b.net_cost_usd === null) return -1;
    return sign * (a.net_cost_usd > b.net_cost_usd ? 1 : a.net_cost_usd < b.net_cost_usd ? -1 : 0);
  });
}

function quantity(value: number | null, unit: string, nullText: string): string {
  return value === null ? nullText : `${formatQuantity(value)} ${unit}`.trim();
}

export interface SheetLineItemsProps {
  costs: CostResult;
  /** audit.usage, for the assumptions behind each line. */
  usage: readonly UsageItem[];
  busy?: boolean;
  dimmed?: boolean;
  /** pricing_keys of the rows linked to the shared Selection. */
  highlightedKeys?: ReadonlySet<string>;
  /** Exact service_name filter from "Show cost in Line items", or null. */
  serviceFilter?: string | null;
  onClearServiceFilter?: () => void;
  /** Changes each time the workspace asks to show rows (resets the status filter). */
  revealSeq?: number;
}

export function serviceFilterText(service: string): string {
  return `Showing lines for ${service}.`;
}
export const SHOW_ALL_LINES = "Show all lines";

export function SheetLineItems({
  costs,
  usage,
  busy,
  dimmed = false,
  highlightedKeys,
  serviceFilter = null,
  onClearServiceFilter,
  revealSeq = 0,
}: SheetLineItemsProps) {
  const lines = costs.summary.lines;
  const [filter, setFilter] = useState<LineFilter>("all");
  const [seenReveal, setSeenReveal] = useState(revealSeq);
  if (seenReveal !== revealSeq) {
    setSeenReveal(revealSeq);
    setFilter("all");
  }
  const [sort, setSort] = useState<{ key: SortKey; direction: SortDirection } | null>(null);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const detailsPrefix = useId();

  const counts = useMemo(() => {
    const out = { all: 0, paid: 0, free: 0, not_priced: 0 } as Record<LineFilter, number>;
    for (const line of lines) for (const f of Object.keys(out) as LineFilter[]) if (FILTER_MATCH[f](line.status)) out[f] += 1;
    return out;
  }, [lines]);
  const options = (Object.keys(FILTER_LABEL) as LineFilter[]).map((value) => ({
    value,
    label: `${FILTER_LABEL[value]} ${formatQuantity(counts[value])}`,
  }));
  const rows = orderLines(lines, sort).filter(
    (l) => FILTER_MATCH[filter](l.status) && (serviceFilter === null || l.service_name === serviceFilter),
  );
  const rowIds = useMemo(() => rows.map((l) => l.pricing_key), [rows]);
  const tbodyRef = useRef<HTMLTableSectionElement>(null);
  useFlipList({ root: tbodyRef, ids: rowIds });

  function sortBy(key: SortKey) {
    setSort((current) =>
      current?.key === key ? { key, direction: current.direction === "ascending" ? "descending" : "ascending" } : { key, direction: key === "after" ? "descending" : "ascending" },
    );
  }

  function toggle(key: string) {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function header(label: (typeof COLUMNS)[number], key: SortKey | null, align: "left" | "right" = "left") {
    const sorted = key !== null && sort?.key === key ? sort.direction : undefined;
    return (
      <th scope="col" aria-sort={key ? (sorted ?? "none") : undefined} className={cx("px-3 py-2 font-semibold", align === "right" && "text-right")}>
        {key ? (
          <button
            type="button"
            onClick={() => sortBy(key)}
            className={cx("inline-flex items-center gap-1 rounded-control", MIN_TARGET, FOCUS_RING)}
          >
            <span>{label}</span>
            <span className="font-mono text-text-2" aria-hidden="true">
              {sorted === "ascending" ? "\u2191" : sorted === "descending" ? "\u2193" : "\u2195"}
            </span>
            <span className="sr-only">{sorted ? `, sorted ${sorted}` : ", sort"}</span>
          </button>
        ) : (
          label
        )}
      </th>
    );
  }

  const cell = "px-3 py-2 max-md:flex max-md:justify-between max-md:gap-4 max-md:px-0 max-md:py-1 max-md:text-right max-md:before:text-left max-md:before:text-text-2 max-md:before:content-[attr(data-label)]";

  return (
    <Sheet id="S-02" flat busy={busy}>
      <div className={dimmed ? "opacity-60" : undefined} data-dimmed={dimmed || undefined}>
        <SegmentedControl label="Show lines" value={filter} options={options} onChange={setFilter} />
        {serviceFilter !== null && (
          <p className="mt-3 flex flex-wrap items-center gap-2 border-l-2 border-ink pl-3 text-sm text-text" data-service-filter="">
            {serviceFilterText(serviceFilter)}
            {onClearServiceFilter && <TextButton onClick={onClearServiceFilter}>{SHOW_ALL_LINES}</TextButton>}
          </p>
        )}
        <div className="mt-3 md:overflow-x-auto">
          <table className="w-full border-collapse text-sm max-md:block md:min-w-[44rem]">
            <caption className="sr-only">Monthly cost per line, before and after free allowances, with its status</caption>
            <thead className="bg-surface-2 text-left text-xs text-text-2 max-md:sr-only">
              <tr>
                {header(COLUMNS[0], "service")}
                {header(COLUMNS[1], null, "right")}
                {header(COLUMNS[2], null, "right")}
                {header(COLUMNS[3], "after", "right")}
                {header(COLUMNS[4], null)}
              </tr>
            </thead>
            <tbody ref={tbodyRef} className="divide-y divide-rule max-md:flex max-md:flex-col max-md:gap-2 max-md:divide-y-0">
              {rows.map((line) => {
                const view = costLineView(line);
                const isOpen = open.has(line.pricing_key);
                const highlighted = highlightedKeys?.has(line.pricing_key) ?? false;
                const detailsId = `${detailsPrefix}-${line.pricing_key}`;
                const assumptions = usage.filter((u) => u.pricing_key === line.pricing_key).map((u) => u.assumption);
                return (
                  <Fragment key={line.pricing_key}>
                  <tr
                    id={lineRowId(line.pricing_key)}
                    data-flip-id={line.pricing_key}
                    tabIndex={-1}
                    data-status={line.status}
                    data-highlighted={highlighted || undefined}
                    className={cx(
                      "focus:outline-2 focus:outline-focus max-md:block max-md:rounded-panel max-md:border max-md:border-rule max-md:p-3",
                      highlighted && "bg-selected max-md:border-l-2 max-md:border-l-ink",
                    )}
                  >
                    <th
                      scope="row"
                      className={cx("px-3 py-2 text-left font-normal max-md:block max-md:px-0", highlighted && "md:border-l-2 md:border-ink")}
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={detailsId}
                        onClick={() => toggle(line.pricing_key)}
                        className={cx("inline-flex items-start gap-1 rounded-control text-left", MIN_TARGET, FOCUS_RING)}
                      >
                        <Icon name={isOpen ? "chevron-down" : "chevron-right"} className="mt-0.5 shrink-0" />
                        <span>
                          <span className="block font-semibold">{view.service}</span>
                          <span className="block text-text-2">{view.item}</span>
                          <span className="sr-only">{highlighted ? ", selected, details" : ", details"}</span>
                        </span>
                      </button>
                    </th>
                    <td data-label={COLUMNS[1]} className={cx(cell, "text-right font-mono tabular-nums")}>
                      <span className="underline decoration-dotted underline-offset-4">{view.monthlyUsage}</span>
                    </td>
                    <td data-label={COLUMNS[2]} className={cx(cell, "text-right font-mono tabular-nums")}>
                      {view.beforeFreeTier}
                    </td>
                    <td data-label={COLUMNS[3]} className={cx(cell, "text-right font-mono tabular-nums")}>
                      {formatUsd(line.net_cost_usd)}
                    </td>
                    <td data-label={COLUMNS[4]} className={cell}>
                      <EvidenceMarker status={line.status} />
                    </td>
                  </tr>
                  <tr data-flip-id={line.pricing_key} id={detailsId} hidden={!isOpen} className="bg-surface-2 max-md:block max-md:rounded-panel">
                    <td colSpan={5} className="px-3 py-3 max-md:block">
                      <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[12rem_1fr]">
                        <dt className="text-text-2">Monthly quantity</dt>
                        <dd className="font-mono tabular-nums">{quantity(line.quantity_monthly, line.usage_unit, "unknown")}</dd>
                        <dt className="text-text-2">Free allowance</dt>
                        <dd className="font-mono tabular-nums">
                          {quantity(line.free_allowance_monthly, line.usage_unit, line.status === "unknown_allowance" ? "unknown (cannot be applied)" : "none")}
                        </dd>
                        <dt className="text-text-2">Paid quantity</dt>
                        <dd className="font-mono tabular-nums">{quantity(line.paid_quantity_monthly, line.usage_unit, "unknown")}</dd>
                        <dt className="text-text-2">Priced per</dt>
                        <dd>{line.item_label}</dd>
                        <dt className="text-text-2">Assumptions</dt>
                        <dd>
                          {assumptions.length > 0 ? (
                            <ul className="list-disc space-y-1 pl-5">
                              {assumptions.map((a, i) => (
                                <li key={`${a}-${i}`}>{a}</li>
                              ))}
                            </ul>
                          ) : (
                            <span className="text-text-2">None stated for this line.</span>
                          )}
                        </dd>
                      </dl>
                    </td>
                  </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-text-2" data-no-match="">
            {NO_MATCH_TEXT}
            {filter !== "all" && <TextButton onClick={() => setFilter("all")}>{SHOW_ALL_LINES}</TextButton>}
          </p>
        )}
      </div>
      <p className="mt-3 max-w-prose text-xs text-text-2">{PRICE_NOT_VERIFIED_NOTE}</p>
      {costs.summary.dropped_keys.length > 0 && (
        <div className="mt-2 text-xs text-text-2" data-dropped-keys="">
          <p>Ignored pricing keys (not in the price list, so not in any line):</p>
          <ul className="mt-1 list-disc pl-5 font-mono">
            {costs.summary.dropped_keys.map((key, i) => (
              <li key={`${key}-${i}`}>{key}</li>
            ))}
          </ul>
        </div>
      )}
    </Sheet>
  );
}
