/**
 * Task 17.4, end to end (Requirements 10.1-10.8): after a full session
 * (theme toggle, landing sample, preset audit, reprice, Gemini audit) the
 * browser stores only the theme key, every request stays on the app's
 * origin, no request carries a key header, and every API request body has
 * exactly the documented fields. Every response is a captured fixture.
 */
import { expect, test, type Page, type Request } from "@playwright/test";

import { blockApi, serveFixture } from "./support/routes";

const DESCRIPTION = "A ride sharing web app for university students in Lahore with trips and seats.";
const USAGE_FIELDS = ["assumption", "baseline_quantity", "period", "pricing_key", "service_name", "usage_unit"];
/** Documented POST /api/audits bodies; `{preset}` alone is the landing preview (Requirement 2.6). */
const AUDIT_SHAPES = [["preset"], ["preset", "users"], ["description", "users"]].map((k) => k.join(","));
const KEY_HEADERS = ["authorization", "x-api-key", "x-goog-api-key", "cookie"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Every reason this request breaks the documented contract; empty when it is fine. */
function requestProblems(request: Request, origin: string): string[] {
  const url = new URL(request.url());
  const where = `${request.method()} ${url.pathname}`;
  const problems: string[] = [];
  if (url.origin !== origin) problems.push(`${where}: leaves the app origin (${url.origin})`);
  const headers = Object.keys(request.headers()).filter((h) => KEY_HEADERS.includes(h.toLowerCase()));
  if (headers.length > 0) problems.push(`${where}: sends ${headers.join(", ")}`);
  if (!url.pathname.startsWith("/api/")) return problems;

  const raw = request.postData();
  if (request.method() === "GET") {
    if (!["/api/health", "/api/presets"].includes(url.pathname)) problems.push(`${where}: undocumented GET`);
    if (raw) problems.push(`${where}: GET with a body`);
    if (url.search) problems.push(`${where}: query ${url.search}`);
    return problems;
  }
  const body: unknown = raw ? JSON.parse(raw) : null;
  if (!isRecord(body)) return [...problems, `${where}: body is not a JSON object`];
  const keys = Object.keys(body).sort();
  const users = body.users;
  if (users !== undefined && !Number.isInteger(users)) problems.push(`${where}: users is not an integer`);

  if (where === "POST /api/audits") {
    if (!AUDIT_SHAPES.includes(keys.join(","))) problems.push(`${where}: fields ${keys.join(",")}`);
    for (const field of ["preset", "description"]) {
      if (field in body && typeof body[field] !== "string") problems.push(`${where}: ${field} is not a string`);
    }
  } else if (where === "POST /api/costs") {
    if (keys.join(",") !== "usage,users") problems.push(`${where}: fields ${keys.join(",")}`);
    const usage = body.usage;
    if (!Array.isArray(usage) || usage.length < 1 || usage.length > 15) problems.push(`${where}: usage has 1 to 15 items`);
    else {
      for (const item of usage) {
        const fields = isRecord(item) ? Object.keys(item).sort().join(",") : "not an object";
        if (fields !== USAGE_FIELDS.join(",")) problems.push(`${where}: usage item fields ${fields}`);
      }
    }
  } else {
    problems.push(`${where}: undocumented request`);
  }
  return problems;
}

async function storage(page: Page) {
  return page.evaluate(async () => ({
    local: Object.entries(window.localStorage),
    session: window.sessionStorage.length,
    cookie: document.cookie,
    indexedDb: (await indexedDB.databases()).map((d) => d.name ?? ""),
    caches: await caches.keys(),
  }));
}

test.beforeEach(async ({ page }) => {
  await blockApi(page);
});

test("a full session stores only the theme key and sends only documented request bodies", async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL ?? "").origin;
  const requests: Request[] = [];
  page.on("request", (r) => requests.push(r));
  await page.emulateMedia({ colorScheme: "light" });
  await serveFixture(page, "health-configured");
  await serveFixture(page, "presets");
  await serveFixture(page, "audit-preset-campus-carpool-fyp");
  await serveFixture(page, "costs-campus-carpool-fyp-100000");

  // Landing: theme toggle, then the user-activated sample ({preset}).
  await page.goto("/");
  await page.getByRole("button", { name: "Dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const preview = page.getByRole("region", { name: "Try an offline sample" });
  await page.getByRole("button", { name: "Explore a sample" }).click();
  await expect(preview.locator("[data-preview-ready]")).toBeVisible();

  // Planner: a preset audit ({preset, users}), then a Gemini audit ({description, users}).
  await preview.getByRole("link", { name: "Open this sample in the planner" }).click();
  const results = page.getByRole("region", { name: "Results" });
  await expect(results).toContainText("Illustrative sample, not Gemini output");
  await serveFixture(page, "audit-gemini-success");
  await page.getByRole("textbox", { name: "Describe your app" }).fill(DESCRIPTION);
  await page.getByRole("button", { name: "Generate" }).click();
  await expect(results).toContainText("Generated by");

  // Last, a reprice ({usage, users}). It comes after the audits so that the
  // users field's debounce cannot fire against a later captured audit, whose
  // fixture is for 5,000 users whatever users value was sent.
  const users = page.getByRole("spinbutton", { name: "Or type a number of users" });
  await users.fill("100000");
  await users.press("Enter");
  await expect(results).toContainText("At 100,000 users");

  // GETs (health, presets; the dev server's StrictMode may repeat them) are checked by requestProblems.
  const posts = requests.filter((r) => r.method() === "POST").map((r) => new URL(r.url()).pathname);
  expect(posts).toEqual(["/api/audits", "/api/audits", "/api/audits", "/api/costs"]);
  const bodies = requests
    .filter((r) => r.method() === "POST")
    .map((r) => Object.keys((r.postDataJSON() as Record<string, unknown> | null) ?? {}).sort().join(","));
  expect(bodies).toEqual(["preset", "preset,users", "description,users", "usage,users"]);
  expect(requests.flatMap((r) => requestProblems(r, origin))).toEqual([]);

  expect(await storage(page)).toEqual({
    local: [["s2c-theme", "dark"]],
    session: 0,
    cookie: "",
    indexedDb: [],
    caches: [],
  });
  expect(await context.cookies()).toEqual([]);
});

test("the request check catches undocumented fields and other origins", async ({ page, baseURL }) => {
  const origin = new URL(baseURL ?? "").origin;
  await serveFixture(page, "health-configured");
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const seen: Request[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "fetch" && !r.url().endsWith("/api/health")) seen.push(r);
  });
  // Registered last, so it answers these deliberate requests before blockApi.
  await page.route((url) => url.pathname.startsWith("/api/") || url.hostname === "example.com", (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.evaluate(async () => {
    const post = (path: string, body: unknown) =>
      fetch(path, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });
    await post("/api/audits", { preset: "x", users: 5000, model: "m" });
    await post("/api/costs", { usage: [{ pricing_key: "k" }], users: 100, total: 1 });
    await post("/api/audits", { description: "d", users: 1.5 });
    await fetch("https://example.com/collect").catch(() => undefined);
  });
  const problems = seen.flatMap((r) => requestProblems(r, origin));
  expect(problems).toEqual([
    "POST /api/audits: fields model,preset,users",
    "POST /api/costs: fields total,usage,users",
    "POST /api/costs: usage item fields pricing_key",
    "POST /api/audits: users is not an integer",
    "GET /collect: leaves the app origin (https://example.com)",
  ]);
});
