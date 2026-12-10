/**
 * Task 17.1: the keyboard-only demo flow (Requirements 11.3, 11.7, 8.1, 8.8).
 *
 * With the keyboard alone, in light and dark, at 360 px and 1280 px (the two
 * Playwright projects): landing, sample preview, planner with a preset,
 * Generate with a typed description, the six report sheets, the users
 * control (one POST /api/costs per settled value), selecting a cost line and
 * Esc to clear it. Text is typed with the keyboard, never filled or clicked.
 *
 * Approved readings of the task:
 * - "read S-01 to S-06": the six sheets are in order, and Tab focus reaches
 *   every sheet that holds a control, always with a visible focus outline.
 *   S-04 Free path holds only text, so it is checked as text in order.
 * - "preset, Generate": the preset comes from the landing sample, then
 *   Generate runs with a typed description (mocked, never Gemini).
 *
 * Every request is recorded: all go to the app's own origin, and every
 * /api/* call is exactly one of the documented shapes. Captured fixtures
 * only; anything not routed is aborted.
 */
import { expect, test, type Locator, type Page, type Request } from "@playwright/test";

import { blockApi, loadFixture, serveFixture } from "./support/routes";

const DESCRIPTION = "A ride sharing web app for university students in Lahore with trips and seats.";
const PRESET = "Campus Carpool FYP";
const SHEETS = ["S-01 Summary", "S-02 Line items", "S-03 Architecture", "S-04 Free path", "S-05 Watch out for", "S-06 Easy to miss"];
/** Sheets that hold no control; a keyboard user reads them as text, not with Tab. */
const TEXT_ONLY_SHEETS = ["S-04 Free path"];
const TABBABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

interface Call {
  method: string;
  path: string;
  body: unknown;
}

/** Records every request: the origin of each, and the method, path and JSON body of each /api call. */
function record(page: Page, origin: string) {
  const otherOrigins: string[] = [];
  const api: Call[] = [];
  page.on("request", (r: Request) => {
    const url = new URL(r.url());
    if (url.origin !== origin) otherOrigins.push(r.url());
    if (!url.pathname.startsWith("/api/")) return;
    const text = r.postData();
    api.push({ method: r.method(), path: url.pathname, body: text ? (JSON.parse(text) as unknown) : null });
  });
  return { otherOrigins, api };
}

/** True when `target` exists and holds focus; never waits for a missing element. */
async function hasFocus(target: Locator): Promise<boolean> {
  if ((await target.count()) === 0) return false;
  return target.first().evaluate((el) => el === document.activeElement);
}

/** True when focus is inside `region`. */
async function focusInside(region: Locator): Promise<boolean> {
  if ((await region.count()) === 0) return false;
  return region.first().evaluate((el) => el.contains(document.activeElement));
}

/** Presses Tab until `target` has focus (at most `max` presses). */
async function tabTo(page: Page, target: Locator, max = 80) {
  for (let i = 0; i < max && !(await hasFocus(target)); i += 1) await page.keyboard.press("Tab");
  await expect(target).toBeFocused();
}

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

/** Facts about the focused element: the sheet it sits in, and whether its focus outline is visible. */
function focusState(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    const sheet = el.closest("[data-sheet]")?.querySelector("h2")?.textContent?.replace(/\s+/g, " ").trim() ?? null;
    const style = getComputedStyle(el);
    const outline = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2;
    // Explorer nodes are SVG: their focus ring is a 2 px focus-colour rect shown on :focus-visible.
    const ring = el.querySelector(":scope > rect[data-focus]");
    const svgRing = ring !== null && getComputedStyle(ring).opacity === "1" && parseFloat(getComputedStyle(ring).strokeWidth) >= 2;
    const visible = el.matches(":focus-visible") && (outline || svgRing);
    return { sheet, visible, tag: el.outerHTML.slice(0, 90) };
  });
}

function expectDocumented(call: Call, usage: unknown) {
  const keys = call.body && typeof call.body === "object" ? Object.keys(call.body).sort() : null;
  const route = `${call.method} ${call.path}`;
  switch (route) {
    case "GET /api/health":
    case "GET /api/presets":
      expect(call.body, route).toBeNull();
      return;
    case "POST /api/audits":
      // {preset} is the landing Sample_Preview (Requirement 2.6); the planner sends {preset, users} or {description, users} (3.4).
      expect([["preset"], ["preset", "users"], ["description", "users"]], route).toContainEqual(keys);
      return;
    case "POST /api/costs":
      expect(keys, route).toEqual(["usage", "users"]);
      expect((call.body as { usage: unknown }).usage, "usage is sent exactly as received").toEqual(usage);
      return;
    default:
      throw new Error(`undocumented API call: ${route}`);
  }
}

test.beforeEach(async ({ page }) => {
  await blockApi(page);
});

