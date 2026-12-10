import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { blockApi, serveFixture } from "./support/routes";

const SHEETS = [
  "S-01 Summary",
  "S-02 Line items",
  "S-03 Architecture",
  "S-04 Free path",
  "S-05 Watch out for",
  "S-06 Easy to miss",
];

async function openReport(page: Page, scheme: "light" | "dark") {
  await page.emulateMedia({ colorScheme: scheme });
  await serveFixture(page, "health-configured");
  await serveFixture(page, "presets");
  await serveFixture(page, "audit-preset-lahore-food-rescue");
  await page.goto("/plan?preset=Lahore%20Food%20Rescue");
  await expect(page.getByRole("region", { name: "S-06 Easy to miss" })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await blockApi(page);
});

for (const scheme of ["light", "dark"] as const) {
  test(`report sheets, title block and no page scroll sideways (${scheme})`, async ({ page }) => {
    await openReport(page, scheme);
    const results = page.getByRole("region", { name: "Results" });
    const headings = await results.getByRole("heading", { level: 2 }).allTextContents();
    expect(headings.map((h) => h.replace(/\s+/g, " ").trim())).toEqual(SHEETS);
    await expect(results).toContainText("Illustrative sample, not Gemini output. Python priced it.");
    await expect(results).toContainText("At 5,000 users (baseline)");
    await expect(results).toContainText("price checked 2026-11-29");
    await expect(results).toContainText("Partial estimate: Cloud Firestore has no verified price");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    const axe = await new AxeBuilder({ page }).include('[aria-label="Results"]').analyze();
    const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}

test("keyboard: an S-06 unknown line jumps to its S-02 row, and the hash stays empty", async ({ page }) => {
  await openReport(page, "light");
  const s06 = page.getByRole("region", { name: "S-06 Easy to miss" });
  const group = s06.getByRole("button", { name: /^Lines without a known cost/ });
  await group.focus();
  await page.keyboard.press("Enter");
  const link = s06.getByRole("link").first();
  await link.focus();
  await page.keyboard.press("Enter");
  const focusedId = await page.evaluate(() => document.activeElement?.id ?? "");
  expect(focusedId.startsWith("line-firestore.")).toBe(true);
  expect(new URL(page.url()).hash).toBe("");
});

test("an info popover opens from the keyboard and closes with Esc", async ({ page }) => {
  await openReport(page, "dark");
  const opener = page.getByRole("button", { name: "About Priced services" });
  await opener.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Priced services" })).toContainText("costs.coverage.priced_services");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test("repricing: Enter sends one /api/costs, figures and Revision update, nothing else is requested", async ({ page }) => {
  // The page's timers follow Playwright's clock, so the 400 ms reprice debounce cannot fire on its own
  // under load before the pending text is checked; Enter is the only thing that starts the request.
  await page.clock.install();
  await page.emulateMedia({ colorScheme: "light" });
  await serveFixture(page, "health-configured");
  await serveFixture(page, "presets");
  await serveFixture(page, "audit-preset-campus-carpool-fyp");
  await serveFixture(page, "costs-campus-carpool-fyp-100000");
  const calls: string[] = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (path.startsWith("/api/") && r.method() === "POST") calls.push(path);
  });
  await page.goto("/plan?preset=Campus%20Carpool%20FYP");
  const results = page.getByRole("region", { name: "Results" });
  await expect(results).toContainText("At 5,000 users (baseline)");
  await expect(results).toContainText("This is the 5,000-user baseline");

  const users = page.getByRole("spinbutton", { name: "Or type a number of users" });
  await users.fill("100000");
  await expect(results).toContainText("Showing 5,000 users. Will recalculate for 100,000.");
  const request = page.waitForRequest((r) => new URL(r.url()).pathname === "/api/costs");
  await users.press("Enter");
  expect((await request).postDataJSON()).toMatchObject({ users: 100000 });
  await expect(results).toContainText("At 100,000 users \u00b7 Revision 2");
  await expect(results).toContainText("Above the 5,000-user baseline");
  await expect(page.getByRole("status")).toContainText("Updated for 100,000 users");
  expect(calls).toEqual(["/api/audits", "/api/costs"]);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("S-02 filters and sorts from the keyboard, and S-01 segments select with Enter", async ({ page }) => {
  await openReport(page, "dark");
  const s02 = page.getByRole("region", { name: "S-02 Line items" });
  const notPriced = s02.getByRole("radio", { name: /^Not priced/ });
  await notPriced.focus();
  await page.keyboard.press("Space");
  await expect(notPriced).toHaveAttribute("aria-checked", "true");
  const rows = s02.locator('tbody tr[id^="line-"]');
  for (const status of await rows.evaluateAll((els) => els.map((e) => e.getAttribute("data-status")))) {
    expect(["unknown_price", "unknown_allowance"]).toContain(status);
  }
  const service = s02.getByRole("columnheader", { name: /Service and item/ });
  await service.getByRole("button").focus();
  await page.keyboard.press("Enter");
  await expect(service).toHaveAttribute("aria-sort", "ascending");

  const s01 = page.getByRole("region", { name: "S-01 Summary" });
  await s01.getByRole("radio", { name: "Free vs paid" }).click();
  await expect(s01.getByRole("region", { name: "Price not verified or allowance not applied" })).toBeVisible();
  await s01.getByRole("radio", { name: "Composition" }).click();
  const segment = s01.locator("[data-segment]").first();
  await segment.focus();
  await page.keyboard.press("Enter");
  await expect(segment).toHaveAttribute("aria-pressed", "true");
  await expect(s01.locator("[data-selected-line]")).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
