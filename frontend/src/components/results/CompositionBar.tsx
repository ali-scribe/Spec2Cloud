/**
 * S-01 composition bar (Requirements 16.1-16.9, 15.5, 9.13; DESIGN-SYSTEM.md
 * 8.2). Three views through a segmented control: "Composition" (one strip:
 * paid segments, one ring per free line, one fixed dashed block for unknown
 * lines), "By line" (one row per line, unknown last as dashed outlines) and
 * "Free vs paid" (three groups with line counts and API amounts).
 *
 * Every printed figure is an API value or a count of lines. Bar lengths use
 * the drawing scale from lib/composition and are never printed. Not a donut.
 * Segments are buttons: focus or hover shows the tooltip, Enter or Space
 * selects the line, arrow keys move between segments. The selection is the
 * shared Selection (Requirement 18): a selected line is outlined, and a
 * selected service or component outlines its segments (`outlinedKeys`).
 * "Show in table" asks the workspace to move to the line's S-02 row; nothing
 * else here scrolls.
 */
import { useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

import type { CostResult } from "../../api";
import { MAX_FLIP_ITEMS, cancelAll, flipFrom, type Box } from "../../lib/animate";
import {
  buildComposition,
  GROUP_LABELS,
  VIEW_LABELS,
  type CompositionLine,
  type CompositionView,
} from "../../lib/composition";
import { FREE_ALLOWANCE_CAPTION } from "../../lib/costs";
import { formatQuantity } from "../../lib/format";
import { EvidenceMarker } from "../ui/EvidenceMarker";
import { SegmentedControl } from "../ui/SegmentedControl";
import { TextButton } from "../ui/TextButton";
import { Tooltip } from "../ui/Tooltip";
import { rovingIndex } from "../ui/roving";
import { FOCUS_RING, MIN_TARGET, cx } from "../ui/styles";

const VIEWS = (Object.keys(VIEW_LABELS) as CompositionView[]).map((value) => ({ value, label: VIEW_LABELS[value] }));

export interface CompositionBarProps {
  costs: CostResult;
  selectedKey: string | null;
  onSelect: (pricingKey: string | null) => void;
  /** Segments outlined for a selected service or component (exact service_name match). */
  outlinedKeys?: ReadonlySet<string>;
  /** "Show in table" for the selected line; hidden when absent. */
  onShowInTable?: (pricingKey: string) => void;
  /** Dims the drawing while a reprice is pending or running. */
  dimmed?: boolean;
}

export const SHOW_IN_TABLE_LABEL = "Show in table";

function notPricedText(n: number): string {
  return `${formatQuantity(n)} line${n === 1 ? "" : "s"} not priced`;
}

interface SegmentProps {
  line: CompositionLine;
  selected: boolean;
  className: string;
  /** Classes and drawing style for the wrapper that sets the segment's size. */
  wrapperClassName?: string;
  wrapperStyle?: CSSProperties;
  onToggle: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
  buttonRef: (element: HTMLButtonElement | null) => void;
  /** FLIP key and kind: "strip" moves and scales, "line" scales from the left. */
  flip: { key: string; kind: "strip" | "line" };
}

function Segment({ line, selected, className, wrapperClassName, wrapperStyle, onToggle, onKeyDown, buttonRef, flip }: SegmentProps) {
  return (
    <span className={cx("flex origin-left", wrapperClassName)} style={wrapperStyle} data-flip={flip.key} data-flip-kind={flip.kind}>
      <Tooltip content={line.tooltip} className="w-full">
        <button
          ref={buttonRef}
          type="button"
          aria-label={`${line.service}, ${line.item}`}
          aria-pressed={selected}
          data-segment={line.pricingKey}
          data-group={line.group}
          onClick={onToggle}
          onKeyDown={onKeyDown}
          className={cx("w-full", className, selected && "outline-2 outline-offset-2 outline-ink", FOCUS_RING)}
        />
      </Tooltip>
    </span>
  );
}

export function CompositionBar({ costs, selectedKey, onSelect, outlinedKeys, onShowInTable, dimmed = false }: CompositionBarProps) {
  const model = useMemo(() => buildComposition(costs), [costs]);
  const [view, setView] = useState<CompositionView>("composition");
  const [asTable, setAsTable] = useState(false);
  const summaryId = useId();
  const tableId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function segment(
    line: CompositionLine,
    index: number,
    count: number,
    rest: Pick<SegmentProps, "className" | "wrapperClassName" | "wrapperStyle">,
    kind: "strip" | "line" = "strip",
  ) {
    return (
      <Segment
        key={line.pricingKey}
        flip={{ key: `${kind}:${line.pricingKey}`, kind }}
        line={line}
        selected={line.pricingKey === selectedKey || (outlinedKeys?.has(line.pricingKey) ?? false)}
        onToggle={() => onSelect(selectedKey === line.pricingKey ? null : line.pricingKey)}
        onKeyDown={(event) => {
          const next = rovingIndex(event.key, index, count);
          if (next === null) return;
          event.preventDefault();
          refs.current[next]?.focus();
        }}
        buttonRef={(element) => {
          refs.current[index] = element;
        }}
        {...rest}
      />
    );
  }

  // FLIP on new API values (a reprice), never on the first render or a view switch: each segment
  // animates from its old box to its new one with transform only, over `slow`. At most 15 are measured.
  const figure = useRef<HTMLElement>(null);
  const boxes = useRef<Map<string, Box>>(new Map());
  const shownCosts = useRef(costs);
  useLayoutEffect(() => {
    const root = figure.current;
    if (!root) return;
    const elements = [...root.querySelectorAll<HTMLElement>("[data-flip]")].slice(0, MAX_FLIP_ITEMS);
    const next = new Map<string, Box>();
    for (const el of elements) {
      const r = el.getBoundingClientRect();
      next.set(el.dataset.flip ?? "", { left: r.left, width: r.width });
    }
    const changed = shownCosts.current !== costs;
    shownCosts.current = costs;
    const before = boxes.current;
    boxes.current = next;
    if (!changed) return;
    const running = elements.map((el) => {
      const from = before.get(el.dataset.flip ?? "");
      const to = next.get(el.dataset.flip ?? "");
      return from && to ? flipFrom(el, from, to, el.dataset.flipKind === "strip") : null;
    });
    return () => cancelAll(running);
  }, [costs, view]);

  const selected = model.lines.find((l) => l.pricingKey === selectedKey) ?? null;
  const strip = model.allFree ? model.free : [...model.paid, ...model.free];

  return (
    <figure ref={figure} className={cx("mt-4", dimmed && "opacity-60")} aria-describedby={summaryId} data-composition="">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl label="Cost view" value={view} options={VIEWS} onChange={setView} />
        <TextButton aria-expanded={asTable} aria-controls={tableId} onClick={() => setAsTable((v) => !v)}>
          {asTable ? "Hide table" : "Show as table"}
        </TextButton>
      </div>
      <figcaption id={summaryId} className="mt-2 text-xs text-text-2">
        {model.summary}
      </figcaption>

      {model.lines.length === 0 && <p className="mt-3 text-sm text-text-2">No cost lines were sent with this result.</p>}

      {view === "composition" && model.lines.length > 0 && (
        <div className="mt-3" data-view="composition">
          <div className="flex min-h-8 w-full flex-wrap items-center gap-1" role="group" aria-label="Cost composition">
            {strip.map((line, i) =>
              line.group === "paid"
                ? segment(line, i, strip.length, {
                    className: "h-8 rounded-control bg-chart-known",
                    wrapperClassName: "min-w-2",
                    // Drawing scale only (Requirement 15.5); never printed.
                    wrapperStyle: { flexGrow: line.scale ?? 0, flexBasis: 0 },
                  })
                : segment(line, i, strip.length, {
                    className: cx("size-6 rounded-marker border-2 border-chart-free bg-transparent", MIN_TARGET),
                    wrapperClassName: "shrink-0",
                  }),
            )}
            {model.unknown.length > 0 && (
              <span
                className="flex h-8 shrink-0 items-center rounded-control border-2 border-dashed border-chart-unknown px-2 text-xs text-text"
                data-unknown-block=""
              >
                {notPricedText(model.unknown.length)}
              </span>
            )}
          </div>
          {model.allFree && <p className="mt-2 text-sm text-text">{FREE_ALLOWANCE_CAPTION}</p>}
        </div>
      )}

      {view === "by_line" && model.lines.length > 0 && (
        <ol className="mt-3 flex flex-col gap-2" data-view="by_line">
          {model.byLine.map((line, i) => (
            <li key={line.pricingKey} className="grid grid-cols-1 gap-1 sm:grid-cols-[minmax(0,14rem)_1fr_auto] sm:items-center sm:gap-3">
              <span className="min-w-0 break-words text-sm">
                {line.service}, <span className="text-text-2">{line.item}</span>
              </span>
              <span className="flex h-6 items-center">
                {line.scale !== null
                  ? segment(line, i, model.byLine.length, {
                      className: "h-4 rounded-control bg-chart-known",
                      wrapperClassName: "min-w-2",
                      // Drawing scale only (Requirement 15.5); never printed.
                      wrapperStyle: { width: `${line.scale * 100}%` },
                    }, "line")
                  : segment(line, i, model.byLine.length, {
                      className: cx(
                        "h-4 rounded-control border-2",
                        line.group === "free" ? "border-chart-free" : "border-dashed border-chart-unknown",
                      ),
                      wrapperClassName: "w-16 shrink-0",
                    }, "line")}
              </span>
              <EvidenceMarker status={line.status} amountText={line.amountText} className="text-sm" />
            </li>
          ))}
        </ol>
      )}

      {view === "free_vs_paid" && model.lines.length > 0 && (
        <div className="mt-3 grid gap-4 md:grid-cols-3" data-view="free_vs_paid">
          {(["paid", "free", "unknown"] as const).map((group) => {
            const lines = model[group];
            return (
              <section key={group} aria-label={GROUP_LABELS[group]} className="border-t-2 border-rule pt-2" data-group-list={group}>
                <h3 className="text-sm font-semibold">
                  {GROUP_LABELS[group]}{" "}
                  <span className="font-mono font-normal tabular-nums text-text-2" data-group-count="">
                    {formatQuantity(lines.length)}
                  </span>
                </h3>
                {lines.length === 0 ? (
                  <p className="mt-1 text-sm text-text-2">No lines.</p>
                ) : (
                  <ul className="mt-1 flex flex-col gap-1 text-sm">
                    {lines.map((line) => (
                      <li key={line.pricingKey} className="flex flex-col">
                        <span>
                          {line.service}, <span className="text-text-2">{line.item}</span>
                        </span>
                        <EvidenceMarker status={line.status} amountText={line.amountText} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {selected && (
        <p className="mt-3 border-l-2 border-ink pl-3 text-sm" data-selected-line="">
          Selected: {selected.service}, {selected.item}. {selected.amountText} ({selected.statusText}).{" "}
          {onShowInTable && (
            <>
              <TextButton onClick={() => onShowInTable(selected.pricingKey)}>{SHOW_IN_TABLE_LABEL}</TextButton>{" "}
            </>
          )}
          <TextButton onClick={() => onSelect(null)}>Clear selection</TextButton>
        </p>
      )}

      <div id={tableId} hidden={!asTable} className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[28rem] text-sm">
          <caption className="sr-only">Cost lines in the bar, with their API amounts</caption>
          <thead className="text-left text-xs text-text-2">
            <tr>
              <th scope="col" className="py-1 pr-3 font-semibold">Service and item</th>
              <th scope="col" className="py-1 pr-3 font-semibold">Group</th>
              <th scope="col" className="py-1 text-right font-semibold">After free tier</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {model.byLine.map((line) => (
              <tr key={line.pricingKey}>
                <td className="py-1 pr-3">
                  {line.service}, {line.item}
                </td>
                <td className="py-1 pr-3">{GROUP_LABELS[line.group]}</td>
                <td className="py-1 text-right font-mono tabular-nums">{line.amountText}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
