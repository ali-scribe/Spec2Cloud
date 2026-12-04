/**
 * Planner input panel (design.md, Component tree; DESIGN-SYSTEM.md 6.1):
 * offline samples, the description, monthly users and Generate. It holds no
 * request logic: it reports what the user asked for, and the planner hook
 * builds and sends the request.
 *
 * Generate is enabled only when the trimmed description has 15 to 4,000
 * characters, the typed users value is usable, Gemini is configured on the
 * server, no request is running and no Retry-After wait is running.
 */
import { useState, type FormEvent, type Ref } from "react";

import type { HealthState } from "../../hooks/useHealth";
import type { PresetsState } from "../../hooks/usePresets";
import type { FormField } from "../../lib/errors";
import { formatQuantity } from "../../lib/format";
import { descriptionStatus, MAX_DESCRIPTION_CHARS, MIN_DESCRIPTION_CHARS } from "../../lib/limits";
import { Button } from "../ui/Button";
import { USERS_INPUT_ERROR } from "../ui/Slider";
import { DescriptionField } from "./DescriptionField";
import { PresetPicker } from "./PresetPicker";
import { UsersControl } from "./UsersControl";

export const GENERATE_LABEL = "Generate";
export const GENERATING_LABEL = "Generating...";
export const GENERATE_NOTE =
  "Generate sends your description to Gemini on the server, and Python prices the plan from the checked price list. Offline samples never call Gemini.";
export const GEMINI_OFF_REASON =
  "Gemini is not configured on the server, so Generate is off. The offline samples still work.";
export const WAIT_REASON = "Too many requests. Generate comes back when the wait ends.";
export const TOO_LONG_REASON = `Shorten the description to ${formatQuantity(MAX_DESCRIPTION_CHARS)} characters or fewer.`;

export function tooShortReason(length: number): string {
  return `Enter at least ${formatQuantity(MIN_DESCRIPTION_CHARS)} characters to generate (${formatQuantity(length)} so far).`;
}

export interface PlannerFormProps {
  presets: PresetsState;
  health: HealthState;
  description: string;
  onDescriptionChange: (value: string) => void;
  users: number;
  onUsersChange: (users: number) => void;
  /** Slider release or Enter in the number field: reprice now (task 12). */
  onUsersCommit?: () => void;
  onGenerate: (description: string) => void;
  onPickPreset: (name: string) => void;
  loading: boolean;
  waiting: boolean;
  currentPreset: string | null;
  fieldErrors: Partial<Record<FormField, string[]>>;
  /** Server message about the description (kind "input"). */
  descriptionError?: string;
  descriptionRef?: Ref<HTMLDivElement>;
  presetsRef?: Ref<HTMLElement>;
}

function joined(messages: string[] | undefined): string | undefined {
  return messages && messages.length > 0 ? messages.join(" ") : undefined;
}

export function generateBlockedReason(args: {
  health: HealthState;
  usersValid: boolean;
  description: string;
  waiting: boolean;
}): string | null {
  if (args.health.status === "ready" && !args.health.health.gemini_configured) return GEMINI_OFF_REASON;
  if (!args.usersValid) return USERS_INPUT_ERROR;
  const { status, length } = descriptionStatus(args.description);
  if (status === "too_short") return tooShortReason(length);
  if (status === "too_long") return TOO_LONG_REASON;
  if (args.waiting) return WAIT_REASON;
  return null;
}

export function PlannerForm({
  presets,
  health,
  description,
  onDescriptionChange,
  users,
  onUsersChange,
  onUsersCommit,
  onGenerate,
  onPickPreset,
  loading,
  waiting,
  currentPreset,
  fieldErrors,
  descriptionError,
  descriptionRef,
  presetsRef,
}: PlannerFormProps) {
  const [usersValid, setUsersValid] = useState(true);
  const blocked = generateBlockedReason({ health, usersValid, description, waiting });
  const presetsBlocked = loading || waiting || !usersValid;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || blocked !== null) return;
    onGenerate(description);
  }

  return (
    <form onSubmit={submit} aria-label="Plan input" noValidate className="flex flex-col gap-6">
      <PresetPicker
        ref={presetsRef}
        presets={presets}
        onPick={onPickPreset}
        disabled={presetsBlocked}
        current={currentPreset}
        error={joined(fieldErrors.preset)}
      />
      <div ref={descriptionRef}>
        <DescriptionField
          value={description}
          onChange={onDescriptionChange}
          disabled={loading}
          serverError={joined(fieldErrors.description) ?? descriptionError}
        />
      </div>
      <UsersControl
        value={users}
        onChange={onUsersChange}
        onCommit={onUsersCommit}
        onValidityChange={setUsersValid}
        disabled={loading}
        serverError={joined(fieldErrors.users)}
      />
      <div className="flex flex-col items-start gap-2">
        <Button
          type="submit"
          loading={loading}
          loadingLabel={GENERATING_LABEL}
          disabled={blocked !== null}
          disabledReason={blocked ?? undefined}
          className="w-full sm:w-auto"
        >
          {GENERATE_LABEL}
        </Button>
        <p className="text-xs text-text-2">{GENERATE_NOTE}</p>
      </div>
    </form>
  );
}
