/**
 * Status tag: outlined (never a filled colour block), 20 px tall, 12 px text,
 * with an optional leading marker. Tags describe a status and are never
 * interactive (GOV.UK tag guidance).
 */
import type { ReactNode } from "react";

import { cx } from "./styles";

export type BadgeTone = "neutral" | "warn" | "danger" | "free" | "ink";

const TONE: Readonly<Record<BadgeTone, string>> = {
  neutral: "border-control text-text-2",
  warn: "border-warn text-warn",
  danger: "border-danger text-danger",
  free: "border-free text-free",
  ink: "border-ink text-ink",
};

export interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  marker?: ReactNode;
  className?: string;
}

export function Badge({ children, tone = "neutral", marker, className }: BadgeProps) {
  return (
    <span
      className={cx(
        "inline-flex h-5 items-center gap-1 rounded-control border px-1.5 text-xs leading-none",
        TONE[tone],
        className,
      )}
    >
      {marker}
      {children}
    </span>
  );
}