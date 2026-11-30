/**
 * ApiError → what the error panel shows (Requirement 7). Backend messages are
 * shown only for the kinds the core writes for beginners (7.2); everything
 * else gets a fixed message, so no raw or internal text reaches the page.
 */
import { CLIENT_ERROR_MESSAGES, detailsForField, type ApiError } from "../api/errors";

export const GENERIC_ERROR_MESSAGE = "Something went wrong. Please try again.";

export type RecoveryAction =
  | "retry"
  /** Re-enable only after `retryAfter` seconds (Requirement 7.4). */
  | "wait_and_retry"
  | "load_sample"
  | "edit_description"
  | "fix_fields";

export type FormField = "description" | "preset" | "users" | "usage";
const FORM_FIELDS: readonly FormField[] = ["description", "preset", "users", "usage"];

export interface ErrorView {
  kind: string;
  title: string;
  message: string;
  actions: RecoveryAction[];
  /** Seconds to wait, from Retry-After; null when not sent. */
  retryAfter: number | null;
  /** Validation messages per form field (Requirement 7.3). */
  fieldErrors: Partial<Record<FormField, string[]>>;
  /** True for a cancelled request: show nothing. */
  silent: boolean;
}

interface KindText {
  title: string;
  actions: RecoveryAction[];
  /** Show the backend message (7.2); otherwise a fixed message is used. */
  useApiMessage?: boolean;
  message?: string;
}

const KINDS: Readonly<Record<string, KindText>> = {
  input: { title: "Check your description", actions: ["edit_description"], useApiMessage: true },
  validation_error: { title: "Check the highlighted fields", actions: ["fix_fields"], useApiMessage: true },
  payload_too_large: { title: "Request too large", actions: ["edit_description"], useApiMessage: true },
  rate_limited: { title: "Too many requests", actions: ["wait_and_retry"], useApiMessage: true },
  quota: { title: "Gemini quota reached", actions: ["load_sample", "retry"], useApiMessage: true },
  missing_key: { title: "Gemini is not set up", actions: ["load_sample"], useApiMessage: true },
  invalid_key: { title: "Gemini API key rejected", actions: ["load_sample"], useApiMessage: true },
  model_unavailable: { title: "Gemini model unavailable", actions: ["load_sample", "retry"], useApiMessage: true },
  network: { title: "Cannot reach Gemini", actions: ["retry"], useApiMessage: true },
  bad_output: { title: "Unreadable Gemini response", actions: ["retry"], useApiMessage: true },
  api_error: { title: "Gemini returned an error", actions: ["retry"], useApiMessage: true },
  client_network: { title: "Cannot reach the server", actions: ["retry"], message: CLIENT_ERROR_MESSAGES.client_network },
  backend_unavailable: {
    title: "Server not responding",
    actions: ["retry"],
    message: CLIENT_ERROR_MESSAGES.backend_unavailable,
  },
  invalid_response: {
    title: "Unreadable server response",
    actions: ["retry"],
    message: CLIENT_ERROR_MESSAGES.invalid_response,
  },
};

/** internal_error, unknown, not_found, method_not_allowed, unexpected and any unrecognised kind (7.7). */
const FALLBACK: KindText = { title: "Something went wrong", actions: ["retry"], message: GENERIC_ERROR_MESSAGE };

function fieldErrors(error: ApiError): Partial<Record<FormField, string[]>> {
  const out: Partial<Record<FormField, string[]>> = {};
  for (const field of FORM_FIELDS) {
    const messages = detailsForField(error, field).map((d) => d.msg);
    if (messages.length > 0) out[field] = messages;
  }
  return out;
}

export function errorView(error: ApiError): ErrorView {
  if (error.kind === "aborted") {
    return {
      kind: error.kind,
      title: "",
      message: "",
      actions: [],
      retryAfter: null,
      fieldErrors: {},
      silent: true,
    };
  }
  // Own keys only, so a kind like "toString" cannot hit Object.prototype.
  const text = Object.hasOwn(KINDS, error.kind) ? (KINDS[error.kind] ?? FALLBACK) : FALLBACK;
  const apiMessage = text.useApiMessage && error.fromBackend && error.message.trim() !== "";
  return {
    kind: error.kind,
    title: text.title,
    message: apiMessage ? error.message : (text.message ?? GENERIC_ERROR_MESSAGE),
    actions: [...text.actions],
    retryAfter: error.retryAfter,
    fieldErrors: error.kind === "validation_error" ? fieldErrors(error) : {},
    silent: false,
  };
}
