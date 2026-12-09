/**
 * Tier B1 explorer (Requirements 17.2, 17.4, 17.7, 17.8, 17.10, 17.13, 17.14,
 * 9.7; design.md "Tier B1"). Draws a diagram already accepted by
 * parseSafeDiagram as React SVG: nodes are focusable <g role="button"> with
 * escaped text labels, edges are paths. Nothing is injected as HTML and
 * Mermaid is not involved.
 *
 * - Arrow keys, Home and End move focus in layout order; click, Enter or
 *   Space selects a node, highlights it and its direct neighbours and dims
 *   the rest to 40%; Esc or a click on empty canvas clears.
 * - The detail lists "Receives from" and "Sends to" with edge labels, and
 *   says that diagram labels are not linked to services or costs. It never
 *   shows a service, category or cost for a node.
 * - Hover or focus shows a tooltip with the label and connection count.
 * - Zoom: "+", "−", "Fit" and the keys +, - and 0; the frame scrolls inside
 *   itself. Controls show only when the drawing is wider than the frame.
 * - Selecting a node sends a one-shot marker along each of its edges (17.9).
 */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { MAX_MARKER_EDGES, cancelAll, travelAlong } from "../../lib/animate";
import { STAGGER_MS } from "../../lib/motion";

import {
  GAP_Y,
  NODE_HEIGHT,
  NODE_WIDTH,
  layoutDiagram,
  readingOrder,
  type LaidOutNode,
  type ParsedDiagram,
} from "../../lib/diagramGrammar";
import { rovingIndex } from "../ui/roving";
import { cx } from "../ui/styles";
import { ZOOM_MAX, ZOOM_MIN, ZoomControls, clampZoom } from "./ZoomControls";

export const NODE_DETAIL_NOTE = "Diagram labels come from the proposal; see Components for services and costs.";
const PAD = 16;
const LINE_CHARS = 26;
const MAX_LINES = 3;

export interface WrappedLabel {
  lines: string[];
  /** True when the label did not fit; the drawing then ends with an ellipsis hidden from assistive technology. */
  truncated: boolean;
}

/**
 * Up to three lines of about 26 characters, breaking words longer than a
 * line. Lines are joined with spaces in the drawing, so the visible text is
 * the start of the node's accessible name (WCAG 2.5.3). Real labels from the
 * core (at most 80 characters) fit; the full label is always in the name,
 * the tooltip and the detail.
 */
export function wrapLabel(label: string): WrappedLabel {
  const words = label.split(" ").flatMap((w) => (w.length <= LINE_CHARS ? [w] : (w.match(new RegExp(`.{1,${LINE_CHARS}}`, "g")) ?? [w])));
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length <= LINE_CHARS || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length <= MAX_LINES ? { lines, truncated: false } : { lines: lines.slice(0, MAX_LINES), truncated: true };
}

function connections(n: number): string {
  return `${n} connection${n === 1 ? "" : "s"}`;
}

export function nodeName(label: string, incoming: number, outgoing: number): string {
  return `${label}, receives from ${incoming}, sends to ${outgoing}`;
}

function edgePath(from: LaidOutNode, to: LaidOutNode): string {
  const x1 = from.x + NODE_WIDTH / 2;
  const y1 = from.y + NODE_HEIGHT;
  const x2 = to.x + NODE_WIDTH / 2;
  const y2 = to.y;
  if (from.id === to.id) {
    const rx = from.x + NODE_WIDTH;
    const ry = from.y + NODE_HEIGHT / 2;
    return `M ${rx} ${ry - 8} C ${rx + 28} ${ry - 28}, ${rx + 28} ${ry + 28}, ${rx} ${ry + 8}`;
  }
  if (to.layer > from.layer) {
    const mid = (y1 + y2) / 2;
    return `M ${x1} ${y1} C ${x1} ${mid}, ${x2} ${mid}, ${x2} ${y2}`;
  }
  // Same or earlier layer (a cycle): route around the right side.
  const sx = from.x + NODE_WIDTH;
  const sy = from.y + NODE_HEIGHT / 2;
  const tx = to.x + NODE_WIDTH;
  const ty = to.y + NODE_HEIGHT / 2;
  const bulge = Math.max(sx, tx) + GAP_Y;
  return `M ${sx} ${sy} C ${bulge} ${sy}, ${bulge} ${ty}, ${tx} ${ty}`;
}

