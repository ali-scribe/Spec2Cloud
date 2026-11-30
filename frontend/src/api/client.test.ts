import { describe, expect, it } from "vitest";
import { callOf, mockFetch } from "../test/fetchMock";
import { apiUrl, requestJson } from "./client";
import { ApiError, CLIENT_ERROR_MESSAGES } from "./errors";
import { isHealthResponse } from "./guards";

const HEALTH = { status: "ok", gemini_configured: false, pricing_last_verified: "2026-11-29" };

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    return error as ApiError;
  }
  throw new Error("expected the request to fail");
}

function errorBody(kind: string, message: string, details: unknown[] = []) {
  return { error: { kind, message, details } };
}

describe("requestJson success", () => {
  it("GETs a relative /api path without credentials and returns checked JSON", async () => {
    const fetch = mockFetch({ status: 200, body: HEALTH });
    await expect(requestJson("GET", "/api/health", isHealthResponse)).resolves.toEqual(HEALTH);
    const [url, init] = callOf(fetch);
    expect(url).toBe("/api/health");
    expect(init.method).toBe("GET");
    expect(init.credentials).toBe("omit");
    expect(init.body).toBeUndefined();
    expect(init.headers).toEqual({ Accept: "application/json" });
  });

  it("POSTs a JSON body with a JSON content type", async () => {
    const fetch = mockFetch({ status: 200, body: HEALTH });
    await requestJson("POST", "/api/audits", isHealthResponse, { preset: "X", users: 100 });
    const [, init] = callOf(fetch);
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"preset":"X","users":100}');
    expect(init.headers).toEqual({
      Accept: "application/json",
      "Content-Type": "application/json",
    });
  });

  it("passes the abort signal to fetch", async () => {
    const fetch = mockFetch({ status: 200, body: HEALTH });
    const controller = new AbortController();
    await requestJson("GET", "/api/health", isHealthResponse, undefined, {
      signal: controller.signal,
    });
    expect(callOf(fetch)[1].signal).toBe(controller.signal);
  });

  it("builds same-origin URLs when no base URL is configured", () => {
    expect(apiUrl("/api/presets")).toBe("/api/presets");
  });
});

