/**
 * Buttons (DESIGN-SYSTEM.md section 11). Primary: ink fill with on-ink text.
 * Secondary: outlined in the control colour. 40 px tall, 44 px on small
 * screens. Loading keeps the button in place with aria-busy and a text label;
 * a disabled button can show its reason next to it.
 */
import { useId, type ButtonHTMLAttributes, type ReactNode } from "react";

import { FOCUS_RING, MIN_TARGET, cx } from "./styles";

export type ButtonVariant = "primary" | "secondary";

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  children: ReactNode;
  variant?: ButtonVariant;
  /** Shows `loadingLabel` and sets aria-busy; the button cannot be used while loading. */
  loading?: boolean;
  loadingLabel?: string;
  /** Why the button is disabled; shown as text next to it and linked by aria-describedby. */
  disabledReason?: string;
}

const VARIANT: Readonly<Record<ButtonVariant, string>> = {
  primary: "bg-ink text-on-ink hover:bg-ink-hover",
  secondary: "border border-control bg-transparent text-text hover:bg-hover",
};

export const BUTTON_BASE = cx(
  "inline-flex items-center justify-center gap-2 rounded-control px-4 text-sm font-semibold",
  "h-11 md:h-10",
  MIN_TARGET,
  FOCUS_RING,
  "transition-[background-color,transform] duration-(--s2c-dur-fast) ease-standard",
  "active:scale-[0.98] motion-reduce:active:scale-100",
  "disabled:cursor-not-allowed disabled:border disabled:border-control/50 disabled:bg-transparent disabled:text-disabled",
);

export function Button({
  children,
  variant = "primary",
  loading = false,
  loadingLabel = "Working...",
  disabledReason,
  disabled,
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  const reasonId = useId();
  const isDisabled = Boolean(disabled) || loading;
  const showReason = Boolean(disabled) && Boolean(disabledReason);
  const describedBy = cx(rest["aria-describedby"], showReason && reasonId) || undefined;
  return (
    <>
      <button
        {...rest}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        aria-describedby={describedBy}
        className={cx(BUTTON_BASE, VARIANT[variant], className)}
      >
        {loading ? loadingLabel : children}
      </button>
      {showReason && (
        <span id={reasonId} className="text-sm text-text-2">
          {disabledReason}
        </span>
      )}
    </>
  );
}