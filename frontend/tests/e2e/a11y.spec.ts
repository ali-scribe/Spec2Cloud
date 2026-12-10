/**
 * Task 17.3: whole-page axe scans of the landing page, the planner (empty and
 * every error state) and the sample results, in both OS themes
 * (Requirements 9.6, 11.3). Both Playwright projects run each test, so every
 * state is scanned at 360 px and 1280 px. Motion stays at its default; each
 * scan waits for the state's settled marker and for running animations to end.
 * Every response is a captured fixture.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { blockApi, serveFixture } from "./support/routes";

const DESCRIPTION = "A ride sharing web app for university students in Lahore with trips and seats.";

/** Wait until no animation is still running, then fail on any serious or critical violation. */
async function expectNoSeriousAxe(page: Page) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
  const axe = await new AxeBuilder({ page }).analyze();
  const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

async function openPlanner(page: Page, health = "health-configured") {
  await serveFixture(page, health);
  await serveFixture(page, "presets");
  await page.goto("/plan");
  await expect(page.getByRole("button", { name: /Campus Carpool FYP/ })).toBeVisible();
}

async function generate(page: Page) {
  await page.getByRole("textbox", { name: "Describe your app" }).fill(DESCRIPTION);
  await page.getByRole("button", { name: "Generate" }).click();
}

async function landing(page: Page) {
  await serveFixture(page, "health-configured");
  await serveFixture(page, "presets");
  await serveFixture(page, "audit-preset-campus-carpool-fyp");
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Spec2Cloud" })).toBeVisible();
  return page.getByRole("region", { name: "Try an offline sample" });
}

async function plannerError(page: Page, fixture: string | null, heading: string) {
  await openPlanner(page);
  if (fixture) await serveFixture(page, fixture);
  await generate(page);
  await expect(page.getByRole("alert").getByRole("heading", { name: heading })).toBeFocused();
}

const STATES: { name: string; open: (page: Page) => Promise<void> }[] = [
  {
    name: "landing, idle preview",
    open: async (page) => {
      const preview = await landing(page);
      await expect(preview.locator("[data-preview-start]")).toBeVisible();
    },
  },
  {
    name: "landing, sample loaded",
    open: async (page) => {
      const preview = await landing(page);
      await page.getByRole("button", { name: "Explore a sample" }).click();
      await expect(preview.locator("[data-preview-ready]")).toBeVisible();
    },
  },
  {
    name: "planner, empty",
    open: async (page) => {
      await openPlanner(page);
      await expect(page.getByRole("region", { name: "Results" })).toContainText(
        "Pick an offline sample or describe your app, then Generate.",
      );
    },
  },
  {
    name: "planner, Gemini not configured",
    open: async (page) => {
      await openPlanner(page, "health");
      await page.getByRole("textbox", { name: "Describe your app" }).fill(DESCRIPTION);
      await expect(page.getByRole("button", { name: "Generate" })).toBeDisabled();
      await expect(page.getByText("Gemini is not configured on the server")).toBeVisible();
    },
  },
  {
    name: "planner, client_network error",
    open: (page) => plannerError(page, null, "Cannot reach the server"),
  },
  {
    name: "planner, rate_limited error",
    open: (page) => plannerError(page, "error-429-rate-limited", "Too many requests"),
  },
  {
    name: "planner, quota error",
    open: (page) => plannerError(page, "error-429-quota", "Gemini quota reached"),
  },
  {
    name: "planner, missing_key error",
    open: (page) => plannerError(page, "error-503-missing-key", "Gemini is not set up"),
  },
  {
    name: "results, sample",
    open: async (page) => {
      await serveFixture(page, "audit-preset-lahore-food-rescue");
      await serveFixture(page, "health-configured");
      await serveFixture(page, "presets");
      await page.goto("/plan?preset=Lahore%20Food%20Rescue");
      await expect(page.getByRole("region", { name: "S-06 Easy to miss" })).toBeVisible();
    },
  },
];

test.beforeEach(async ({ page }) => {
  await blockApi(page);
});

for (const scheme of ["light", "dark"] as const) {
  for (const state of STATES) {
    test(`${state.name}: no serious or critical axe violations (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await state.open(page);
      await expectNoSeriousAxe(page);
    });
  }
}
