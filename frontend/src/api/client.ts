/**
 * The single HTTP helper for the Spec2Cloud API. Components never call fetch
 * directly; they use the functions in endpoints.ts.
 *
 * - Paths are relative (/api/...), so the Vite dev and preview proxies work.
 *   VITE_API_BASE_URL may prefix them for a separate-origin deployment.
 * - No credentials, cookies or keys are ever sent.
 * - Every failure becomes an ApiError; nothing is logged.
 */
import { ApiError, clientError, parseErrorBody, parseRetryAfter } from "./errors";
import type { Check } from "./guards";

export type ApiPath = `/api/${string}`;

export interface RequestOptions {
  signal?: AbortSignal;
}

/** Gateway statuses that mean "the API server did not answer" when no Error_Body is present. */
const GATEWAY_STATUSES = new Set([502, 503, 504]);

export function apiUrl(path: ApiPath): string {
  const base = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");
  return `${base}${path}`;
}

function isAbort(error: unknown, signal: AbortSignal | undefined): boolean {
  return (
    signal?.aborted === true ||
    (typeof error === "object" && error !== null && "name" in error && error.name === "AbortError")
  );
}

function parseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  if (text.trim() === "") return { ok: false };
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false };
  }
}

/** Turn a non-2xx response into an ApiError, preserving the backend's kind when present. */
function errorFromResponse(status: number, text: string, retryAfter: number | null): ApiError {
  const parsed = parseJson(text);
  const body = parsed.ok ? parseErrorBody(parsed.value) : null;
  if (body) {
    return new ApiError({
      kind: body.error.kind,
      message: body.error.message,
      details: body.error.details,
      status,
      retryAfter,
      fromBackend: true,
    });
  }
  return clientError(GATEWAY_STATUSES.has(status) ? "backend_unavailable" : "unexpected", status, retryAfter);
}

async function send(url: string, init: RequestInit, signal: AbortSignal | undefined) {
  try {
    const response = await fetch(url, init);
    const text = await response.text();
    return { response, text };
  } catch (error) {
    throw clientError(isAbort(error, signal) ? "aborted" : "client_network");
  }
}

/**
 * Perform one JSON request and return the body only if it passes `check`.
 * A 2xx body that is not JSON, or not the expected shape, is never returned
 * as data: it becomes `invalid_response`.
 */
export async function requestJson<T>(
  method: "GET" | "POST",
  path: ApiPath,
  check: Check<T>,
  body?: unknown,
  options: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const init: RequestInit = { method, headers, credentials: "omit", signal: options.signal };

  if (method === "POST") {
    let serialized: string | undefined;
    try {
      serialized = JSON.stringify(body);
    } catch {
      serialized = undefined;
    }
    if (serialized === undefined) throw clientError("unexpected");
    headers["Content-Type"] = "application/json";
    init.body = serialized;
  }

  const { response, text } = await send(apiUrl(path), init, options.signal);
  const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));

  if (!response.ok) throw errorFromResponse(response.status, text, retryAfter);

  const parsed = parseJson(text);
  if (!parsed.ok || !check(parsed.value)) {
    throw clientError("invalid_response", response.status);
  }
  return parsed.value;
}
