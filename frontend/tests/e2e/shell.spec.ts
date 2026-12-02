import { expect, test, type Page } from "@playwright/test";

import { blockApi, serveFixture } from "./support/routes";

const DARK_PAGE = "rgb(18, 21, 19)"; // --s2c-page dark #121513
const LIGHT_PAGE = "rgb(244, 245, 242)"; // --s2c-page light #f4f5f2

async function pageBackground(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
}

// Every fixture used here is a 200. Any other /api response means a real
// server (or the dev proxy) answered, which fails the test.
const leaked: string[] = [];

test.beforeEach(async ({ page }) => {
  page.on("response", (response) => {
    const { pathname } = new URL(response.url());
    if (pathname.startsWith("/api/") && response.status() !== 200) leaked.push(`${response.status()} ${pathname}`);
  });
  await blockApi(page);
});

test.afterEach(() => {
  const found = leaked.splice(0);
  expect(found, "an /api request reached a real server").toEqual([]);
});

test.describe("skip link", () => {
  test("is the first Tab stop and moves focus to main", async ({ page }) => {
    await serveFixture(page, "health-configured");
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
    expect(new URL(page.url()).hash).toBe("");
  });
});

test.describe("theme toggle", () => {
  test("follows a light OS, switches to dark, stores only the choice and keeps it on reload", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await serveFixture(page, "health-configured");
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Dark theme" });
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(await page.evaluate(() => document.documentElement.dataset.theme ?? null)).toBeNull();
    expect(await pageBackground(page)).toBe(LIGHT_PAGE);

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await pageBackground(page)).toBe(DARK_PAGE);

    const stored = await page.evaluate(() => ({
      local: Object.entries(window.localStorage),
      session: window.sessionStorage.length,
      cookie: document.cookie,
    }));
    expect(stored).toEqual({ local: [["s2c-theme", "dark"]], session: 0, cookie: "" });

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("button", { name: "Dark theme" })).toHaveAttribute("aria-pressed", "true");
  });

  test("follows a dark OS on first load and works from the keyboard", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await serveFixture(page, "health-configured");
    await page.goto("/plan");
    expect(await pageBackground(page)).toBe(DARK_PAGE);
    const toggle = page.getByRole("button", { name: "Dark theme" });
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    expect(await pageBackground(page)).toBe(LIGHT_PAGE);
  });
});

test.describe("header API status", () => {
  const CASES = [
    { fixture: "health-configured", words: "Server ready" },
    { fixture: "health", words: "Gemini not set up" },
    { fixture: null, words: "Server unreachable" },
  ] as const;

  for (const { fixture, words } of CASES) {
    test(`shows "${words}" for ${fixture ?? "no server"}`, async ({ page }) => {
      if (fixture) await serveFixture(page, fixture);
      await page.goto("/");
      await expect(page.getByRole("banner")).toContainText(`API status: ${words}`);
      if (fixture) {
        await expect(page.getByRole("contentinfo")).toContainText("Price list last verified 2026-11-29");
      } else {
        await expect(page.getByRole("contentinfo")).not.toContainText("Price list");
      }
    });
  }
});

test.describe("layout", () => {
  for (const path of ["/", "/plan", "/missing"]) {
    test(`${path} has landmarks, one h1 and no page-level horizontal scroll`, async ({ page }) => {
      await serveFixture(page, "health-configured");
      await page.goto(path);
      await expect(page.getByRole("banner")).toContainText("Server ready");
      await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
      await expect(page.getByRole("main")).toBeVisible();
      await expect(page.getByRole("contentinfo")).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
