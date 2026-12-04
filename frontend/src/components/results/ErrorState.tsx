/**
 * Error state of the results (Requirement 7; DESIGN-SYSTEM.md 6.3). Shows the
 * errorView title, message and recovery actions in an ErrorNote. With a
 * previous result it also offers "Clear previous result" and always "Load an
 * offline sample" (Requirement 7.8). A cancelled request shows nothing.
 * Focus moves to the heading when the note replaces what the user was
 * reading (Requirement 7.10).
 */
import type { ErrorView, RecoveryAction } from "../../lib/errors";
import { Button } from "../ui/Button";
import { ErrorNote } from "../ui/ErrorNote";

export const CLEAR_PREVIOUS_LABEL = "Clear previous result";

export interface ErrorStateProps {
  view: ErrorView;
  /** True when a previous result stays visible below the note. */
  stale: boolean;
  waiting: boolean;
  onAction: (action: RecoveryAction) => void;
  onClearPrevious: () => void;
}

export function ErrorState({ view, stale, waiting, onAction, onClearPrevious }: ErrorStateProps) {
  if (view.silent) return null;
  const shown: ErrorView =
    stale && !view.actions.includes("load_sample") ? { ...view, actions: [...view.actions, "load_sample"] } : view;
  return (
    <div className="flex flex-col gap-2" data-error-state={view.kind}>
      <ErrorNote view={shown} onAction={onAction} afterUserAction focusOnMount={!stale} waiting={waiting} />
      {stale && (
        <div>
          <Button variant="secondary" onClick={onClearPrevious}>
            {CLEAR_PREVIOUS_LABEL}
          </Button>
        </div>
      )}
    </div>
  );
}
