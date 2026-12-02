/**
 * Risk severity marker: HIGH filled triangle, MEDIUM filled circle, LOW open
 * triangle, each followed by its word (Requirement 15.12). A value outside the
 * contract shows UNKNOWN with an open circle, never a known level.
 */
import { describeSeverity } from "../../lib/severity";
import { cx } from "./styles";

const SHAPE = {
  high: { name: "filled-triangle", colour: "text-danger" },
  medium: { name: "filled-circle", colour: "text-warn" },
  low: { name: "open-triangle", colour: "text-text-2" },
  unknown: { name: "open-circle", colour: "text-text-2" },
} as const;

export interface SeverityMarkerProps {
  severity: string;
  /** Show "HIGH risk" instead of "HIGH". */
  withRisk?: boolean;
  className?: string;
}

export function SeverityMarker({ severity, withRisk = false, className }: SeverityMarkerProps) {
  const info = describeSeverity(severity);
  const shape = SHAPE[info.level];
  return (
    <span className={cx("inline-flex items-center gap-1.5", className)} data-severity={info.level}>
      <svg
        viewBox="0 0 12 12"
        width={12}
        height={12}
        aria-hidden="true"
        focusable="false"
        className={shape.colour}
        data-shape={shape.name}
      >
        {shape.name === "filled-triangle" && <path d="M6 1l5 9.5H1z" fill="currentColor" />}
        {shape.name === "open-triangle" && (
          <path d="M6 1.75l4.25 8H1.75z" fill="none" stroke="currentColor" strokeWidth={1.5} />
        )}
        {shape.name === "filled-circle" && <circle cx="6" cy="6" r="5" fill="currentColor" />}
        {shape.name === "open-circle" && (
          <circle cx="6" cy="6" r="4.25" fill="none" stroke="currentColor" strokeWidth={1.5} />
        )}
      </svg>
      <span>{withRisk ? info.badge : info.word}</span>
    </span>
  );
}