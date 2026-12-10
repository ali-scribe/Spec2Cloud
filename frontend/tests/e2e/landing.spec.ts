import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { blockApi, serveFixture } from "./support/routes";

const PREVIEW = "Try an offline sample";

function track(page: Page) {
  const api: string[] = [];
  const mermaid: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.pathname.startsWith("/api/")) api.push(`${r.method()} ${url.pathname}`);
    if (/mermaid/i.test(url.pathname)) mermaid.push(url.pathname);
  });
  return { api, mermaid };
}

async function serveAll(page: Page) {
  await serveFixture(page, "health-configured");
  await serveFixture(page, "presets");
  await serveFixture(page, "audit-preset-campus-carpool-fyp");
}

const sampleRequests = (api: string[]) => api.filter((c) => c === "GET /api/presets" || c === "POST /api/audits");
const ONE_LOAD = ["GET /api/presets", "POST /api/audits"];

/** Load `/` and confirm that, with the preview already on screen, no sample request was made. */
async function openIdle(page: Page) {
  const seen = track(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Spec2Cloud" })).toBeVisible();
  const preview = page.getByRole("region", { name: PREVIEW });
  await expect(preview).toBeInViewport();
  // Give a load-time observer callback every chance to fire.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
  expect(sampleRequests(seen.api)).toEqual([]);
  await expect(preview.locator("[data-preview-start]")).toBeVisible();
  return { seen, preview };
}

test.beforeEach(async ({ page }) => {
  await blockApi(page);
});

test.describe("Requirement 2.6: the sample loads only after user interaction", () => {
  test("no presets or audit request at load, although the preview is in view", async ({ page }) => {
    await serveAll(page);
    const { seen } = await openIdle(page);
    expect(seen.api.every((c) => c === "GET /api/health")).toBe(true);
  });

  test("a user scroll with the preview in view starts loading", async ({ page }) => {
    await serveAll(page);
    const { seen, preview } = await openIdle(page);
    await page.mouse.move(10, 10);
    await page.mouse.wheel(0, 200);
    await expect(preview.locator("[data-preview-ready]")).toBeVisible();
    expect(sampleRequests(seen.api)).toEqual(ONE_LOAD);
  });

  test("keyboard focus entering the preview starts loading and lands on the first preset tab", async ({ page }) => {
    await serveAll(page);
    const { seen, preview } = await openIdle(page);
    let reached = false;
    for (let i = 0; i < 25 && !reached; i += 1) {
      await page.keyboard.press("Tab");
      reached = await preview.evaluate((el) => el.contains(document.activeElement));
    }
    expect(reached).toBe(true);
    await expect(preview.locator("[data-preview-ready]")).toBeVisible();
    await expect(page.locator(":focus")).toHaveText("Campus Carpool FYP");
    expect(sampleRequests(seen.api)).toEqual(ONE_LOAD);
  });

  test('"Explore a sample" starts loading and focuses the first preset tab', async ({ page }) => {
    await serveAll(page);
    const { seen, preview } = await openIdle(page);
    await page.getByRole("button", { name: "Explore a sample" }).click();
    await expect(preview.locator("[data-preview-ready]")).toBeVisible();
    await expect(page.locator(":focus")).toHaveText("Campus Carpool FYP");
    expect(sampleRequests(seen.api)).toEqual(ONE_LOAD);
  });

  test("repeated activation (Explore, scroll, focus, Explore) makes one presets and one audit request", async ({ page }) => {
    await serveAll(page);
    const { seen, preview } = await openIdle(page);
    const explore = page.getByRole("button", { name: "Explore a sample" });
    await explore.click();
    await page.mouse.wheel(0, 150);
    await preview.focus();
    await page.mouse.wheel(0, -150);
    await explore.click();
    await expect(preview.locator("[data-preview-ready]")).toBeVisible();
    await page.waitForTimeout(300);
    expect(sampleRequests(seen.api)).toEqual(ONE_LOAD);
  });
});

for (const scheme of ["light", "dark"] as const) {
  test(`the loaded sample shows only API values, never loads Mermaid, and passes axe (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await serveAll(page);
    const { seen, preview } = await openIdle(page);
    await page.mouse.wheel(0, 300);
    await expect(preview.locator("[data-preview-ready]")).toBeVisible();
    await expect(preview.locator("[data-title-block]")).toContainText("Illustrative sample, not Gemini output");
    await preview.getByRole("tab", { name: "Cost" }).click();
    await expect(preview.locator("[data-preview-pkr]")).toContainText("Rs.");

    const outside = await page.evaluate(() => {
      const main = document.querySelector("main")?.cloneNode(true) as HTMLElement;
      main.querySelector("[data-sample-preview]")?.remove();
      return (main.textContent ?? "").replaceAll("Spec2Cloud", "");
    });
    expect(outside).not.toMatch(/\d|Rs\.|\$|%/);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const axe = await new AxeBuilder({ page }).analyze();
    const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    expect(seen.mermaid).toEqual([]);
  });
}

test("the idle preview passes axe", async ({ page }) => {
  await serveAll(page);
  await openIdle(page);
  const axe = await new AxeBuilder({ page }).include("[data-sample-preview]").analyze();
  const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => v.id)).toEqual([]);
});

test("Open this sample in the planner opens /plan?preset= with that preset", async ({ page }) => {
  await serveAll(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Explore a sample" }).click();
  const preview = page.getByRole("region", { name: PREVIEW });
  await expect(preview.locator("[data-preview-ready]")).toBeVisible();
  await preview.getByRole("link", { name: "Open this sample in the planner" }).click();
  await expect(page).toHaveURL(/\/plan\?preset=Campus%20Carpool%20FYP$/);
  await expect(page.getByRole("region", { name: "Results" })).toContainText("Illustrative sample, not Gemini output");
});

test("an unreachable server shows the hero, the server sentence and Start planning, with no money", async ({ page }) => {
  await serveFixture(page, "health-configured");
  const seen = track(page);
  await page.goto("/");
  const preview = page.getByRole("region", { name: PREVIEW });
  await page.getByRole("button", { name: "Explore a sample" }).click();
  await expect(preview.locator("[data-preview-failure]")).toBeVisible();
  await expect(preview).toContainText("The live sample needs the Spec2Cloud server. Start it, or open the planner.");
  await expect(preview.locator("[data-hero-illustration]")).toBeVisible();
  const text = (await preview.textContent()) ?? "";
  expect(text.replaceAll("Spec2Cloud", "")).not.toMatch(/Rs\.|\$|PKR|USD|\d/);
  await expect(page.getByRole("heading", { name: "How it is made" })).toBeVisible();
  // No Mermaid chunk is requested on the landing page, in the failure state either.
  expect(seen.mermaid).toEqual([]);
  await preview.getByRole("link", { name: "Start planning" }).click();
  await expect(page).toHaveURL(/\/plan$/);
});

test("layout order: below 768 px headline, sentence, actions, illustration, preview; from 1024 px the illustration is beside the text", async ({ page }) => {
  await serveFixture(page, "health-configured");
  await page.goto("/");
  const box = async (selector: string) => {
    const b = await page.locator(selector).first().boundingBox();
    if (!b) throw new Error(`no box for ${selector}`);
    return b;
  };
  const h1 = await box("h1");
  const sentence = await box("[data-value-proposition]");
  const actions = await box("[data-hero-actions]");
  const art = await box("[data-landing-hero] [data-hero-illustration]");
  const preview = await box("[data-sample-preview]");
  const width = page.viewportSize()?.width ?? 0;
  expect(h1.y).toBeLessThan(sentence.y);
  expect(sentence.y).toBeLessThan(actions.y);
  if (width < 768) {
    expect(actions.y + actions.height).toBeLessThanOrEqual(art.y + 1);
    expect(art.y + art.height).toBeLessThanOrEqual(preview.y + 1);
  }
  if (width >= 1024) expect(art.x).toBeGreaterThan(sentence.x + sentence.width - 1);
  expect(preview.y).toBeGreaterThan(actions.y);
});
