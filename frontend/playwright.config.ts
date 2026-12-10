/**
 * End-to-end tests (design.md, Testing): Chromium only, at 360 px and
 * 1280 px. Playwright starts and stops its own Vite dev server on port 5174,
 * so a dev server already running on 5173 is not touched. Every /api request
 * is served from captured fixtures (tests/e2e/support/routes.ts); anything
 * not routed is aborted, so no real API or Gemini call can happen.
 */
import { defineConfig, devices } from "@playwright/test";

const PORT = 5174;
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "**/*.spec.ts",
  // The @live smoke test needs real servers; it runs only with playwright.live.config.ts.
  testIgnore: "**/live.spec.ts",
  fullyParallel: true,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium-360",
      use: { ...devices["Desktop Chrome"], viewport: { width: 360, height: 800 } },
    },
    {
      name: "chromium-1280",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: `npx vite --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
