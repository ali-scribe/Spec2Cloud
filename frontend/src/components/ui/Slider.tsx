/**
 * Users control: a range slider paired with a typed number field
 * (Requirement 3.3, 6.9, 9.4). The slider steps 100 with the arrow keys and
 * 5,000 with Page Up and Page Down, reads "20,000 users", and fires `onCommit`
 * on release. The number field fires `onCommit` on Enter when the value is
 * valid and shows an inline error otherwise. Neither ever sends a request
 * itself: the caller decides what a commit means.
 */
import { useEffect, useId, useState, type KeyboardEvent } from "react";

import { formatUsers } from "../../lib/format";
import { MAX_USERS, MIN_USERS, USERS_STEP, isValidUsers } from "../../lib/limits";
import { FOCUS_RING, MIN_TARGET, cx } from "./styles";

export const USERS_TICKS = [100, 5_000, 50_000, 100_000] as const;
export const PAGE_STEP = 5_000;
export const USERS_INPUT_ERROR = `Enter a whole number from ${formatUsers(MIN_USERS)} to ${formatUsers(MAX_USERS)} in steps of ${USERS_STEP}.`;

export interface SliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  onCommit: (value: number) => void;
  disabled?: boolean;
  /** Told whether the typed number is usable, so a form can block sending a value the user did not enter. */
  onValidityChange?: (valid: boolean) => void;
}

function clamp(value: number): number {
  return Math.min(MAX_USERS, Math.max(MIN_USERS, value));
}

export function usersText(value: number): string {
  return `${formatUsers(value)} users`;
}

export function Slider({ label, value, onChange, onCommit, disabled, onValidityChange }: SliderProps) {
  const id = useId();
  const numberId = `${id}-number`;
  const errorId = `${id}-error`;
  const [typed, setTyped] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const text = typed ?? String(value);
  const valid = typed === null || (typed.trim() !== "" && isValidUsers(Number(typed.trim())));

  useEffect(() => {
    onValidityChange?.(valid);
  }, [valid, onValidityChange]);

  function step(event: KeyboardEvent<HTMLInputElement>) {
    const deltas: Record<string, number> = {
      ArrowRight: USERS_STEP,
      ArrowUp: USERS_STEP,
      ArrowLeft: -USERS_STEP,
      ArrowDown: -USERS_STEP,
      PageUp: PAGE_STEP,
      PageDown: -PAGE_STEP,
    };
    let next: number | null = null;
    if (event.key in deltas) next = clamp(value + (deltas[event.key] ?? 0));
    if (event.key === "Home") next = MIN_USERS;
    if (event.key === "End") next = MAX_USERS;
    if (next === null) return;
    event.preventDefault();
    setTyped(null);
    setError(null);
    if (next !== value) onChange(next);
  }

  function commitTyped() {
    const parsed = Number(text.trim());
    if (text.trim() !== "" && isValidUsers(parsed)) {
      setError(null);
      setTyped(null);
      onChange(parsed);
      onCommit(parsed);
    } else {
      setError(USERS_INPUT_ERROR);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="range"
        min={MIN_USERS}
        max={MAX_USERS}
        step={USERS_STEP}
        value={value}
        disabled={disabled}
        aria-valuetext={usersText(value)}
        onChange={(event) => {
          setTyped(null);
          setError(null);
          onChange(Number(event.target.value));
        }}
        onKeyDown={step}
        onPointerUp={() => onCommit(value)}
        className={cx("h-6 w-full accent-ink disabled:cursor-not-allowed", MIN_TARGET, FOCUS_RING)}
      />
      <ul className="flex justify-between font-mono text-xs tabular-nums text-text-2" aria-label="Scale">
        {USERS_TICKS.map((tick) => (
          <li key={tick}>{formatUsers(tick)}</li>
        ))}
      </ul>
      <div className="flex flex-col gap-1">
        <label htmlFor={numberId} className="text-sm">
          Or type a number of users
        </label>
        <input
          id={numberId}
          type="number"
          inputMode="numeric"
          min={MIN_USERS}
          max={MAX_USERS}
          step={USERS_STEP}
          value={text}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => {
            const raw = event.target.value;
            setTyped(raw);
            const parsed = Number(raw);
            if (raw.trim() !== "" && isValidUsers(parsed)) {
              setError(null);
              onChange(parsed);
            }
          }}
          onBlur={() => {
            // Leaving the field with an unusable number shows the error; nothing is committed.
            if (!valid) setError(USERS_INPUT_ERROR);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitTyped();
            }
          }}
          className={cx(
            "h-10 w-40 rounded-control border bg-surface px-3 font-mono text-base tabular-nums text-text",
            error ? "border-danger" : "border-control",
            MIN_TARGET,
            FOCUS_RING,
          )}
        />
        {error && (
          <p id={errorId} className="text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}