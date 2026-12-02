/**
 * Serve captured API fixtures (tests/e2e/fixtures/) to the page. Fixtures are
 * read-only; their `response` block is sent as captured. Any /api request
 * without a fixture is aborted, so a test can never reach a real server.
 */
import type { Page, Route } from "@playwright/test";

interface CapturedFixture {
  request: { method: string; path: string };
  response: { status: number; headers: Record<string, string>; body: unknown };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Check only the fields this file uses; response bodies are checked by the Vitest contract tests. */
function isCapturedFixture(value: unknown): value is CapturedFixture {
  if (!isRecord(value)) return false;
  const { request, response } = value;
  if (!isRecord(request) || typeof request.method !== "string" || typeof request.path !== "string") return false;
  if (!isRecord(response) || typeof response.status !== "number") return false;
  const { headers } = response;
  if (!isRecord(headers) || !Object.values(headers).every((v) => typeof v === "string")) return false;
  return "body" in response && response.body !== undefined;
}

export async function loadFixture(
  name: string,
  set: "deterministic" | "live" = "deterministic",
): Promise<CapturedFixture> {
  const mod: unknown = await import(`../fixtures/${set}/${name}.json`, { with: { type: "json" } });
  const data: unknown = isRecord(mod) ? mod.default : undefined;
  if (!isCapturedFixture(data)) {
    throw new Error(`Fixture ${set}/${name}.json does not have the expected request/response shape`);
  }
  return data;
}

/** Abort every /api request that has no fixture. Call before serveFixture. */
export async function blockApi(page: Page): Promise<void> {
  // Match on the path, not a glob: "**/api/**" would also catch Vite's /src/api/*.ts modules.
  await page.route((url) => url.pathname.startsWith("/api/"), (route) => route.abort("connectionrefused"));
}

/** Answer the fixture's method and path with its captured response. */
export async function serveFixture(page: Page, name: string): Promise<void> {
  const fixture = await loadFixture(name);
  const { method, path } = fixture.request;
  await page.route((url) => url.pathname === path, async (route: Route) => {
    if (route.request().method() !== method) return route.fallback();
    await route.fulfill({
      status: fixture.response.status,
      headers: fixture.response.headers,
      body: JSON.stringify(fixture.response.body),
    });
  });
}
