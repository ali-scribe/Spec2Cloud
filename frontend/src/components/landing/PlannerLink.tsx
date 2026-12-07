/**
 * A link to the planner styled as a button. A plain left click navigates
 * through `navigateWithTransition` (a view transition where supported);
 * modified clicks (new tab, new window) keep the browser's behaviour.
 */
import type { MouseEvent, ReactNode } from "react";
import { Link, useNavigate } from "react-router";

import { navigateWithTransition } from "../../lib/viewTransition";
import { BUTTON_BASE } from "../ui/Button";
import { cx } from "../ui/styles";

// Same look as the Button variants (components/ui/Button.tsx).
const LOOK = {
  primary: "bg-ink text-on-ink hover:bg-ink-hover",
  secondary: "border border-control bg-transparent text-text hover:bg-hover",
} as const;

export interface PlannerLinkProps {
  to: string;
  children: ReactNode;
  variant?: keyof typeof LOOK;
  className?: string;
}

export function PlannerLink({ to, children, variant = "primary", className }: PlannerLinkProps) {
  const navigate = useNavigate();
  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigateWithTransition((path) => void navigate(path), to);
  }
  return (
    <Link to={to} onClick={onClick} className={cx(BUTTON_BASE, LOOK[variant], "no-underline", className)}>
      {children}
    </Link>
  );
}
