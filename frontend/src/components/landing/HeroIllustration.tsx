/**
 * Landing hero illustration (Requirements 2.14, 14.2, 14.3, 14.7;
 * design.md "Landing page").
 *
 * A hand-authored inline SVG in drafting style: browser, web app, API,
 * database and storage, joined by connection lines, with a title-block
 * corner "Illustration, not your app". It holds no number and no service
 * name, and is hidden from assistive technology.
 *
 * Motion (one shot, never looping): each connection line draws in with
 * `stroke-dashoffset` over the `draw` token (450 ms), lines staggered by
 * 120 ms; after its line, a direction marker travels it once and fades out.
 * The finished drawing is the element's own state, so the animation always
 * ends there. Under reduced motion, or without the Web Animations API, or
 * with `animate={false}`, the drawing is shown finished at once.
 */
import { useEffect, useRef } from "react";

import { DURATION_MS, EASING, EXPRESSIVE_STAGGER_MS, prefersReducedMotion } from "../../lib/motion";

export const ILLUSTRATION_NOTE = "Illustration, not your app";

interface Box {
  id: string;
  label: string;
  x: number;
  y: number;
}

/** Generic words only (Requirement 2.14). */
export const HERO_BOXES: readonly Box[] = [
  { id: "browser", label: "Browser", x: 24, y: 40 },
  { id: "web", label: "Web app", x: 184, y: 40 },
  { id: "api", label: "API", x: 344, y: 40 },
  { id: "db", label: "Database", x: 264, y: 160 },
  { id: "store", label: "Storage", x: 424, y: 160 },
];

const BOX_W = 112;
const BOX_H = 44;

/** Connections in drawing order: from the right edge or bottom of one box to the next. */
const LINES: readonly { from: string; to: string }[] = [
  { from: "browser", to: "web" },
  { from: "web", to: "api" },
  { from: "api", to: "db" },
  { from: "api", to: "store" },
];

function endpoints(from: Box, to: Box): [number, number, number, number] {
  if (from.y === to.y) return [from.x + BOX_W, from.y + BOX_H / 2, to.x, to.y + BOX_H / 2];
  return [from.x + BOX_W / 2, from.y + BOX_H, to.x + BOX_W / 2, to.y];
}

const BY_ID = new Map(HERO_BOXES.map((b) => [b.id, b]));
const SEGMENTS = LINES.map(({ from, to }) => endpoints(BY_ID.get(from) as Box, BY_ID.get(to) as Box));

/** Timing of line i: its draw, then its marker's single pass. */
export function lineTiming(index: number): { drawDelay: number; drawDuration: number; markerDelay: number; markerDuration: number } {
  const drawDelay = index * EXPRESSIVE_STAGGER_MS;
  return {
    drawDelay,
    drawDuration: DURATION_MS.draw,
    markerDelay: drawDelay + DURATION_MS.draw,
    markerDuration: DURATION_MS.travel,
  };
}

export interface HeroIllustrationProps {
  /** False shows the finished drawing with no motion (for example in the failure state). */
  animate?: boolean;
  className?: string;
}

export function HeroIllustration({ animate = true, className }: HeroIllustrationProps) {
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const root = svg.current;
    if (!animate || !root || prefersReducedMotion()) return;
    const running: Animation[] = [];
    root.querySelectorAll<SVGLineElement>("[data-hero-line]").forEach((line, index) => {
      if (typeof line.animate !== "function") return;
      const t = lineTiming(index);
      running.push(
        line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
          duration: t.drawDuration,
          delay: t.drawDelay,
          easing: EASING.out,
          fill: "backwards",
        }),
      );
      const marker = root.querySelector<SVGCircleElement>(`[data-hero-marker="${index}"]`);
      const [x1, y1, x2, y2] = SEGMENTS[index] as [number, number, number, number];
      if (marker && typeof marker.animate === "function") {
        running.push(
          marker.animate(
            [
              { transform: `translate(${x1}px, ${y1}px)`, opacity: 1 },
              { transform: `translate(${x2}px, ${y2}px)`, opacity: 1, offset: 0.85 },
              { transform: `translate(${x2}px, ${y2}px)`, opacity: 0 },
            ],
            { duration: t.markerDuration, delay: t.markerDelay, easing: EASING.standard, fill: "none" },
          ),
        );
      }
    });
    return () => running.forEach((a) => a.cancel());
  }, [animate]);

  return (
    <svg
      ref={svg}
      viewBox="0 0 560 260"
      aria-hidden="true"
      focusable="false"
      className={className}
      data-hero-illustration=""
      fontFamily="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    >
      <rect x="4" y="4" width="552" height="252" rx="4" fill="none" className="stroke-rule" strokeWidth="1" />
      {SEGMENTS.map(([x1, y1, x2, y2], index) => (
        <line
          key={`line-${index}`}
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={0}
          className="stroke-ink"
          strokeWidth="1.5"
          data-hero-line=""
        />
      ))}
      {SEGMENTS.map((_, index) => (
        <circle key={`marker-${index}`} r="3" cx="0" cy="0" opacity="0" className="fill-ink" data-hero-marker={index} />
      ))}
      {HERO_BOXES.map((box) => (
        <g key={box.id} data-hero-box={box.id}>
          <rect x={box.x} y={box.y} width={BOX_W} height={BOX_H} rx="2" className="fill-surface stroke-control" strokeWidth="1.5" />
          <text x={box.x + BOX_W / 2} y={box.y + BOX_H / 2 + 4} textAnchor="middle" fontSize="12" className="fill-text">
            {box.label}
          </text>
        </g>
      ))}
      <g data-hero-note="">
        <rect x="336" y="224" width="216" height="28" className="fill-surface-2 stroke-rule" strokeWidth="1" />
        <text x="444" y="242" textAnchor="middle" fontSize="11" className="fill-text-2">
          {ILLUSTRATION_NOTE}
        </text>
      </g>
    </svg>
  );
}
