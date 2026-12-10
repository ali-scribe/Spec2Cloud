import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { blockApi, serveFixture } from "./support/routes";

const PRESET_URL = "/plan?preset=Campus%20Carpool%20FYP";

async function open(page: Page, hash = "") {
  await page.emulateMedia({ colorScheme: "light" });
  await serveFixture(page, "health-configured");
  await serveFixture(page, "presets");
  await serveFixture(page, "audit-preset-campus-carpool-fyp");
  await page.goto(`${PRESET_URL}${hash}`);
  await expect(page.getByRole("region", { name: "S-03 Architecture" }).locator("[data-explorer]")).toBeVisible();
}

const highlighted = (page: Page) => page.locator("#sheet-s-02 tbody tr[data-highlighted]");
const hash = (page: Page) => page.evaluate(() => window.location.hash);

test.beforeEach(async ({ page }) => {
  await blockApi(page);
});

test("a #select= hash restores on the first result, never adds history entries, and Esc clears it", async ({ page }) => {
  await open(page, "#select=line:firestore.reads");
  await expect(highlighted(page)).toHaveCount(1);
  await expect(highlighted(page)).toHaveAttribute("id", "line-firestore.reads");
  const length = await page.evaluate(() => history.length);

  const s03 = page.getByRole("region", { name: "S-03 Architecture" });
  await s03.locator("[data-component]", { hasText: "Cloud Run" }).first().click();
  expect(await hash(page)).toMatch(/^#select=component:\d+$/);
  await expect(highlighted(page)).not.toHaveCount(0);
  if ((page.viewportSize()?.width ?? 0) < 768) {
    // The Drawer handles Esc; closing it clears the component selection.
    await page.keyboard.press("Escape");
  } else {
    // The focused row's tooltip is the inner layer: the first Esc closes it, the next clears.
    await expect(page.locator('[role="tooltip"][data-open="true"]')).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(page.locator('[role="tooltip"][data-open="true"]')).toHaveCount(0);
    await expect(highlighted(page)).not.toHaveCount(0);
    await page.keyboard.press("Escape");
  }
  await expect(highlighted(page)).toHaveCount(0);
  expect(await hash(page)).toBe("");
  expect(await page.evaluate(() => history.length)).toBe(length);
});

test("the Selection round-trips through the URL hash and the Back and Forward buttons", async ({ page }) => {
  // The approved policy (Task 14): a selection replaces the hash and never adds a history entry,
  // so Back leaves the planner instead of stepping through selections, and Forward restores the last one.
  await page.emulateMedia({ colorScheme: "light" });
  await serveFixture(page, "health-configured");
  await serveFixture(page, "presets");
  await serveFixture(page, "audit-preset-campus-carpool-fyp");
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Spec2Cloud" })).toBeVisible();
  await page.goto(`${PRESET_URL}#select=line:firestore.reads`);
  await expect(highlighted(page)).toHaveAttribute("id", "line-firestore.reads");
  const length = await page.evaluate(() => history.length);

  // Out: a new selection is written to the hash, in place.
  const s03 = page.getByRole("region", { name: "S-03 Architecture" });
  const component = s03.locator("[data-component]", { hasText: "Cloud Run" }).first();
  await component.click();
  const selected = await hash(page);
  expect(selected).toMatch(/^#select=component:\d+$/);
  expect(await page.evaluate(() => history.length)).toBe(length);

  // Back: one step leaves the planner for the landing page; no selection steps in between.
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "Spec2Cloud" })).toBeVisible();

  // Forward: the planner comes back with the last selection, restored from the hash.
  await page.goForward();
  // `selected` is "#select=component:<n>", which has no regex special characters.
  await expect(page).toHaveURL(new RegExp(`/plan\\?preset=Campus%20Carpool%20FYP${selected}$`));
  await expect(page.getByRole("region", { name: "S-03 Architecture" }).locator("[data-component]", { hasText: "Cloud Run" }).first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(highlighted(page)).not.toHaveCount(0);
  expect(await hash(page)).toBe(selected);
});

test.describe("ignored hashes select nothing", () => {
  for (const bad of ["#select=service:Cloud%20Run", "#select=line:%3Cscript%3E", "#select=component:99", "#select=bogus"]) {
    test(bad, async ({ page }) => {
      await open(page, bad);
      await expect(highlighted(page)).toHaveCount(0);
      await expect(page.locator('[data-segment][aria-pressed="true"]')).toHaveCount(0);
      expect(await hash(page)).toBe("");
    });
  }
});

test("Show cost in Line items filters S-02 to the exact service, keeps the URL clean, and Show all lines undoes it", async ({ page }) => {
  await open(page);
  const s03 = page.getByRole("region", { name: "S-03 Architecture" });
  await s03.locator("[data-component]", { hasText: "Cloud Run" }).first().click();
  await page.getByRole("button", { name: "Show cost in Line items" }).click();
  const s02 = page.getByRole("region", { name: "S-02 Line items" });
  await expect(s02.getByText("Showing lines for Cloud Run.")).toBeVisible();
  const rows = s02.locator('tbody tr[id^="line-"]');
  await expect(rows).toHaveCount(await highlighted(page).count());
  expect(await rows.evaluateAll((els) => els.every((e) => e.id.startsWith("line-cloud_run_requests.")))).toBe(true);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement?.id ?? "")).toMatch(/^line-cloud_run_requests\./);
  expect(await hash(page)).toBe("");
  await expect(s02).toBeInViewport();

  const axe = await new AxeBuilder({ page }).include("#sheet-s-01").include("#sheet-s-02").include("#sheet-s-03").analyze();
  const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);

  await s02.getByRole("button", { name: "Show all lines" }).click();
  await expect(s02.getByText("Showing lines for Cloud Run.")).toHaveCount(0);
  expect(await rows.count()).toBeGreaterThan(await highlighted(page).count());
});

test("a node selection changes only the explorer; a segment selection scrolls only after Show in table", async ({ page }) => {
  await open(page);
  const s03 = page.getByRole("region", { name: "S-03 Architecture" });
  const node = s03.locator('[role="button"][data-node][tabindex="0"]');
  await node.focus();
  await page.keyboard.press("Enter");
  await expect(s03.locator("[data-node-detail]")).toBeVisible();
  await expect(highlighted(page)).toHaveCount(0);
  await expect(page.locator('[data-segment][aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator("[data-component][data-linked]")).toHaveCount(0);
  expect(await hash(page)).toMatch(/^#select=node:[A-Za-z][A-Za-z0-9_]*$/);
  await expect(page.getByRole("status")).toContainText("Diagram nodes are not linked to costs.");

  await page.evaluate(() => window.scrollTo(0, 0));
  const s01 = page.getByRole("region", { name: "S-01 Summary" });
  const segment = s01.locator("[data-segment]").first();
  await segment.focus();
  const before = await page.evaluate(() => window.scrollY);
  await page.keyboard.press("Enter");
  await expect(s03.locator("[data-node-detail]")).toHaveCount(0);
  await expect(highlighted(page)).toHaveCount(1);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  await s01.getByRole("button", { name: "Show in table" }).click();
  const id = await highlighted(page).getAttribute("id");
  expect(await page.evaluate(() => document.activeElement?.id ?? "")).toBe(id);
  await expect(highlighted(page)).toBeInViewport();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
