/** A text button: ink text, underline on hover and focus. For low-emphasis actions. */
import type { ButtonHTMLAttributes, ReactNode } from "react";

import { FOCUS_RING, MIN_TARGET, cx } from "./styles";

export interface TextButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
}

export function TextButton({ children, className, type = "button", ...rest }: TextButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      className={cx(
        "inline-flex items-center gap-1 rounded-control px-1 text-sm text-ink underline-offset-4",
        "hover:underline focus-visible:underline disabled:cursor-not-allowed disabled:text-disabled disabled:no-underline",
        MIN_TARGET,
        FOCUS_RING,
        className,
      )}
    >
      {children}
    </button>
  );
}