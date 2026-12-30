import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "emerald" | "sky" | "amber" | "rose";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral:
    "bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)]",
  emerald:
    "bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] border-[var(--accent-emerald-border)]",
  sky: "bg-[var(--accent-sky-soft)] text-[var(--accent-sky)] border-[var(--accent-sky-border)]",
  amber:
    "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] border-[var(--accent-amber-border)]",
  rose: "bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] border-[var(--accent-rose-border)]",
};

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

export function Badge({ tone = "neutral", children, className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
