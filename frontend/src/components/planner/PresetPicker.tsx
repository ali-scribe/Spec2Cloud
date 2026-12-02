/**
 * The offline presets from GET /api/presets as three selectable rows
 * (Requirement 3.2). Picking one asks the planner to send {preset, users};
 * a preset audit never calls Gemini. Names and descriptions are shown as the
 * server sent them, as text.
 */
import type { Ref } from "react";

import type { PresetsState } from "../../hooks/usePresets";
import { Badge } from "../ui/Badge";
import { Skeleton } from "../ui/Skeleton";
import { FOCUS_RING, MIN_TARGET, cx } from "../ui/styles";

export const PRESETS_HEADING = "Offline samples";
export const PRESETS_UNAVAILABLE = "The offline samples need the Spec2Cloud server. Start it, then reload this page.";

export interface PresetPickerProps {
  presets: PresetsState;
  onPick: (name: string) => void;
  disabled?: boolean;
  /** The preset of the shown result, marked as current. */
  current?: string | null;
  /** Validation message for the preset field (Requirement 7.3). */
  error?: string;
  ref?: Ref<HTMLElement>;
}

export function PresetPicker({ presets, onPick, disabled = false, current = null, error, ref }: PresetPickerProps) {
  return (
    <section ref={ref} aria-labelledby="preset-picker-heading" aria-busy={presets.status === "loading" || undefined}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="preset-picker-heading" className="text-sm font-semibold">
          {PRESETS_HEADING}
        </h2>
        {presets.status === "ready" && <Badge>{presets.presets.sample_label}</Badge>}
      </div>
      {presets.status === "loading" && (
        <div className="mt-2 flex flex-col gap-2">
          <Skeleton width="100%" height="4.5rem" />
          <Skeleton width="100%" height="4.5rem" />
          <Skeleton width="100%" height="4.5rem" />
        </div>
      )}
      {presets.status === "error" && <p className="mt-2 text-sm text-text-2">{PRESETS_UNAVAILABLE}</p>}
      {presets.status === "ready" && (
        <ul className="mt-2 flex flex-col gap-2">
          {presets.presets.presets.map((preset) => {
            const isCurrent = preset.name === current;
            return (
              <li key={preset.name}>
                <button
                  type="button"
                  disabled={disabled}
                  aria-current={isCurrent || undefined}
                  onClick={() => onPick(preset.name)}
                  className={cx(
                    "flex w-full flex-col items-start gap-1 rounded-control border px-3 py-2 text-left",
                    "transition-colors duration-(--s2c-dur-fast) disabled:cursor-not-allowed disabled:text-disabled",
                    isCurrent ? "border-l-2 border-ink bg-selected" : "border-control bg-surface hover:bg-hover",
                    MIN_TARGET,
                    FOCUS_RING,
                  )}
                >
                  <span className="text-sm font-semibold">{preset.name}</span>
                  <span className="line-clamp-2 text-xs text-text-2">{preset.description}</span>
                  {isCurrent && <span className="text-xs text-text">Shown below</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </section>
  );
}