export interface DiagramExplorerProps {
  diagram: ParsedDiagram;
  /** Accessible name of the drawing. */
  label: string;
  /** Id of the connection list that describes it. */
  describedBy: string;
  /** Controlled: the selected node id from the shared Selection (null for any cost selection). */
  selectedNodeId?: string | null;
  /** Controlled: select a node, or clear with null. Without it the explorer keeps its own selection. */
  onSelectNode?: (id: string | null) => void;
}

export function DiagramExplorer({ diagram, label, describedBy, selectedNodeId, onSelectNode }: DiagramExplorerProps) {
  const laid = useMemo(() => layoutDiagram(diagram), [diagram]);
  const order = useMemo(() => readingOrder(laid), [laid]);
  const byId = useMemo(() => new Map(laid.nodes.map((n) => [n.id, n])), [laid]);
  const counts = useMemo(() => {
    const out = new Map(laid.nodes.map((n) => [n.id, { incoming: 0, outgoing: 0 }]));
    for (const e of laid.edges) {
      const from = out.get(e.from);
      const to = out.get(e.to);
      if (from) from.outgoing += 1;
      if (to) to.incoming += 1;
    }
    return out;
  }, [laid]);

  const [local, setLocal] = useState<string | null>(null);
  const controlled = onSelectNode !== undefined;
  const wanted = controlled ? (selectedNodeId ?? null) : local;
  // Only an id that exists in this drawing is ever shown as selected.
  const selected = wanted !== null && byId.has(wanted) ? wanted : null;
  const setSelected = controlled ? onSelectNode : setLocal;
  const [preview, setPreview] = useState<string | null>(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [frameWidth, setFrameWidth] = useState(0);
  const frame = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<string, SVGGElement>());
  const markerId = `${useId().replace(/[^A-Za-z0-9_-]/g, "")}-arrow`;
  const tooltipId = useId();
  const detailId = useId();

  const drawingWidth = laid.width + PAD * 2 + 48;
  const drawingHeight = laid.height + PAD * 2;

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const measure = () => setFrameWidth(element.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const needsZoom = frameWidth === 0 || drawingWidth > frameWidth || zoom !== 1;
  const fit = () => setZoom(frameWidth > 0 ? Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, frameWidth / drawingWidth)) : 1);

  const neighbours = useMemo(() => {
    if (!selected) return null;
    const set = new Set([selected]);
    for (const e of laid.edges) {
      if (e.from === selected) set.add(e.to);
      if (e.to === selected) set.add(e.from);
    }
    return set;
  }, [selected, laid]);

  function focusNode(index: number) {
    const node = order[index];
    if (!node) return;
    setFocusIndex(index);
    nodes.current.get(node.id)?.focus();
  }

  function onNodeKeyDown(event: KeyboardEvent<SVGGElement>, id: string, index: number) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setSelected(id);
      return;
    }
    const next = rovingIndex(event.key, index, order.length);
    if (next !== null) {
      event.preventDefault();
      focusNode(next);
    }
  }

  function onFrameKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      // Only a node selection is the explorer's to clear; others reach the workspace's Esc.
      if (selected) {
        event.stopPropagation();
        setSelected(null);
      }
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      setZoom((z) => clampZoom(z + 0.25));
    } else if (event.key === "-") {
      event.preventDefault();
      setZoom((z) => clampZoom(z - 0.25));
    } else if (event.key === "0") {
      event.preventDefault();
      fit();
    }
  }

  // Edge marker (Requirement 17.9): when the selected node changes, a 6 px marker travels each of its
  // edges once over `travel`, starting 40 ms apart, at most 30 edges. None under reduced motion.
  const drawing = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (selected === null) return;
    const groups = [...(drawing.current?.querySelectorAll<SVGGElement>("[data-edge]") ?? [])]
      .filter((g) => g.querySelector("[data-edge-marker]"))
      .slice(0, MAX_MARKER_EDGES);
    const running = groups.map((g, index) =>
      travelAlong(g.querySelector<SVGPathElement>('[data-edge-path="active"]'), g.querySelector("[data-edge-marker]"), index * STAGGER_MS),
    );
    return () => cancelAll(running);
  }, [selected]);

  const shown = preview ? byId.get(preview) : undefined;
  const selectedNode = selected ? byId.get(selected) : undefined;
  const incoming = selected ? laid.edges.filter((e) => e.to === selected) : [];
  const outgoing = selected ? laid.edges.filter((e) => e.from === selected) : [];
  const dim = (ids: string[]) => (neighbours && !ids.every((id) => neighbours.has(id)) ? "opacity-40" : undefined);

  return (
    <div className="flex flex-col gap-3" data-explorer="">
      {needsZoom && (
        <div className="flex justify-end">
          <ZoomControls zoom={zoom} onZoom={setZoom} onFit={fit} />
        </div>
      )}
      <div ref={frame} className="relative max-h-[32rem] overflow-auto rounded-panel border border-rule bg-surface" onKeyDown={onFrameKeyDown} data-frame="">
        <svg
          ref={drawing}
          width={drawingWidth * zoom}
          height={drawingHeight * zoom}
          viewBox={`${-PAD} ${-PAD} ${drawingWidth} ${drawingHeight}`}
          role="group"
          aria-label={label}
          aria-describedby={describedBy}
          className="block"
          data-zoom={zoom}
        >
          <defs>
            <marker id={markerId} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
              <path d="M0,0 L8,4 L0,8 z" className="fill-control" />
            </marker>
          </defs>
          <rect
            x={-PAD}
            y={-PAD}
            width={drawingWidth}
            height={drawingHeight}
            fill="transparent"
            onClick={() => {
              if (selected) setSelected(null);
            }}
            data-canvas=""
          />
          {laid.edges.map((edge, i) => {
            const from = byId.get(edge.from);
            const to = byId.get(edge.to);
            if (!from || !to) return null;
            const active = selected !== null && (edge.from === selected || edge.to === selected);
            const d = edgePath(from, to);
            return (
              <g key={`${edge.from}-${edge.to}-${i}`} className={cx(selected && !active ? "opacity-40" : undefined)} data-edge={`${edge.from}->${edge.to}`}>
                <path
                  d={d}
                  fill="none"
                  strokeWidth={active ? 2 : 1.5}
                  className={active ? "stroke-ink" : "stroke-control"}
                  markerEnd={`url(#${markerId})`}
                  data-edge-path={active ? "active" : undefined}
                />
                {active && <circle r={3} cx={0} cy={0} opacity={0} className="pointer-events-none fill-ink" aria-hidden="true" data-edge-marker="" />}
                {edge.label && (
                  <text
                    x={(from.x + to.x) / 2 + NODE_WIDTH / 2 + 6}
                    y={(from.y + NODE_HEIGHT + to.y) / 2}
                    className="fill-text-2 text-[11px]"
                  >
                    {edge.label}
                  </text>
                )}
              </g>
            );
          })}
          {order.map((node, index) => {
            const c = counts.get(node.id) ?? { incoming: 0, outgoing: 0 };
            const isSelected = node.id === selected;
            const { lines, truncated } = wrapLabel(node.label);
            const firstLineY = NODE_HEIGHT / 2 + 4 - ((lines.length - 1) * 14) / 2;
            return (
              <g
                key={node.id}
                ref={(el) => {
                  if (el) nodes.current.set(node.id, el);
                  else nodes.current.delete(node.id);
                }}
                role="button"
                tabIndex={index === focusIndex ? 0 : -1}
                aria-label={nodeName(node.label, c.incoming, c.outgoing)}
                aria-pressed={isSelected}
                aria-describedby={preview === node.id ? tooltipId : undefined}
                transform={`translate(${node.x} ${node.y})`}
                className={cx("cursor-pointer outline-none [&:focus-visible>rect[data-focus]]:opacity-100", dim([node.id]))}
                onClick={(event) => {
                  event.stopPropagation();
                  setFocusIndex(index);
                  setSelected(node.id);
                }}
                onKeyDown={(event) => onNodeKeyDown(event, node.id, index)}
                onFocus={() => {
                  setFocusIndex(index);
                  setPreview(node.id);
                }}
                onBlur={() => setPreview((p) => (p === node.id ? null : p))}
                onPointerEnter={() => setPreview(node.id)}
                onPointerLeave={() => setPreview((p) => (p === node.id ? null : p))}
                data-node={node.id}
              >
                <rect x={-4} y={-4} width={NODE_WIDTH + 8} height={NODE_HEIGHT + 8} rx={4} fill="none" strokeWidth={2} className="stroke-focus opacity-0" data-focus="" />
                <rect
                  width={NODE_WIDTH}
                  height={NODE_HEIGHT}
                  rx={4}
                  strokeWidth={isSelected ? 2 : 1}
                  className={cx(isSelected ? "fill-selected stroke-ink" : "fill-surface-2 stroke-control", preview === node.id && !isSelected && "stroke-ink")}
                />
                <text x={NODE_WIDTH / 2} y={firstLineY} textAnchor="middle" className="fill-text text-xs">
                  {lines.map((line, i) => (
                    <tspan key={i} x={NODE_WIDTH / 2} dy={i === 0 ? 0 : 14}>
                      {i === 0 ? line : ` ${line}`}
                    </tspan>
                  ))}
                  {truncated && <tspan aria-hidden="true">{"\u2026"}</tspan>}
                </text>
              </g>
            );
          })}
        </svg>
        {shown && (
          <div
            role="tooltip"
            id={tooltipId}
            className="pointer-events-none absolute z-10 max-w-[280px] rounded-panel border border-rule bg-surface px-2 py-1 text-xs text-text shadow-float"
            style={{ left: (shown.x + PAD) * zoom, top: (shown.y + PAD + NODE_HEIGHT) * zoom + 8 }}
            data-tooltip=""
          >
            {shown.label} {"\u00b7"} {connections((counts.get(shown.id)?.incoming ?? 0) + (counts.get(shown.id)?.outgoing ?? 0))}
          </div>
        )}
      </div>
      {selectedNode && (
        <section aria-labelledby={detailId} className="border-l-2 border-ink pl-3" data-node-detail="">
          <h3 id={detailId} className="font-semibold">
            {selectedNode.label}
          </h3>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {(
              [
                ["Receives from", incoming.map((e) => ({ key: `${e.from}-${e.label}`, name: byId.get(e.from)?.label ?? e.from, via: e.label }))],
                ["Sends to", outgoing.map((e) => ({ key: `${e.to}-${e.label}`, name: byId.get(e.to)?.label ?? e.to, via: e.label }))],
              ] as const
            ).map(([title, items]) => (
              <div key={title}>
                <h4 className="text-sm font-semibold">{title}</h4>
                {items.length === 0 ? (
                  <p className="text-sm text-text-2">None</p>
                ) : (
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                    {items.map((item, i) => (
                      <li key={`${item.key}-${i}`}>
                        {item.name}
                        {item.via && <span className="text-text-2"> ({item.via})</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
          <p className="mt-2 text-sm text-text-2">{NODE_DETAIL_NOTE}</p>
        </section>
      )}
    </div>
  );
}
