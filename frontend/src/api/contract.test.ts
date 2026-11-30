/**
 * Contract tests: the TypeScript client against the backend's OpenAPI
 * snapshot (src/api/openapi.snapshot.json) and the captured fixtures
 * (tests/e2e/fixtures). Any unexpected contract change fails here.
 *
 * Refresh the snapshot and fixtures only together with a reviewed backend
 * change (see tests/e2e/fixtures/README.md).
 */
import { describe, expect, it } from "vitest";
import { callOf, mockFetch } from "../test/fetchMock";
import { requestJson } from "./client";
import { calculateCosts, createAudit, getHealth, getPresets } from "./endpoints";
import { ApiError, BACKEND_ERROR_STATUS, parseErrorBody, parseRetryAfter } from "./errors";
import { SHAPES_BY_COMPONENT, isUsageItem, type Check } from "./guards";
import type { AuditRequest, CostRequest } from "./types";

// ------------------------------------------------------------- loading ----
type Schema = { [key: string]: unknown };

interface Fixture {
  capture: { method: "live" | "deterministic"; note: string };
  request: { method: "GET" | "POST"; path: string; body: unknown; body_note?: string };
  response: { status: number; headers: Record<string, string>; body: unknown };
}

const snapshot = Object.values(
  import.meta.glob<Schema>("./openapi.snapshot.json", { eager: true, import: "default" }),
)[0] as Schema;
const fixtureModules = import.meta.glob<Fixture>("../../tests/e2e/fixtures/*/*.json", {
  eager: true,
  import: "default",
});
const manifest = Object.values(
  import.meta.glob<{ fixtures: { file: string; status: number; kind: string | null }[] }>(
    "../../tests/e2e/fixtures/manifest.json",
    { eager: true, import: "default" },
  ),
)[0] ?? { fixtures: [] };

const FIXTURES = Object.entries(fixtureModules).map(([path, fixture]) => ({
  file: path.replace("../../tests/e2e/fixtures/", ""),
  fixture,
}));
const byFile = new Map(FIXTURES.map((f) => [f.file, f.fixture]));

function fixture(file: string): Fixture {
  const found = byFile.get(file);
  if (!found) throw new Error(`missing fixture ${file}`);
  return found;
}

const schemas = (snapshot.components as Schema).schemas as Record<string, Schema>;
const paths = snapshot.paths as Record<string, Record<string, Schema>>;

function component(name: string): Schema {
  const found = schemas[name];
  if (!found) throw new Error(`snapshot has no component ${name}`);
  return found;
}

function refName(schema: Schema): string | null {
  return typeof schema.$ref === "string" ? schema.$ref.replace("#/components/schemas/", "") : null;
}

function properties(schema: Schema): Record<string, Schema> {
  return (schema.properties ?? {}) as Record<string, Schema>;
}

// ------------------------------------------------ strict schema validator ----
/**
 * A small validator for the subset of JSON Schema the backend emits. It is
 * stricter than the backend: unknown object properties are errors, so a new
 * response field shows up here before the UI depends on it.
 */
function validate(schema: Schema, value: unknown, at = "$"): string[] {
  const ref = refName(schema);
  if (ref) return validate(component(ref), value, at);
  if (Array.isArray(schema.anyOf)) {
    const branches = schema.anyOf as Schema[];
    return branches.some((b) => validate(b, value, at).length === 0)
      ? []
      : [`${at}: matches no anyOf branch`];
  }
  const errors: string[] = [];
  if ("const" in schema && value !== schema.const) errors.push(`${at}: expected const`);
  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) errors.push(`${at}: not in enum`);
  switch (schema.type) {
    case "null":
      if (value !== null) errors.push(`${at}: expected null`);
      break;
    case "string":
      if (typeof value !== "string") errors.push(`${at}: expected string`);
      break;
    case "boolean":
      if (typeof value !== "boolean") errors.push(`${at}: expected boolean`);
      break;
    case "integer":
      if (!Number.isInteger(value)) errors.push(`${at}: expected integer`);
      break;
    case "number":
      if (typeof value !== "number") errors.push(`${at}: expected number`);
      break;
    case "array": {
      if (!Array.isArray(value)) return [...errors, `${at}: expected array`];
      if (typeof schema.minItems === "number" && value.length < schema.minItems)
        errors.push(`${at}: too few items`);
      if (typeof schema.maxItems === "number" && value.length > schema.maxItems)
        errors.push(`${at}: too many items`);
      const items = schema.items as Schema | undefined;
      if (items) value.forEach((v, i) => errors.push(...validate(items, v, `${at}[${i}]`)));
      break;
    }
    case "object": {
      if (typeof value !== "object" || value === null || Array.isArray(value))
        return [...errors, `${at}: expected object`];
      const record = value as Record<string, unknown>;
      const props = properties(schema);
      for (const key of (schema.required ?? []) as string[]) {
        if (!(key in record)) errors.push(`${at}.${key}: required`);
      }
      for (const [key, v] of Object.entries(record)) {
        const prop = props[key];
        if (prop) errors.push(...validate(prop, v, `${at}.${key}`));
        else errors.push(`${at}.${key}: not in the snapshot`);
      }
      break;
    }
    default:
      break;
  }
  if (typeof value === "number") {
    if (typeof schema.minimum === "number" && value < schema.minimum) errors.push(`${at}: < min`);
    if (typeof schema.maximum === "number" && value > schema.maximum) errors.push(`${at}: > max`);
  }
  return errors;
}

