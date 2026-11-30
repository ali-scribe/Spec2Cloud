import { describe, expect, it } from "vitest";
import { callOf, mockFetch } from "../test/fetchMock";
import { calculateCosts, createAudit, getHealth, getPresets } from "./endpoints";
import { ApiError } from "./errors";
import type { CostResult, UsageItem } from "./types";

const HEALTH = { status: "ok", gemini_configured: true, pricing_last_verified: null };
const PRESETS = { presets: [{ name: "Campus Carpool FYP", description: "d" }], sample_label: "s" };
const USAGE: UsageItem = {
  service_name: "Cloud Run",
  pricing_key: "cloud_run_requests",
  baseline_quantity: 1500.5,
  period: "day",
  usage_unit: "requests",
  assumption: "3 requests per user per day",
};
const COSTS: CostResult = {
  summary: {
    users: 100,
    rate_pkr: 278,
    lines: [],
    dropped_keys: [],
    gross_known_usd: 0,
    net_known_usd: 0,
    unknown_line_count: 0,
    net_known_pkr: 0,
    gross_known_pkr: 0,
    has_unknown: false,
    notes: [],
  },
  rate: { rate: 278, live: false, label: "fallback, not live" },
  coverage: { priced_services: 0, total_services: 0, unknown_services: [] },
};

function sentBody(fetch: ReturnType<typeof mockFetch>): string {
  return String(callOf(fetch)[1].body);
}

describe("getHealth and getPresets", () => {
  it("GET /api/health", async () => {
    const fetch = mockFetch({ status: 200, body: HEALTH });
    await expect(getHealth()).resolves.toEqual(HEALTH);
    expect(callOf(fetch)[0]).toBe("/api/health");
    expect(callOf(fetch)[1].method).toBe("GET");
  });

  it("GET /api/presets", async () => {
    const fetch = mockFetch({ status: 200, body: PRESETS });
    await expect(getPresets()).resolves.toEqual(PRESETS);
    expect(callOf(fetch)[0]).toBe("/api/presets");
    expect(callOf(fetch)[1].method).toBe("GET");
  });

  it("rejects a presets response with a malformed item", async () => {
    mockFetch({ status: 200, body: { presets: [{ name: "x" }], sample_label: "s" } });
    await expect(getPresets()).rejects.toMatchObject({ kind: "invalid_response" });
  });
});

describe("createAudit", () => {
  it("sends only the preset and users", async () => {
    const fetch = mockFetch({ status: 422, body: { error: { kind: "input", message: "m" } } });
    await createAudit({ preset: "Campus Carpool FYP", users: 20000 }).catch(() => undefined);
    expect(callOf(fetch)[0]).toBe("/api/audits");
    expect(callOf(fetch)[1].method).toBe("POST");
    expect(sentBody(fetch)).toBe('{"preset":"Campus Carpool FYP","users":20000}');
  });

  it("sends only the description and omits users when undefined", async () => {
    const fetch = mockFetch({ status: 422, body: { error: { kind: "input", message: "m" } } });
    await createAudit({ description: "A food rescue app" }).catch(() => undefined);
    expect(sentBody(fetch)).toBe('{"description":"A food rescue app"}');
  });

  it("strips fields the server must never receive from the browser", async () => {
    const fetch = mockFetch({ status: 422, body: { error: { kind: "input", message: "m" } } });
    const smuggled = {
      preset: "E-Commerce MVP",
      users: 100,
      model: "gemini-x",
      api_key: "AIza-not-a-key",
      rate: 1,
      total: 0,
    };
    await createAudit(smuggled).catch(() => undefined);
    expect(JSON.parse(sentBody(fetch))).toEqual({ preset: "E-Commerce MVP", users: 100 });
  });

  it("propagates backend errors as ApiError", async () => {
    mockFetch({
      status: 503,
      body: { error: { kind: "missing_key", message: "API key missing or invalid", details: [] } },
    });
    const error = await createAudit({ description: "x".repeat(40) }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: "missing_key", status: 503 });
  });
});

describe("calculateCosts", () => {
  it("POSTs usage byte-identical to what the audit returned", async () => {
    const fetch = mockFetch({ status: 200, body: COSTS });
    await expect(calculateCosts({ usage: [USAGE, USAGE], users: 100 })).resolves.toEqual(COSTS);
    expect(callOf(fetch)[0]).toBe("/api/costs");
    expect(callOf(fetch)[1].method).toBe("POST");
    expect(sentBody(fetch)).toBe(JSON.stringify({ usage: [USAGE, USAGE], users: 100 }));
  });

  it("strips extra fields from usage items and the request", async () => {
    const fetch = mockFetch({ status: 200, body: COSTS });
    const item = { ...USAGE, unit_price_usd: 0, monthly_cost: 0 };
    const request = { usage: [item], users: 5000, rate_pkr: 1, total_usd: 0 };
    await calculateCosts(request);
    expect(JSON.parse(sentBody(fetch))).toEqual({ usage: [USAGE], users: 5000 });
  });

  it("propagates 422 validation details", async () => {
    const details = [{ loc: ["body", "users"], msg: "Input should be greater than or equal to 100" }];
    mockFetch({
      status: 422,
      body: { error: { kind: "validation_error", message: "Check the fields.", details } },
    });
    const error = await calculateCosts({ usage: [USAGE], users: 1 }).catch((e: unknown) => e);
    expect(error).toMatchObject({ kind: "validation_error", status: 422, details });
  });
});
