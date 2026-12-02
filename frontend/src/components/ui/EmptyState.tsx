/**
 * Empty state (Requirement 7.9): one sentence and one primary action, no
 * illustration and no numbers. A message with a digit is rejected in
 * development, because an empty state must never show placeholder figures.
 */
import type { ReactNode } from "react";

export interface EmptyStateProps {
  message: string;
  action?: ReactNode;
}

export function EmptyState({ message, action }: EmptyStateProps) {
  if (import.meta.env.DEV && /\d/.test(message)) {
    console.error("EmptyState messages must not contain numbers:", message);
  }
  return (
    <div className="flex flex-col items-start gap-4 py-8">
      <p className="text-base text-text">{message}</p>
      {action}
    </div>
  );
}