/** Response schema for a fixture: the route's declared status, else the global Error_Body. */
function responseSchema(f: Fixture): Schema {
  const op = paths[f.request.path]?.[f.request.method.toLowerCase()];
  const declared = (op?.responses as Record<string, Schema> | undefined)?.[
    String(f.response.status)
  ];
  const content = (declared?.content as Record<string, Schema> | undefined)?.["application/json"];
  if (content) return content.schema as Schema;
  // Routing errors (unknown path, wrong method) are not declared per route.
  expect([404, 405]).toContain(f.response.status);
  return { $ref: "#/components/schemas/ErrorBody" };
}

// ------------------------------------------------------ snapshot ⇔ API ----
describe("OpenAPI snapshot: routes", () => {
  it("has exactly the four routes and methods", () => {
    const routes = Object.entries(paths).flatMap(([p, ops]) =>
      Object.keys(ops).map((m) => `${m.toUpperCase()} ${p}`),
    );
    expect(routes.sort()).toEqual([
      "GET /api/health",
      "GET /api/presets",
      "POST /api/audits",
      "POST /api/costs",
    ]);
  });

  it.each([
    ["/api/health", "get", null, "HealthResponse", ["200", "500"]],
    ["/api/presets", "get", null, "PresetsResponse", ["200", "429", "500"]],
    ["/api/audits", "post", "AuditRequest", "AuditResponse", ["200", "413", "422", "429", "500", "502", "503"]],
    ["/api/costs", "post", "CostRequest", "CostResult", ["200", "413", "422", "429", "500"]],
  ])("%s %s declares its request, success and error schemas", (path, method, req, ok, statuses) => {
    const op = paths[path]?.[method] as Schema;
    const body = (op.requestBody as Schema | undefined)?.content as Record<string, Schema> | undefined;
    expect(body ? refName(body["application/json"]?.schema as Schema) : null).toBe(req);
    const responses = op.responses as Record<string, Schema>;
    expect(Object.keys(responses).sort()).toEqual(statuses);
    for (const status of statuses) {
      const schema = (responses[status]?.content as Record<string, Schema>)["application/json"]
        ?.schema as Schema;
      expect(refName(schema)).toBe(status === "200" ? ok : "ErrorBody");
    }
  });
});

/** Check one guard field against its snapshot property schema. */
function expectFieldMatches(check: Check<unknown>, schema: Schema, label: string) {
  const branches = Array.isArray(schema.anyOf) ? (schema.anyOf as Schema[]) : [schema];
  const isNullable = branches.some((b) => b.type === "null");
  const inner = branches.filter((b) => b.type !== "null");
  expect(inner, `${label}: one non-null branch`).toHaveLength(1);
  const s = inner[0] as Schema;
  expect(check(null), `${label}: nullability`).toBe(isNullable);

  const ref = refName(s);
  if (ref) {
    expect(check, `${label}: uses the ${ref} shape`).toBe(
      SHAPES_BY_COMPONENT[ref as keyof typeof SHAPES_BY_COMPONENT],
    );
    return;
  }
  const values = "const" in s ? [s.const] : (s.enum as unknown[] | undefined);
  if (values) {
    for (const v of values) expect(check(v), `${label}: accepts ${String(v)}`).toBe(true);
    expect(check("__not_in_enum__"), `${label}: rejects other values`).toBe(false);
    return;
  }
  switch (s.type) {
    case "string":
      expect([check("x"), check(1)], label).toEqual([true, false]);
      break;
    case "boolean":
      expect([check(true), check(0)], label).toEqual([true, false]);
      break;
    case "integer":
      expect([check(3), check(1.5), check("3")], label).toEqual([true, false, false]);
      break;
    case "number":
      expect([check(1.5), check("1")], label).toEqual([true, false]);
      break;
    case "array": {
      expect([check([]), check("x")], label).toEqual([true, false]);
      const items = s.items as Schema;
      const itemRef = refName(items);
      const item = (check as Check<unknown> & { item?: Check<unknown> }).item;
      if (itemRef) {
        expect(item, `${label}: items use the ${itemRef} shape`).toBe(
          SHAPES_BY_COMPONENT[itemRef as keyof typeof SHAPES_BY_COMPONENT],
        );
      } else {
        expect(items.type, label).toBe("string");
        expect([check(["a"]), check([1])], label).toEqual([true, false]);
      }
      break;
    }
    default:
      throw new Error(`${label}: unhandled schema type ${String(s.type)}`);
  }
}

