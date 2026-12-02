/**
 * Serve captured API fixtures (tests/e2e/fixtures/) to the page. Fixtures are
 * read-only; their `response` block is sent as captured. Any /api request
 * without a fixture is aborted, so a test can never reach a real server.
 */
import { readFileSync } from "node:fs";

import type { Page, Route } from "@playwright/test";

interface CapturedFixture {
  request: { method: string; path: string };
  response: { status: number; headers: Record<string, string>; body: unknown };
}

export function loadFixture(name: string, set: "deterministic" | "live" = "deterministic"): CapturedFixture {
  const url = new URL(`../fixtures/${set}/${name}.json`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf-8")) as CapturedFixture;
}

/** Abort every /api request that has no fixture. Call before serveFixture. */
export async function blockApi(page: Page): Promise<void> {
  // Match on the path, not a glob: "**/api/**" would also catch Vite's /src/api/*.ts modules.
  await page.route((url) => url.pathname.startsWith("/api/"), (route) => route.abort("connectionrefused"));
}

/** Answer the fixture's method and path with its captured response. */
export async function serveFixture(page: Page, name: string): Promise<void> {
  const fixture = loadFixture(name);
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
