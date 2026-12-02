/**
 * Evidence level of a cost line as a shape plus words (Requirement 15.7):
 * known cost (solid square, the USD amount), within free allowance (ring),
 * price not verified (dashed ring), allowance cannot be applied (dashed ring
 * with a slash). Colour only reinforces the shape and the words.
 */
import type { LineStatus } from "../../api/types";
import { LINE_STATUS_TEXT } from "../../lib/costs";
import { cx } from "./styles";

export const EVIDENCE_SHAPE: Readonly<Record<LineStatus, string>> = {
  paid: "solid-square",
  within_free_allowance: "ring",
  unknown_price: "dashed-ring",
  unknown_allowance: "dashed-ring-slash",
};

const COLOUR: Readonly<Record<LineStatus, string>> = {
  paid: "text-chart-known",
  within_free_allowance: "text-chart-free",
  unknown_price: "text-chart-unknown",
  unknown_allowance: "text-chart-unknown",
};

export interface EvidenceMarkerProps {
  status: LineStatus;
  /** For a paid line: the formatted API amount, for example "$4.32". */
  amountText?: string;
  className?: string;
}

export function EvidenceMarker({ status, amountText, className }: EvidenceMarkerProps) {
  const words = status === "paid" ? (amountText ?? "known cost") : LINE_STATUS_TEXT[status];
  const shape = EVIDENCE_SHAPE[status];
  return (
    <span className={cx("inline-flex items-center gap-1.5", className)} data-status={status}>
      <svg
        viewBox="0 0 12 12"
        width={12}
        height={12}
        aria-hidden="true"
        focusable="false"
        className={COLOUR[status]}
        data-shape={shape}
      >
        {shape === "solid-square" ? (
          <rect x="1.5" y="1.5" width="9" height="9" fill="currentColor" />
        ) : (
          <circle
            cx="6"
            cy="6"
            r="4.25"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeDasharray={shape === "ring" ? undefined : "2 1.5"}
          />
        )}
        {shape === "dashed-ring-slash" && <path d="M2.5 9.5l7-7" stroke="currentColor" strokeWidth={1.5} />}
      </svg>
      <span className={status === "paid" ? "font-mono tabular-nums" : undefined}>{words}</span>
    </span>
  );
}