describe("OpenAPI snapshot: response guards", () => {
  it("every response component has a guard and every guard a component", () => {
    const responseComponents = Object.keys(schemas).filter(
      (n) => !["AuditRequest", "CostRequest", "UsageIn", "ErrorBody", "ErrorInfo", "ErrorDetail"].includes(n),
    );
    expect(Object.keys(SHAPES_BY_COMPONENT).sort()).toEqual(responseComponents.sort());
  });

  it.each(Object.entries(SHAPES_BY_COMPONENT))("%s fields match the snapshot exactly", (name, guard) => {
    const schema = component(name);
    const props = properties(schema);
    const fields = guard.fields as Record<string, Check<unknown>>;
    expect(Object.keys(fields).sort(), `${name} fields`).toEqual(Object.keys(props).sort());
    expect(((schema.required ?? []) as string[]).slice().sort(), `${name} required`).toEqual(
      Object.keys(props).sort(),
    );
    for (const [field, check] of Object.entries(fields)) {
      expectFieldMatches(check, props[field] as Schema, `${name}.${field}`);
    }
  });
});

describe("OpenAPI snapshot: errors", () => {
  it("ErrorBody has kind, message and defaulted details", () => {
    expect(Object.keys(properties(component("ErrorBody")))).toEqual(["error"]);
    const info = component("ErrorInfo");
    expect(Object.keys(properties(info)).sort()).toEqual(["details", "kind", "message"]);
    // details has a default of [], so it is not required; parseErrorBody fills it.
    expect(info.required).toEqual(["kind", "message"]);
    expect(properties(info).details?.default).toEqual([]);
    expect(parseErrorBody({ error: { kind: "k", message: "m" } })?.error.details).toEqual([]);
    const detail = component("ErrorDetail");
    expect(detail.required).toEqual(["loc", "msg"]);
  });
});

describe("OpenAPI snapshot: requests", () => {
  it("AuditRequest accepts only preset, description and users (100–100,000, default 5,000)", () => {
    const schema = component("AuditRequest");
    expect(schema.additionalProperties).toBe(false);
    expect(Object.keys(properties(schema)).sort()).toEqual(["description", "preset", "users"]);
    expect(schema.required).toBeUndefined();
    expect(properties(schema).users).toMatchObject({
      type: "integer",
      minimum: 100,
      maximum: 100000,
      default: 5000,
    });
  });

  it("CostRequest takes 1–15 strict usage items and a required users count", () => {
    const schema = component("CostRequest");
    expect(schema.additionalProperties).toBe(false);
    expect(schema.required).toEqual(["usage", "users"]);
    expect(properties(schema).usage).toMatchObject({ minItems: 1, maxItems: 15 });
    expect(refName(properties(schema).usage?.items as Schema)).toBe("UsageIn");
    expect(properties(schema).users).toMatchObject({ type: "integer", minimum: 100, maximum: 100000 });
    expect(component("UsageIn").additionalProperties).toBe(false);
  });

  it("UsageIn and UsageItem have the same fields in the same order as the client sends", async () => {
    const order = component("UsageIn").required as string[];
    expect(component("UsageItem").required).toEqual(order);
    expect(Object.keys(isUsageItem.fields)).toEqual(order);
    const usage = (fixture("deterministic/costs-campus-carpool-fyp-100.json").request.body as CostRequest)
      .usage;
    const reversed = usage.map((u) => Object.fromEntries(Object.entries(u).reverse())) as typeof usage;
    const fetch = mockFetch({ status: 503, text: "" });
    await calculateCosts({ usage: reversed, users: 100 }).catch(() => undefined);
    const sent = JSON.parse(String(callOf(fetch)[1].body)) as CostRequest;
    for (const item of sent.usage) expect(Object.keys(item)).toEqual(order);
  });
});

