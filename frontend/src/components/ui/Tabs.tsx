/**
 * Tabs (WAI-ARIA tabs pattern, automatic activation). Arrow keys, Home and
 * End move between tabs; the active tab has a 2 px ink underline and
 * aria-selected. Only the active panel is rendered.
 */
import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";

import { rovingIndex } from "./roving";
import { FOCUS_RING, MIN_TARGET, cx } from "./styles";

export interface TabItem<T extends string> {
  value: T;
  label: string;
  content: ReactNode;
}

export interface TabsProps<T extends string> {
  label: string;
  value: T;
  items: readonly TabItem<T>[];
  onChange: (value: T) => void;
}

export function Tabs<T extends string>({ label, value, items, onChange }: TabsProps<T>) {
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(
    0,
    items.findIndex((item) => item.value === value),
  );
  const active = items[current];

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const next = rovingIndex(event.key, current, items.length);
    if (next === null) return;
    event.preventDefault();
    const item = items[next];
    if (!item) return;
    onChange(item.value);
    refs.current[next]?.focus();
  }

  return (
    <div>
      <div role="tablist" aria-label={label} className="flex gap-4 border-b border-rule">
        {items.map((item, index) => {
          const selected = index === current;
          return (
            <button
              key={item.value}
              ref={(node) => {
                refs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${index}`}
              aria-selected={selected}
              aria-controls={`${id}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(item.value)}
              onKeyDown={onKeyDown}
              className={cx(
                "-mb-px h-9 border-b-2 px-1 text-sm",
                selected ? "border-ink font-semibold text-text" : "border-transparent text-text-2 hover:text-text",
                MIN_TARGET,
                FOCUS_RING,
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {active && (
        <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${current}`} tabIndex={0} className="pt-4">
          {active.content}
        </div>
      )}
    </div>
  );
}