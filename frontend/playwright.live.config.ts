/**
 * Task 17.5 live smoke test (tests/e2e/live.spec.ts, tagged @live). Not part
 * of the default run: `npx playwright test -c playwright.live.config.ts --workers=1`
 * after `npm run build`.
 *
 * Playwright starts and stops two real servers, both on fixed ports that must
 * be free (strict binding, never reused):
 * - the FastAPI backend on 127.0.0.1:8000, with GEMINI_API_KEY set to an empty
 *   value, so a key in .env is never loaded (the .env loader never overrides a
 *   variable that is already set) and no Gemini call can happen;
 * - `vite preview` of dist/ on 127.0.0.1:4173, whose /api proxy forwards to
 *   the backend, so the app and the API share one origin.
 */
import { defineConfig, devices } from "@playwright/test";

const API_PORT = 8000;
const WEB_PORT = 4173;

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "live.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "live-chromium-360", use: { ...devices["Desktop Chrome"], viewport: { width: 360, height: 800 } } },
    { name: "live-chromium-1280", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    {
      command: `python -m uvicorn backend.main:app --host 127.0.0.1 --port ${API_PORT}`,
      cwd: "..",
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: {
        GEMINI_API_KEY: "",
        PYTHONDONTWRITEBYTECODE: "1",
        // Test-only: repeated live CSP runs (--repeat-each=3) exceed the default 60 requests per minute
        // and get 429s. This raises the limit for this throwaway test server only; the backend default
        // and any production configuration are unchanged.
        S2C_RATE_LIMIT_REQUESTS: "600",
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npx vite preview --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      url: `http://127.0.0.1:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
