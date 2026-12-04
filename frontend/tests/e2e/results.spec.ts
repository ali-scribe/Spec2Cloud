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
