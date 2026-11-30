import { describe, expect, it } from "vitest";
import {
  ApiError,
  BACKEND_ERROR_STATUS,
  CLIENT_ERROR_MESSAGES,
  clientError,
  detailsForField,
  isApiError,
  parseErrorBody,
  parseRetryAfter,
} from "./errors";

describe("parseErrorBody", () => {
  it("accepts a full Error_Body", () => {
    const body = { error: { kind: "input", message: "Too short.", details: [] } };
    expect(parseErrorBody(body)).toEqual(body);
  });

  it("defaults missing details to an empty list", () => {
    expect(parseErrorBody({ error: { kind: "quota", message: "Quota." } })).toEqual({
      error: { kind: "quota", message: "Quota.", details: [] },
    });
  });

  it("drops malformed detail entries and keeps valid ones", () => {
    const parsed = parseErrorBody({
      error: {
        kind: "validation_error",
        message: "Check the fields.",
        details: [
          { loc: ["body", "usage", 0, "period"], msg: "Input should be 'day' or 'month'" },
          { loc: "body", msg: "not a list" },
          { loc: ["body"], msg: 3 },
          { loc: [{}], msg: "bad part" },
          "text",
        ],
      },
    });
    expect(parsed?.error.details).toEqual([
      { loc: ["body", "usage", 0, "period"], msg: "Input should be 'day' or 'month'" },
    ]);
  });

  it("drops extra fields from details", () => {
    const parsed = parseErrorBody({
      error: { kind: "k", message: "m", details: [{ loc: ["body"], msg: "x", input: "secret" }] },
    });
    expect(parsed?.error.details).toEqual([{ loc: ["body"], msg: "x" }]);
  });

  it.each([
    ["null", null],
    ["an array", []],
    ["no error object", { detail: "Not Found" }],
    ["an empty kind", { error: { kind: "", message: "m" } }],
    ["an empty message", { error: { kind: "k", message: "" } }],
    ["a numeric kind", { error: { kind: 1, message: "m" } }],
    ["a string error", { error: "boom" }],
  ])("rejects %s", (_label, value) => {
    expect(parseErrorBody(value)).toBeNull();
  });
});

describe("parseRetryAfter", () => {
  it.each([
    ["30", 30],
    [" 5 ", 5],
    ["0", 0],
  ])("reads %j as %i seconds", (header, seconds) => {
    expect(parseRetryAfter(header)).toBe(seconds);
  });

  it.each([null, "", "-1", "1.5", "soon", "Wed, 21 Oct 2026 07:28:00 GMT", "99999999999999999999"])(
    "returns null for %j",
    (header) => {
      expect(parseRetryAfter(header)).toBeNull();
    },
  );
});

describe("detailsForField", () => {
  const error = new ApiError({
    kind: "validation_error",
    message: "Check the fields.",
    status: 422,
    details: [
      { loc: ["body", "users"], msg: "too big" },
      { loc: ["body", "usage", 2, "period"], msg: "bad period" },
      { loc: ["users"], msg: "no body prefix" },
      { loc: ["body"], msg: "whole body" },
    ],
  });

  it("matches the field after the body prefix and without it", () => {
    expect(detailsForField(error, "users").map((d) => d.msg)).toEqual(["too big", "no body prefix"]);
    expect(detailsForField(error, "usage").map((d) => d.msg)).toEqual(["bad period"]);
    expect(detailsForField(error, "description")).toEqual([]);
  });
});

describe("ApiError and client errors", () => {
  it("fills defaults", () => {
    const error = new ApiError({ kind: "unknown", message: "m", status: 500 });
    expect(error).toMatchObject({ details: [], retryAfter: null, fromBackend: false, name: "ApiError" });
    expect(error).toBeInstanceOf(Error);
    expect(isApiError(error)).toBe(true);
    expect(isApiError(new Error("x"))).toBe(false);
  });

  it("gives every client kind a fixed, non-empty message", () => {
    for (const [kind, message] of Object.entries(CLIENT_ERROR_MESSAGES)) {
      expect(message.length).toBeGreaterThan(10);
      expect(clientError(kind as keyof typeof CLIENT_ERROR_MESSAGES).message).toBe(message);
    }
  });

  it("lists every backend kind the backend sends, with its status", () => {
    expect(BACKEND_ERROR_STATUS).toEqual({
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
    });
  });
});
