import { expect, test, type Page } from "@playwright/test";

import { blockApi, serveFixture } from "./support/routes";

async function openCarpool(page: Page) {
  await serveFixture(page, "health-configured");
  await serveFixture(page, "presets");
  await serveFixture(page, "audit-preset-campus-carpool-fyp");
  await page.goto("/plan?preset=Campus%20Carpool%20FYP");
  await expect(page.getByRole("region", { name: "S-03 Architecture" }).locator("[data-explorer]")).toBeVisible();
}

/**
 * Script-driven (Web Animations API) animations still running or waiting, with their target.
 * CSS colour transitions (hover, enabled and disabled states) are left out: they are
 * existing state changes, and under reduced motion the global rule makes them 0.01 ms.
 */
const running = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => !(a instanceof CSSTransition))
      .filter((a) => a.playState === "running" || a.pending)
      .map((a) => ((a.effect as KeyframeEffect | null)?.target as Element | null)?.outerHTML.slice(0, 80) ?? "?"),
  );

test.beforeEach(async ({ page }) => {
  await blockApi(page);
});

test("motion plays once and settles: nothing keeps running after the result, a node selection and a popover", async ({ page }) => {
  await openCarpool(page);
  await page.getByRole("region", { name: "S-03 Architecture" }).locator('[role="button"][data-node][tabindex="0"]').click();
  const opener = page.getByRole("button", { name: "About Priced services" });
  await opener.click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // The longest one-shot motion here is the edge marker (400 ms plus its stagger).
  await expect.poll(() => running(page), { timeout: 3000 }).toEqual([]);
});

test("reduced motion: no animation starts, and everything still works", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openCarpool(page);
  expect(await running(page)).toEqual([]);
  const s03 = page.getByRole("region", { name: "S-03 Architecture" });
  await s03.locator('[role="button"][data-node][tabindex="0"]').click();
  await expect(s03.locator("[data-node-detail]")).toBeVisible();
  const opener = page.getByRole("button", { name: "About Priced services" });
  await opener.click();
  await expect(page.getByRole("dialog", { name: "Priced services" })).toBeVisible();
  expect(await running(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(opener).toBeFocused();
});
