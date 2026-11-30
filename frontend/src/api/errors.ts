/**
 * Typed API errors. Every failed request becomes an ApiError, so callers can
 * branch on `kind` and `status` instead of matching message text.
 *
 * Backend kinds come from backend/errors.py and backend/limits.py, and their
 * messages are shown as sent: the core writes them for beginners and they
 * contain no secrets. Client kinds are produced here, with fixed messages that
 * never include raw response text.
 */
import type { ErrorBody, ErrorDetail } from "./types";

/** Kinds the backend can send in Error_Body.error.kind, with their HTTP status. */
export const BACKEND_ERROR_STATUS = {
  validation_error: 422,
  input: 422,
  payload_too_large: 413,
  rate_limited: 429,
  quota: 429,
  missing_key: 503,
  model_unavailable: 503,
  invalid_key: 502,
  network: 502,
  bad_output: 502,
  api_error: 502,
  unknown: 500,
  internal_error: 500,
  not_found: 404,
  method_not_allowed: 405,
} as const;

export type BackendErrorKind = keyof typeof BACKEND_ERROR_STATUS;

/** Kinds produced in the browser when no valid Error_Body is available. */
export type ClientErrorKind =
  | "client_network" // fetch failed: offline, DNS, refused connection or CORS
  | "backend_unavailable" // a gateway (for example the dev proxy) answered 502/503/504 without an Error_Body
  | "unexpected" // any other non-2xx response without an Error_Body
  | "invalid_response" // a 2xx response that is not the expected JSON shape
  | "aborted"; // the caller cancelled the request

/** Known kinds. An unrecognised backend kind is kept as-is (string). */
export type ApiErrorKind = BackendErrorKind | ClientErrorKind | (string & {});

export const CLIENT_ERROR_MESSAGES: Record<ClientErrorKind, string> = {
  client_network: "Cannot reach the Spec2Cloud server. Check your connection or try again.",
  backend_unavailable:
    "The Spec2Cloud server is not responding right now. Please try again in a moment.",
  unexpected: "Something went wrong. Please try again.",
  invalid_response: "The server sent a response the app could not read. Please try again.",
  aborted: "The request was cancelled.",
};

export interface ApiErrorInit {
  kind: ApiErrorKind;
  message: string;
  /** HTTP status, or null when no response was received. */
  status: number | null;
  details?: ErrorDetail[];
  /** Seconds from the Retry-After header, or null when absent or invalid. */
  retryAfter?: number | null;
  /** True when kind and message came from a backend Error_Body. */
  fromBackend?: boolean;
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly details: readonly ErrorDetail[];
  readonly retryAfter: number | null;
  readonly fromBackend: boolean;

  constructor(init: ApiErrorInit) {
    super(init.message);
    this.name = "ApiError";
    this.kind = init.kind;
    this.status = init.status;
    this.details = init.details ?? [];
    this.retryAfter = init.retryAfter ?? null;
    this.fromBackend = init.fromBackend ?? false;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

/** A client-side error with its fixed, safe message. */
export function clientError(
  kind: ClientErrorKind,
  status: number | null = null,
  retryAfter: number | null = null,
): ApiError {
  return new ApiError({ kind, message: CLIENT_ERROR_MESSAGES[kind], status, retryAfter });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isErrorDetail(value: unknown): value is ErrorDetail {
  return (
    isRecord(value) &&
    typeof value.msg === "string" &&
    Array.isArray(value.loc) &&
    value.loc.every((part) => typeof part === "string" || typeof part === "number")
  );
}

/**
 * Accept a value as an Error_Body when `error.kind` and `error.message` are
 * non-empty strings. `details` defaults to [] (the backend schema gives it a
 * default), and malformed detail entries are dropped rather than trusted.
 */
export function parseErrorBody(value: unknown): ErrorBody | null {
  if (!isRecord(value) || !isRecord(value.error)) return null;
  const { kind, message, details } = value.error;
  if (typeof kind !== "string" || kind === "" || typeof message !== "string" || message === "") {
    return null;
  }
  const safeDetails = Array.isArray(details) ? details.filter(isErrorDetail) : [];
  return {
    error: {
      kind,
      message,
      details: safeDetails.map((d) => ({ loc: [...d.loc], msg: d.msg })),
    },
  };
}

/** Retry-After in whole seconds (the backend sends delta-seconds). */
export function parseRetryAfter(header: string | null): number | null {
  if (header === null) return null;
  const trimmed = header.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const seconds = Number(trimmed);
  return Number.isSafeInteger(seconds) ? seconds : null;
}

/** Validation details whose location (after "body") starts with `field`. */
export function detailsForField(error: ApiError, field: string): ErrorDetail[] {
  return error.details.filter((d) => (d.loc[0] === "body" ? d.loc[1] : d.loc[0]) === field);
}
