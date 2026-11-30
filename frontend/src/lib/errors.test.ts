import { describe, expect, it } from "vitest";
import { ApiError, BACKEND_ERROR_STATUS, clientError, CLIENT_ERROR_MESSAGES, type ClientErrorKind } from "../api/errors";
import { errorView, GENERIC_ERROR_MESSAGE } from "./errors";

const backend = (kind: string, message = `API says ${kind}`, extra: Partial<ConstructorParameters<typeof ApiError>[0]> = {}) =>
  new ApiError({ kind, message, status: 400, fromBackend: true, ...extra });

const API_MESSAGE_KINDS = [
  "input",
  "missing_key",
  "invalid_key",
  "quota",
  "model_unavailable",
  "network",
  "bad_output",
  "api_error",
  "rate_limited",
  "payload_too_large",
];

describe("errorView", () => {
  it.each(Object.keys(BACKEND_ERROR_STATUS))("%s has a title and at least one action", (kind) => {
    const view = errorView(backend(kind));
    expect(view.title.length).toBeGreaterThan(0);
    expect(view.actions.length).toBeGreaterThan(0);
    expect(view.silent).toBe(false);
  });

  it.each(API_MESSAGE_KINDS)("%s shows the API message (Requirement 7.2)", (kind) => {
    expect(errorView(backend(kind)).message).toBe(`API says ${kind}`);
  });

  it.each(["internal_error", "unknown", "not_found", "method_not_allowed", "something_new", "toString", "__proto__"])(
    "%s shows only the generic message (Requirement 7.7)",
    (kind) => {
      const view = errorView(backend(kind, "Traceback: secret"));
      expect(view).toMatchObject({ title: "Something went wrong", message: GENERIC_ERROR_MESSAGE, actions: ["retry"] });
    },
  );

  it.each(["missing_key", "invalid_key", "quota", "model_unavailable"])("%s offers an offline sample (7.5)", (kind) => {
    expect(errorView(backend(kind)).actions).toContain("load_sample");
  });

  it("rate_limited waits for Retry-After (7.4)", () => {
    expect(errorView(backend("rate_limited", "Too many", { retryAfter: 42 }))).toMatchObject({
      actions: ["wait_and_retry"],
      retryAfter: 42,
    });
  });

  it("validation_error maps details to form fields (7.3)", () => {
    const view = errorView(
      backend("validation_error", "The request is not valid.", {
        details: [
          { loc: ["body", "users"], msg: "too small" },
          { loc: ["body", "usage", 0, "period"], msg: "bad period" },
          { loc: ["body"], msg: "whole body" },
        ],
      }),
    );
    expect(view).toMatchObject({ title: "Check the highlighted fields", message: "The request is not valid.", actions: ["fix_fields"] });
    expect(view.fieldErrors).toEqual({ users: ["too small"], usage: ["bad period"] });
  });

  it.each<ClientErrorKind>(["client_network", "backend_unavailable", "invalid_response", "unexpected"])(
    "frontend classification %s uses its fixed message",
    (kind) => {
      const view = errorView(clientError(kind, kind === "client_network" ? null : 502));
      expect(view.message).toBe(kind === "unexpected" ? GENERIC_ERROR_MESSAGE : CLIENT_ERROR_MESSAGES[kind]);
      expect(view.actions).toEqual(["retry"]);
    },
  );

  it("client_network shows the Requirement 7.6 text", () => {
    expect(errorView(clientError("client_network")).message).toBe(
      "Cannot reach the Spec2Cloud server. Check your connection or try again.",
    );
  });

  it("a backend-named kind without a backend body does not show its message", () => {
    const forged = new ApiError({ kind: "quota", message: "raw text", status: 429, fromBackend: false });
    expect(errorView(forged).message).toBe(GENERIC_ERROR_MESSAGE);
  });

  it("aborted is silent", () => {
    expect(errorView(clientError("aborted"))).toEqual({
      kind: "aborted",
      title: "",
      message: "",
      actions: [],
      retryAfter: null,
      fieldErrors: {},
      silent: true,
    });
  });
});
