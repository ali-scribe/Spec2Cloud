/**
 * Segmented control: a radio group of buttons (DESIGN-SYSTEM.md section 11).
 * Arrow keys, Home and End move focus and select (radio pattern); only the
 * checked option is in the tab order. The checked option shows the selected
 * ground plus an ink border, so the state is never colour alone.
 */
import { useRef, type KeyboardEvent } from "react";

import { rovingIndex } from "./roving";
import { FOCUS_RING, MIN_TARGET, cx } from "./styles";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  label: string;
  value: T;
  options: readonly SegmentOption<T>[];
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string>({ label, value, options, onChange }: SegmentedControlProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const next = rovingIndex(event.key, current, options.length);
    if (next === null) return;
    event.preventDefault();
    const option = options[next];
    if (!option) return;
    onChange(option.value);
    refs.current[next]?.focus();
  }

  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1">
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={index === current ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={onKeyDown}
            className={cx(
              "h-9 rounded-control border px-3 text-sm",
              checked ? "border-ink bg-selected font-semibold text-text" : "border-control text-text-2 hover:bg-hover",
              MIN_TARGET,
              FOCUS_RING,
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}