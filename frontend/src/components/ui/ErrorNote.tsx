/**
 * Error note (DESIGN-SYSTEM.md section 11, Requirement 7): a 2 px danger rule,
 * the errorView title and message, and its recovery actions. role="alert"
 * only when the error follows a user action (Requirement 9.10). The heading
 * can take focus when the note replaces content the user was reading (7.10).
 * A silent view (a cancelled request) renders nothing.
 */
import { useEffect, useRef } from "react";

import type { ErrorView, RecoveryAction } from "../../lib/errors";
import { formatQuantity } from "../../lib/format";
import { Button } from "./Button";

export const ACTION_LABEL: Readonly<Record<RecoveryAction, string>> = {
  retry: "Try again",
  wait_and_retry: "Try again",
  load_sample: "Load an offline sample",
  edit_description: "Edit the description",
  fix_fields: "Fix the highlighted fields",
};

export interface ErrorNoteProps {
  view: ErrorView;
  onAction: (action: RecoveryAction) => void;
  /** True when the error appears after a user action: the note becomes role="alert". */
  afterUserAction?: boolean;
  /** Move focus to the heading when the note appears. */
  focusOnMount?: boolean;
  /** Disables the wait-and-retry action while the Retry-After time runs. */
  waiting?: boolean;
}

export function ErrorNote({ view, onAction, afterUserAction = false, focusOnMount = false, waiting = false }: ErrorNoteProps) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusOnMount && !view.silent) heading.current?.focus();
  }, [focusOnMount, view.silent]);

  if (view.silent) return null;
  return (
    <div role={afterUserAction ? "alert" : undefined} className="border-l-2 border-danger bg-surface py-3 pl-4">
      <h3 ref={heading} tabIndex={-1} className="text-base font-semibold text-text">
        {view.title}
      </h3>
      <p className="mt-1 text-sm text-text">{view.message}</p>
      {view.retryAfter !== null && view.actions.includes("wait_and_retry") && (
        <p className="mt-1 text-sm text-text-2">
          You can try again in <span className="font-mono tabular-nums">{formatQuantity(view.retryAfter)}</span> seconds.
        </p>
      )}
      {view.actions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {view.actions.map((action, index) => (
            <Button
              key={action}
              variant={index === 0 ? "primary" : "secondary"}
              disabled={action === "wait_and_retry" && waiting}
              onClick={() => onAction(action)}
            >
              {ACTION_LABEL[action]}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}