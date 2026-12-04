/**
 * "Monthly users" (Requirement 3.3): the approved Slider with its typed
 * number field, 100 to 100,000 in steps of 100, default 5,000. It only sets
 * the planner's users value; it never prices anything and sends no request.
 * `onCommit` (slider release, Enter) lets the results reprice at once.
 */
import { Slider, usersText } from "../ui/Slider";

export const USERS_LABEL = "Monthly users";

export interface UsersControlProps {
  value: number;
  onChange: (users: number) => void;
  onValidityChange: (valid: boolean) => void;
  /** Called on slider release and on Enter with a valid value, after onChange. */
  onCommit?: () => void;
  disabled?: boolean;
  /** A message from the server about the users field. */
  serverError?: string;
}

export function UsersControl({ value, onChange, onValidityChange, onCommit, disabled, serverError }: UsersControlProps) {
  return (
    <div className="flex flex-col gap-2">
      <p className="font-mono text-lg tabular-nums" data-users-value="">
        {usersText(value)}
      </p>
      <Slider
        label={USERS_LABEL}
        value={value}
        onChange={onChange}
        onCommit={(users) => {
          onChange(users);
          onCommit?.();
        }}
        onValidityChange={onValidityChange}
        disabled={disabled}
      />
      {serverError && <p className="text-sm text-danger">{serverError}</p>}
    </div>
  );
}
