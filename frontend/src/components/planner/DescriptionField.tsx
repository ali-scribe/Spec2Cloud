/**
 * The app description (Requirement 3.1): a textarea with a live count. The
 * text is never trimmed, cut or rewritten here; the length rule
 * (descriptionStatus, on the trimmed text as the core does it) only decides
 * whether Generate is enabled and which message is shown.
 */
import { descriptionStatus, MAX_DESCRIPTION_CHARS, MIN_DESCRIPTION_CHARS } from "../../lib/limits";
import { formatQuantity } from "../../lib/format";
import { Field } from "../ui/Field";

export const DESCRIPTION_LABEL = "Describe your app";
export const DESCRIPTION_HINT = `What it does, who uses it and its main features. ${formatQuantity(MIN_DESCRIPTION_CHARS)} to ${formatQuantity(MAX_DESCRIPTION_CHARS)} characters.`;

export function tooLongMessage(length: number): string {
  return `The description has ${formatQuantity(length)} characters. Shorten it to ${formatQuantity(MAX_DESCRIPTION_CHARS)} or fewer.`;
}

export interface DescriptionFieldProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** A message from the server about this field (validation_error or input). */
  serverError?: string;
}

export function DescriptionField({ value, onChange, disabled, serverError }: DescriptionFieldProps) {
  const { status, length } = descriptionStatus(value);
  const error = status === "too_long" ? tooLongMessage(length) : serverError;
  return (
    <Field
      label={DESCRIPTION_LABEL}
      name="description"
      multiline
      rows={6}
      value={value}
      onChange={onChange}
      disabled={disabled}
      hint={DESCRIPTION_HINT}
      error={error}
      countMax={MAX_DESCRIPTION_CHARS}
    />
  );
}