for (const scheme of ["light", "dark"] as const) {
  test(`keyboard-only demo: landing to sample, planner, Generate, six sheets, reprice, select and clear (${scheme})`, async ({ page, baseURL }) => {
    test.setTimeout(90_000);
    const origin = new URL(baseURL ?? "http://127.0.0.1:5174").origin;
    const gemini = await loadFixture("audit-gemini-success");
    const usage = (gemini.response.body as { audit: { usage: unknown } }).audit.usage;
    await page.emulateMedia({ colorScheme: scheme });
    await serveFixture(page, "health-configured");
    await serveFixture(page, "presets");
    await serveFixture(page, "audit-preset-campus-carpool-fyp");
    await serveFixture(page, "costs-campus-carpool-fyp-100000");
    const seen = record(page, origin);

    // 1. Landing and the sample preview.
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Spec2Cloud" })).toBeVisible();
    await noSidewaysScroll(page);
    const preview = page.getByRole("region", { name: "Try an offline sample" });
    // Tab into the preview: its first stop, "Show the sample", starts loading and hands focus to the first preset tab.
    await expect(preview.getByRole("button", { name: "Show the sample" })).toBeVisible();
    for (let i = 0; i < 40 && !(await focusInside(preview)); i += 1) await page.keyboard.press("Tab");
    await expect(preview.locator("[data-preview-ready]")).toBeVisible();
    await expect(page.locator(":focus")).toHaveText(PRESET);
    const costTab = preview.getByRole("tab", { name: "Cost" });
    await tabTo(page, preview.getByRole("tab", { name: "Architecture" }));
    await page.keyboard.press("ArrowRight");
    await expect(costTab).toBeFocused();
    await expect(costTab).toHaveAttribute("aria-selected", "true");
    await expect(preview.locator("[data-preview-pkr]")).toContainText("Rs.");
    await expect(preview.locator("[data-title-block]")).toContainText("Illustrative sample, not Gemini output");

    // 2. Open the sample in the planner (the preset), then Generate with a typed description.
    await tabTo(page, preview.getByRole("link", { name: "Open this sample in the planner" }));
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/plan\?preset=Campus%20Carpool%20FYP$/);
    const results = page.getByRole("region", { name: "Results" });
    await expect(results).toContainText("Illustrative sample, not Gemini output");
    await noSidewaysScroll(page);

    await serveFixture(page, "audit-gemini-success");
    const description = page.getByRole("textbox", { name: "Describe your app" });
    await tabTo(page, description);
    await page.keyboard.type(DESCRIPTION);
    const generate = page.getByRole("button", { name: "Generate" });
    await expect(generate).toBeEnabled();
    await tabTo(page, generate);
    await page.keyboard.press("Enter");
    await expect(results).toContainText("Generated by");
    await expect(page.getByRole("status")).toContainText("Plan ready:");
    await noSidewaysScroll(page);

    // 3. The six sheets, in order; Tab reaches every sheet with a control, focus always visible.
    const headings = (await results.getByRole("heading", { level: 2 }).allTextContents()).map((h) => h.replace(/\s+/g, " ").trim());
    expect(headings).toEqual(SHEETS);
    const withControls: string[] = [];
    for (const name of SHEETS) {
      const count = await page.getByRole("region", { name }).locator(TABBABLE).count();
      if (count > 0) withControls.push(name);
    }
    expect(SHEETS.filter((s) => !withControls.includes(s))).toEqual(TEXT_ONLY_SHEETS);
    await expect(page.getByRole("region", { name: "S-04 Free path" })).toContainText("Free allowances are not guaranteed zero-cost hosting.");

    const reached = new Set<string>();
    const hidden: string[] = [];
    for (let i = 0; i < 400 && reached.size < withControls.length; i += 1) {
      await page.keyboard.press("Tab");
      const state = await focusState(page);
      if (!state) continue;
      if (!state.visible) hidden.push(state.tag);
      if (state.sheet && withControls.includes(state.sheet)) reached.add(state.sheet);
    }
    expect([...reached].sort()).toEqual([...withControls].sort());
    expect(hidden, "every Tab stop shows a visible focus outline").toEqual([]);

    // 4. The users control: type 100,000 and press Enter; one POST /api/costs for the settled value.
    const users = page.getByRole("spinbutton", { name: "Or type a number of users" });
    await users.focus();
    await page.keyboard.press("Shift+Tab");
    await tabTo(page, users);
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("100000");
    await page.keyboard.press("Enter");
    await expect(results).toContainText("At 100,000 users \u00b7 Revision 2");
    await expect(page.getByRole("status")).toContainText("Updated for 100,000 users");
    await page.waitForTimeout(600); // longer than the 400 ms debounce, so a stray second request would show
    const costs = seen.api.filter((c) => c.path === "/api/costs");
    expect(costs).toHaveLength(1);
    expect((costs[0]?.body as { users: number }).users).toBe(100000);
    await noSidewaysScroll(page);

    // 5. Select a cost line from the keyboard, then Esc clears it.
    const s01 = page.getByRole("region", { name: "S-01 Summary" });
    const segment = s01.locator("[data-segment]").first();
    await tabTo(page, segment, 200);
    await page.keyboard.press("Enter");
    const highlighted = page.locator("#sheet-s-02 tbody tr[data-highlighted]");
    await expect(highlighted).toHaveCount(1);
    expect(await page.evaluate(() => window.location.hash)).toMatch(/^#select=line:/);
    // The focused segment's tooltip is the inner layer: the first Esc closes it, the next clears the line.
    for (let i = 0; i < 2 && (await highlighted.count()) > 0; i += 1) await page.keyboard.press("Escape");
    await expect(highlighted).toHaveCount(0);
    expect(await page.evaluate(() => window.location.hash)).toBe("");
    await noSidewaysScroll(page);

    // Every request stayed on the app's origin, and every API call was a documented shape.
    expect(seen.otherOrigins).toEqual([]);
    for (const call of seen.api) expectDocumented(call, usage);
    const posts = seen.api.filter((c) => c.method === "POST").map((c) => `${c.path} ${JSON.stringify(Object.keys(c.body as object).sort())}`);
    expect(posts).toEqual([
      '/api/audits ["preset"]', // the landing sample (Requirement 2.6)
      '/api/audits ["preset","users"]', // the planner opening that sample
      '/api/audits ["description","users"]', // Generate
      '/api/costs ["usage","users"]', // the reprice
    ]);
    expect(seen.api.filter((c) => c.path === "/api/audits" && (c.body as { description?: string }).description !== undefined)[0]?.body).toEqual({
      description: DESCRIPTION,
      users: 5000,
    });
  });
}
