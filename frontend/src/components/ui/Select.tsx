/** A styled native select with a visible label. Native keyboard behaviour is kept. */
import { useId } from "react";

import { FOCUS_RING, MIN_TARGET, cx } from "./styles";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  label: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function Select({ label, value, options, onChange, disabled }: SelectProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className={cx(
          "h-10 rounded-control border border-control bg-surface px-3 text-base text-text",
          "disabled:cursor-not-allowed disabled:text-disabled",
          MIN_TARGET,
          FOCUS_RING,
        )}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}