// ----------------------------------------------------- fixtures ⇔ API ----
describe("fixtures", () => {
  it("were loaded", () => {
    expect(FIXTURES.length).toBeGreaterThanOrEqual(30);
  });

  it.each(FIXTURES)("$file matches the snapshot strictly", ({ fixture: f }) => {
    expect(validate(responseSchema(f), f.response.body)).toEqual([]);
    if (f.response.status === 200 && f.request.method === "POST") {
      const op = paths[f.request.path]?.post as Schema;
      const body = ((op.requestBody as Schema).content as Record<string, Schema>)["application/json"];
      expect(validate(body?.schema as Schema, f.request.body)).toEqual([]);
    }
  });

  it.each(FIXTURES.filter((f) => f.fixture.response.status === 200))(
    "$file passes the client guard",
    ({ fixture: f }) => {
      const guard = {
        "/api/health": SHAPES_BY_COMPONENT.HealthResponse,
        "/api/presets": SHAPES_BY_COMPONENT.PresetsResponse,
        "/api/audits": SHAPES_BY_COMPONENT.AuditResponse,
        "/api/costs": SHAPES_BY_COMPONENT.CostResult,
      }[f.request.path] as Check<unknown>;
      expect(guard(f.response.body)).toBe(true);
    },
  );
});

/** Call the endpoint function the app would use for this fixture's request. */
function callFor(f: Fixture): Promise<unknown> {
  const { method, path, body, body_note } = f.request;
  if (method === "GET" && path === "/api/health") return getHealth();
  if (method === "GET" && path === "/api/presets") return getPresets();
  if (method === "POST" && path === "/api/audits") {
    if (body_note) return createAudit({ description: "a".repeat(17_000) });
    return createAudit(body as AuditRequest);
  }
  if (method === "POST" && path === "/api/costs") return calculateCosts(body as CostRequest);
  return requestJson(method, path as `/api/${string}`, (v): v is unknown => v !== undefined);
}

describe("fixture replay through the client", () => {
  it.each(FIXTURES)("$file", async ({ fixture: f }) => {
    const fetch = mockFetch({
      status: f.response.status,
      body: f.response.body,
      headers: f.response.headers,
    });
    const result = callFor(f);
    if (f.response.status === 200) {
      await expect(result).resolves.toEqual(f.response.body);
      // The client sends exactly the captured, valid request body.
      if (f.request.method === "POST") {
        expect(JSON.parse(String(callOf(fetch)[1].body))).toEqual(f.request.body);
      }
      return;
    }
    const error = await result.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    const body = parseErrorBody(f.response.body);
    expect(body).not.toBeNull();
    expect(error).toMatchObject({
      kind: body?.error.kind,
      message: body?.error.message,
      status: f.response.status,
      details: body?.error.details,
      fromBackend: true,
      retryAfter: parseRetryAfter(f.response.headers["retry-after"] ?? null),
    });
  });
});

// -------------------------------------------------- fixture consistency ----
type Json = Record<string, unknown>;

/** Drop fields that depend on the exchange rate, which is live on a real server. */
function withoutRate(costs: unknown): Json {
  const c = structuredClone(costs) as Json;
  const summary = c.summary as Json;
  delete summary.rate_pkr;
  delete summary.net_known_pkr;
  delete summary.gross_known_pkr;
  delete c.rate;
  return c;
}

describe("live and deterministic captures agree", () => {
  const live = (name: string) => fixture(`live/${name}.json`).response;
  const det = (name: string) => fixture(`deterministic/${name}.json`).response;

  it("health differs only in gemini_configured", () => {
    const strip = (b: unknown) => ({ ...(b as Json), gemini_configured: null });
    expect(strip(live("health").body)).toEqual(strip(det("health").body));
  });

  it("presets are identical", () => {
    expect(live("presets")).toEqual(det("presets"));
  });

  it("the Lahore preset audit is identical apart from the exchange rate", () => {
    const strip = (b: unknown) => ({ ...(b as Json), costs: withoutRate((b as Json).costs) });
    expect(strip(live("audit-preset-lahore-food-rescue").body)).toEqual(
      strip(det("audit-preset-lahore-food-rescue").body),
    );
  });

  it("live repricing at 20,000 matches the deterministic preset audit at 20,000", () => {
    const deterministic = (det("audit-preset-campus-carpool-fyp-20000").body as Json).costs;
    expect(withoutRate(live("costs-campus-carpool-fyp-20000").body)).toEqual(withoutRate(deterministic));
  });

  it.each(["error-422-validation-users", "error-422-input-short", "error-413-payload-too-large", "error-404-not-found"])(
    "%s has the same status and kind",
    (name) => {
      expect(live(name).status).toBe(det(name).status);
      expect((live(name).body as Json).error).toMatchObject({
        kind: ((det(name).body as Json).error as Json).kind,
      });
    },
  );
});