describe("requestJson invalid 2xx responses", () => {
  it.each([
    ["non-JSON text", { status: 200, text: "<html>proxy</html>" }],
    ["an empty body", { status: 200, text: "" }],
    ["the wrong shape", { status: 200, body: { status: "ok" } }],
    ["a wrong enum value", { status: 200, body: { ...HEALTH, status: "degraded" } }],
    ["a JSON array", { status: 200, body: [HEALTH] }],
  ])("turns %s into invalid_response", async (_label, response) => {
    mockFetch(response);
    const error = await failure(requestJson("GET", "/api/health", isHealthResponse));
    expect(error.kind).toBe("invalid_response");
    expect(error.status).toBe(200);
    expect(error.fromBackend).toBe(false);
    expect(error.message).toBe(CLIENT_ERROR_MESSAGES.invalid_response);
  });

  it("rejects a body that cannot be serialised before sending", async () => {
    const fetch = mockFetch();
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    const error = await failure(requestJson("POST", "/api/costs", isHealthResponse, cyclic));
    expect(error.kind).toBe("unexpected");
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("requestJson backend errors", () => {
  it("keeps 413 payload_too_large", async () => {
    mockFetch({ status: 413, body: errorBody("payload_too_large", "Request too large.") });
    const error = await failure(requestJson("POST", "/api/audits", isHealthResponse, {}));
    expect(error).toMatchObject({ kind: "payload_too_large", status: 413, fromBackend: true });
    expect(error.message).toBe("Request too large.");
  });

  it("keeps 422 validation details", async () => {
    const details = [{ loc: ["body", "users"], msg: "Input should be less than or equal to 100000" }];
    mockFetch({ status: 422, body: errorBody("validation_error", "Check the fields.", details) });
    const error = await failure(requestJson("POST", "/api/costs", isHealthResponse, {}));
    expect(error).toMatchObject({ kind: "validation_error", status: 422 });
    expect(error.details).toEqual(details);
  });

  it("distinguishes 422 input from 422 validation_error", async () => {
    mockFetch({ status: 422, body: errorBody("input", "Describe your app in more detail.") });
    const error = await failure(requestJson("POST", "/api/audits", isHealthResponse, {}));
    expect(error.kind).toBe("input");
    expect(error.details).toEqual([]);
  });

  it("keeps 429 rate_limited with Retry-After seconds", async () => {
    mockFetch({
      status: 429,
      body: errorBody("rate_limited", "Too many requests."),
      headers: { "Retry-After": "42" },
    });
    const error = await failure(requestJson("GET", "/api/presets", isHealthResponse));
    expect(error).toMatchObject({ kind: "rate_limited", status: 429, retryAfter: 42 });
  });

  it("keeps 429 quota separate from rate_limited", async () => {
    mockFetch({ status: 429, body: errorBody("quota", "Gemini quota reached.") });
    const error = await failure(requestJson("POST", "/api/audits", isHealthResponse, {}));
    expect(error).toMatchObject({ kind: "quota", status: 429, retryAfter: null });
  });

  it.each(["invalid_key", "network", "bad_output", "api_error"])(
    "keeps 502 %s from the backend",
    async (kind) => {
      mockFetch({ status: 502, body: errorBody(kind, `Backend says ${kind}.`) });
      const error = await failure(requestJson("POST", "/api/audits", isHealthResponse, {}));
      expect(error).toMatchObject({ kind, status: 502, fromBackend: true });
      expect(error.message).toBe(`Backend says ${kind}.`);
    },
  );

  it.each(["missing_key", "model_unavailable"])("keeps 503 %s distinct", async (kind) => {
    mockFetch({ status: 503, body: errorBody(kind, `Backend says ${kind}.`) });
    const error = await failure(requestJson("POST", "/api/audits", isHealthResponse, {}));
    expect(error).toMatchObject({ kind, status: 503, fromBackend: true });
  });

  it("keeps an unrecognised backend kind rather than renaming it", async () => {
    mockFetch({ status: 500, body: errorBody("internal_error", "Something went wrong.") });
    const error = await failure(requestJson("GET", "/api/health", isHealthResponse));
    expect(error).toMatchObject({ kind: "internal_error", status: 500 });
  });
});

describe("requestJson errors without an Error_Body", () => {
  it.each([502, 503, 504])("maps a bare %i to backend_unavailable", async (status) => {
    mockFetch({ status, text: "Bad Gateway" });
    const error = await failure(requestJson("GET", "/api/health", isHealthResponse));
    expect(error).toMatchObject({ kind: "backend_unavailable", status, fromBackend: false });
    expect(error.message).toBe(CLIENT_ERROR_MESSAGES.backend_unavailable);
  });

  it.each([400, 404, 500])("maps a bare %i to unexpected", async (status) => {
    mockFetch({ status, text: "Traceback (most recent call last): secret" });
    const error = await failure(requestJson("GET", "/api/health", isHealthResponse));
    expect(error).toMatchObject({ kind: "unexpected", status });
    expect(error.message).toBe(CLIENT_ERROR_MESSAGES.unexpected);
    expect(error.message).not.toContain("Traceback");
  });

  it("does not trust a JSON error without kind and message", async () => {
    mockFetch({ status: 422, body: { detail: [{ loc: ["body"], msg: "x" }] } });
    const error = await failure(requestJson("POST", "/api/costs", isHealthResponse, {}));
    expect(error).toMatchObject({ kind: "unexpected", status: 422, fromBackend: false });
  });

  it("keeps Retry-After on a bare 503", async () => {
    mockFetch({ status: 503, text: "", headers: { "Retry-After": "7" } });
    const error = await failure(requestJson("GET", "/api/health", isHealthResponse));
    expect(error).toMatchObject({ kind: "backend_unavailable", retryAfter: 7 });
  });
});

describe("requestJson transport failures", () => {
  it("maps a fetch rejection to client_network with no status", async () => {
    mockFetch(new TypeError("Failed to fetch"));
    const error = await failure(requestJson("GET", "/api/health", isHealthResponse));
    expect(error).toMatchObject({ kind: "client_network", status: null, fromBackend: false });
    expect(error.message).toBe(CLIENT_ERROR_MESSAGES.client_network);
  });

  it("maps an AbortError to aborted", async () => {
    mockFetch(new DOMException("The operation was aborted.", "AbortError"));
    const error = await failure(requestJson("GET", "/api/health", isHealthResponse));
    expect(error.kind).toBe("aborted");
  });

  it("maps any rejection after the caller aborted to aborted", async () => {
    mockFetch(new TypeError("network"));
    const controller = new AbortController();
    controller.abort();
    const error = await failure(
      requestJson("GET", "/api/health", isHealthResponse, undefined, { signal: controller.signal }),
    );
    expect(error.kind).toBe("aborted");
  });
});
