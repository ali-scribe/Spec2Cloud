/**
 * Labelled text input or textarea with an optional hint, error and character
 * count. Hint, error and count are linked with aria-describedby; an error sets
 * aria-invalid and a danger border.
 */
import { useId, type ChangeEvent } from "react";

import { formatQuantity } from "../../lib/format";
import { FOCUS_RING, MIN_TARGET, cx } from "./styles";

export interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  rows?: number;
  hint?: string;
  error?: string;
  /** Shows "312 / 4,000" when set. The server stays authoritative about limits. */
  countMax?: number;
  disabled?: boolean;
  placeholder?: string;
  name?: string;
}

export function Field({
  label,
  value,
  onChange,
  multiline = false,
  rows = 6,
  hint,
  error,
  countMax,
  disabled,
  placeholder,
  name,
}: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const countId = `${id}-count`;
  const describedBy =
    cx(hint && hintId, error && errorId, countMax !== undefined && countId) || undefined;
  const control = cx(
    "w-full rounded-control border bg-surface px-3 text-base text-text",
    "disabled:cursor-not-allowed disabled:text-disabled disabled:border-control/50",
    error ? "border-danger" : "border-control",
    MIN_TARGET,
    FOCUS_RING,
  );
  const shared = {
    id,
    name,
    value,
    disabled,
    placeholder,
    "aria-describedby": describedBy,
    "aria-invalid": error ? true : undefined,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value),
  };
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {multiline ? (
        <textarea {...shared} rows={rows} className={cx(control, "py-2")} />
      ) : (
        <input {...shared} type="text" className={cx(control, "h-10")} />
      )}
      <div className="flex items-start justify-between gap-4 text-xs text-text-2">
        <div className="flex flex-col gap-1">
          {hint && <p id={hintId}>{hint}</p>}
          {error && (
            <p id={errorId} className="text-sm text-danger">
              {error}
            </p>
          )}
        </div>
        {countMax !== undefined && (
          <p id={countId} className="font-mono tabular-nums">
            {`${formatQuantity(value.length)} / ${formatQuantity(countMax)}`}
          </p>
        )}
      </div>
    </div>
  );
}