describe("tampered fixtures fail", () => {
  const base = fixture("deterministic/audit-preset-campus-carpool-fyp.json");
  const schema = responseSchema(base);
  const guard = SHAPES_BY_COMPONENT.AuditResponse;
  const tampered = (edit: (body: Json) => void) => {
    const body = structuredClone(base.response.body) as Json;
    edit(body);
    return body;
  };

  it.each<[string, (b: Json) => void]>([
    ["a removed required field", (b) => delete b.highest_severity],
    ["a renamed nested field", (b) => {
      const summary = (b.costs as Json).summary as Json;
      summary.net_known_rs = summary.net_known_pkr;
      delete summary.net_known_pkr;
    }],
    ["a new enum value", (b) => ((b.audit as Json).risks as Json[])[0]!.severity = "Critical"],
    ["a changed type", (b) => ((b.costs as Json).summary as Json).users = "5000"],
    ["a null where null is not allowed", (b) => ((b.diagram as Json).mermaid = null)],
  ])("%s fails the snapshot and the guard", (_label, edit) => {
    const body = tampered(edit);
    expect(validate(schema, body)).not.toEqual([]);
    expect(guard(body)).toBe(false);
  });

  it("an added field fails the strict snapshot check (the guard tolerates it by design)", () => {
    const body = tampered((b) => (b.total_pkr = 1));
    expect(validate(schema, body)).toEqual(["$.total_pkr: not in the snapshot"]);
    expect(guard(body)).toBe(true);
  });

  it("the untampered fixture passes both", () => {
    expect(validate(schema, base.response.body)).toEqual([]);
    expect(guard(base.response.body)).toBe(true);
  });
});

describe("fixture hygiene", () => {
  it("the manifest lists exactly the fixture files with their status and kind", () => {
    expect(manifest.fixtures.map((e) => e.file).sort()).toEqual(FIXTURES.map((f) => f.file).sort());
    for (const entry of manifest.fixtures) {
      const f = fixture(entry.file);
      expect(f.response.status).toBe(entry.status);
      expect(parseErrorBody(f.response.body)?.error.kind ?? null).toBe(entry.kind);
    }
  });

  it.each(FIXTURES)("$file is in the folder for its capture method", ({ file, fixture: f }) => {
    expect(file.startsWith(`${f.capture.method}/`)).toBe(true);
    expect(f.capture.note.length).toBeGreaterThan(0);
  });

  it.each(FIXTURES)("$file contains no secrets, paths or stack traces", ({ fixture: f }) => {
    const text = JSON.stringify(f);
    for (const bad of ["AIza", "GEMINI_API_KEY=", "dummy-", "SECRET-KEY", "Traceback", 'File \\"', ":\\\\Users", "/Users/"]) {
      expect(text).not.toContain(bad);
    }
    expect(Object.keys(f.response.headers).every((h) => ["content-type", "retry-after", "allow"].includes(h))).toBe(true);
  });

  it("covers every backend error kind with the status the client expects", () => {
    const captured = new Map<string, number>();
    for (const { fixture: f } of FIXTURES) {
      const kind = parseErrorBody(f.response.body)?.error.kind;
      if (kind) captured.set(kind, f.response.status);
    }
    for (const [kind, status] of Object.entries(BACKEND_ERROR_STATUS)) {
      expect(captured.get(kind), kind).toBe(status);
    }
  });

  it("rate limiting and method errors keep their headers", () => {
    expect(fixture("deterministic/error-429-rate-limited.json").response.headers["retry-after"]).toMatch(/^\d+$/);
    expect(fixture("deterministic/error-405-method-not-allowed.json").response.headers.allow).toBeTruthy();
  });

  it("offline presets are labelled as samples and Gemini fixtures name their model", () => {
    for (const { file, fixture: f } of FIXTURES) {
      if (f.request.path !== "/api/audits" || f.response.status !== 200) continue;
      const body = f.response.body as Json;
      if (file.includes("audit-preset-")) {
        expect([body.source, body.model_used]).toEqual(["sample", null]);
        expect(body.sample_label).toBeTruthy();
      } else {
        expect(body.source).toBe("gemini");
        expect(body.sample_label).toBeNull();
        expect(body.model_used).toBeTruthy();
      }
    }
  });
});
