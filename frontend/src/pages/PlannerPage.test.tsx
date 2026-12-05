import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import { LiveRegionProvider } from "../components/layout/LiveRegion";
import { EMPTY_SENTENCE, STALE_TEXT } from "../components/results/TitleBlock";
import { HealthContext, type HealthState } from "../hooks/useHealth";
import { formatPkr } from "../lib/format";
import { bodyOf, deferred, mockApi, type RouteReply } from "../test/fetchMock";
import { capturedReply, healthFixture } from "../test/fixtures";
import { CLEAR_PREVIOUS_LABEL, EDIT_LABEL, PlannerPage } from "./PlannerPage";

const PRESETS = capturedReply("presets");
const CARPOOL = capturedReply("audit-preset-campus-carpool-fyp");
const DESCRIPTION = "A ride sharing web app for university students in Lahore with trips and seats.";
const CONFIGURED: HealthState = { status: "ready", health: healthFixture("health-configured") };

function renderPlanner({
  path = "/plan",
  audits = [] as RouteReply[],
  presets = PRESETS as RouteReply,
  health = CONFIGURED,
  strict = false,
} = {}) {
  const fetchMock = mockApi({ "GET /api/presets": presets, "POST /api/audits": audits });
  const tree = (
    <MemoryRouter initialEntries={[path]}>
      <HealthContext.Provider value={health}>
        <LiveRegionProvider>
          <PlannerPage />
        </LiveRegionProvider>
      </HealthContext.Provider>
    </MemoryRouter>
  );
  const view = render(strict ? <StrictMode>{tree}</StrictMode> : tree);
  const audits_ = () => fetchMock.mock.calls.filter(([url]) => String(url) === "/api/audits");
  return { ...view, fetchMock, auditCalls: audits_ };
}

const results = () => screen.getByRole("region", { name: "Results" });
const live = () => screen.getByRole("status");

async function presetsReady() {
  await screen.findByRole("button", { name: /Campus Carpool FYP/ });
}

describe("PlannerPage empty frame", () => {
  it("shows the empty title block and the sentence, with no number in the results", async () => {
    renderPlanner();
    await presetsReady();
    expect(screen.getByRole("heading", { level: 1, name: "Planner" })).toBeInTheDocument();
    expect(results()).toHaveTextContent(EMPTY_SENTENCE);
    expect(results().textContent).not.toMatch(/\d/);
  });
});

describe("PlannerPage ?preset= deep link", () => {
  it("requests a listed preset once, with {preset, users}", async () => {
    const { fetchMock, auditCalls, rerender } = renderPlanner({ path: "/plan?preset=Lahore%20Food%20Rescue", audits: [capturedReply("audit-preset-lahore-food-rescue")] });
    await waitFor(() => expect(auditCalls()).toHaveLength(1));
    const index = fetchMock.mock.calls.findIndex(([url]) => String(url) === "/api/audits");
    expect(bodyOf(fetchMock, index)).toStrictEqual({ preset: "Lahore Food Rescue", users: 5_000 });
    await within(results()).findByText("Illustrative sample, not Gemini output");
    rerender(
      <MemoryRouter initialEntries={["/plan?preset=Lahore%20Food%20Rescue"]}>
        <HealthContext.Provider value={CONFIGURED}>
          <LiveRegionProvider>
            <PlannerPage />
          </LiveRegionProvider>
        </HealthContext.Provider>
      </MemoryRouter>,
    );
    expect(auditCalls()).toHaveLength(1);
  });

  it.each([
    "Unknown%20App",
    "%3Cscript%3Ealert(1)%3C%2Fscript%3E",
    "campus%20carpool%20fyp",
    "",
  ])("ignores ?preset=%s", async (value) => {
    const { auditCalls } = renderPlanner({ path: `/plan?preset=${value}` });
    await presetsReady();
    await act(async () => {});
    expect(auditCalls()).toHaveLength(0);
    expect(results()).toHaveTextContent(EMPTY_SENTENCE);
  });

  it("does nothing when the preset list cannot load", async () => {
    const { auditCalls } = renderPlanner({ path: "/plan?preset=Campus%20Carpool%20FYP", presets: new TypeError("x") });
    await screen.findByText(/offline samples need the Spec2Cloud server/);
    expect(auditCalls()).toHaveLength(0);
  });
});

describe("PlannerPage announcement of a Selection restored from the hash", () => {
  const CARPOOL_BODY = CARPOOL.body as { audit: { project_name: string }; costs: { summary: { lines: { pricing_key: string; service_name: string }[] } } };
  const NAME = CARPOOL_BODY.audit.project_name;
  const READS = CARPOOL_BODY.costs.summary.lines.find((l) => l.pricing_key === "firestore.reads");
  const PRESET_PATH = "/plan?preset=Campus%20Carpool%20FYP";

  /** Every non-empty text the live region shows, in order. */
  function recordLive(): string[] {
    const seen: string[] = [];
    const region = live();
    new MutationObserver(() => {
      const text = region.textContent ?? "";
      if (text !== "") seen.push(text);
    }).observe(region, { childList: true, characterData: true, subtree: true });
    return seen;
  }

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("says the plan is ready, then the restored selection, in one message", async () => {
    window.history.replaceState(null, "", "/plan#select=line:firestore.reads");
    renderPlanner({ path: PRESET_PATH, audits: [CARPOOL] });
    const seen = recordLive();
    const expected = `Plan ready: ${NAME}. Selected ${READS?.service_name}, 1 line`;
    await waitFor(() => expect(live()).toHaveTextContent(expected));
    expect(seen.at(-1)).toBe(expected);
    expect(expected.indexOf("Plan ready")).toBeLessThan(expected.indexOf("Selected"));
    expect(seen.filter((m) => m.includes("Selected"))).toEqual([expected]);
    expect(document.querySelector("#sheet-s-02 tr[data-highlighted]")?.id).toBe("line-firestore.reads");
  });

  it.each(["#select=line:%3Cscript%3E", "#select=service:Firestore", "#select=line:made_up.key", "#select=component:99"])(
    "an ignored hash %s announces only the plan",
    async (hash) => {
      window.history.replaceState(null, "", `/plan${hash}`);
      renderPlanner({ path: PRESET_PATH, audits: [CARPOOL] });
      const seen = recordLive();
      await waitFor(() => expect(live()).toHaveTextContent(`Plan ready: ${NAME}`));
      await act(async () => {});
      expect(seen.at(-1)).toBe(`Plan ready: ${NAME}`);
      expect(seen.some((m) => m.includes("Selected"))).toBe(false);
      expect(window.location.hash).toBe("");
    },
  );

  it("under StrictMode the restored selection is announced exactly once", async () => {
    window.history.replaceState(null, "", "/plan#select=line:firestore.reads");
    renderPlanner({ path: PRESET_PATH, audits: [CARPOOL], strict: true });
    const seen = recordLive();
    const expected = `Plan ready: ${NAME}. Selected ${READS?.service_name}, 1 line`;
    await waitFor(() => expect(live()).toHaveTextContent(expected));
    await act(async () => {});
    expect(seen.filter((m) => m.includes("Selected"))).toEqual([expected]);
    expect(seen.filter((m) => m.startsWith("Plan ready"))).toEqual([expected]);
  });

  it("a later selection still announces on its own", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/plan#select=line:firestore.reads");
    renderPlanner({ path: PRESET_PATH, audits: [CARPOOL] });
    await waitFor(() => expect(live()).toHaveTextContent("Selected"));
    await user.click(document.querySelector('[data-component="0"]') as HTMLElement);
    await waitFor(() => expect(live().textContent).toMatch(/^Selected /));
  });
});

describe("PlannerPage requests", () => {
  it("picking a preset loads it, announces once, and shows the result", async () => {
    const gate = deferred();
    const user = userEvent.setup();
    const { auditCalls } = renderPlanner({ audits: [gate.promise] });
    await presetsReady();
    await user.click(screen.getByRole("button", { name: /Campus Carpool FYP/ }));
    expect(screen.getByRole("button", { name: "Generating..." })).toHaveAttribute("aria-busy", "true");
    expect(results()).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("progressbar", { name: "Generating your plan" })).toBeInTheDocument();
    await waitFor(() => expect(live()).toHaveTextContent("Generating your plan"));
    // A second click while loading sends nothing.
    await user.click(screen.getByRole("button", { name: /Lahore Food Rescue/ }));
    expect(auditCalls()).toHaveLength(1);
    await act(async () => gate.release(CARPOOL));
    await waitFor(() => expect(live()).toHaveTextContent("Plan ready: "));
    expect(results()).not.toHaveAttribute("aria-busy");
    expect(within(results()).getByText("Illustrative sample, not Gemini output")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Campus Carpool FYP/ })).toHaveAttribute("aria-current", "true");
  });

  it("Generate sends {description, users} with the chosen users", async () => {
    const user = userEvent.setup();
    const { fetchMock, auditCalls } = renderPlanner({ audits: [capturedReply("audit-gemini-success")] });
    await presetsReady();
    await user.type(screen.getByRole("textbox", { name: "Describe your app" }), DESCRIPTION);
    const field = screen.getByRole("spinbutton", { name: "Or type a number of users" });
    await user.clear(field);
    await user.type(field, "20000");
    await user.click(screen.getByRole("button", { name: "Generate" }));
    await waitFor(() => expect(auditCalls()).toHaveLength(1));
    const index = fetchMock.mock.calls.findIndex(([url]) => String(url) === "/api/audits");
    expect(bodyOf(fetchMock, index)).toStrictEqual({ description: DESCRIPTION, users: 20_000 });
    expect(await within(results()).findByText(/Generated by/)).toBeInTheDocument();
  });

  it("shows a backend input error as an alert with focus on its heading, and links it to the field", async () => {
    const user = userEvent.setup();
    renderPlanner({ audits: [capturedReply("error-422-input-short")] });
    await presetsReady();
    await user.type(screen.getByRole("textbox", { name: "Describe your app" }), "Fifteen chars!!");
    await user.click(screen.getByRole("button", { name: "Generate" }));
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("heading", { name: "Check your description" })).toHaveFocus();
    expect(alert).toHaveTextContent("Describe your app in at least 15 characters.");
    expect(screen.getByRole("textbox", { name: "Describe your app" })).toHaveAccessibleDescription(
      expect.stringContaining("Describe your app in at least 15 characters."),
    );
    await user.click(within(alert).getByRole("button", { name: "Edit the description" }));
    expect(screen.getByRole("textbox", { name: "Describe your app" })).toHaveFocus();
  });

  it.each([
    ["a network failure", new TypeError("Failed to fetch") as RouteReply, "Cannot reach the server"],
    ["a server error", capturedReply("error-500-unknown") as RouteReply, "Something went wrong"],
    ["a missing key", capturedReply("error-503-missing-key") as RouteReply, "Gemini is not set up"],
  ])("shows %s and offers recovery", async (_name, reply, title) => {
    const user = userEvent.setup();
    renderPlanner({ audits: [reply] });
    await presetsReady();
    await user.type(screen.getByRole("textbox", { name: "Describe your app" }), DESCRIPTION);
    await user.click(screen.getByRole("button", { name: "Generate" }));
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("heading", { name: title })).toBeInTheDocument();
    expect(alert.textContent).not.toMatch(/Traceback|stack/i);
    expect(screen.getByRole("button", { name: "Generate" })).toBeEnabled();
  });

  it("'Try again' resends the last request", async () => {
    const user = userEvent.setup();
    const { auditCalls } = renderPlanner({ audits: [new TypeError("Failed to fetch"), CARPOOL] });
    await presetsReady();
    await user.click(screen.getByRole("button", { name: /Campus Carpool FYP/ }));
    await user.click(within(await screen.findByRole("alert")).getByRole("button", { name: "Try again" }));
    await within(results()).findByText("Illustrative sample, not Gemini output");
    expect(auditCalls()).toHaveLength(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps a previous result as stale on failure and can clear it", async () => {
    const user = userEvent.setup();
    renderPlanner({ audits: [CARPOOL, capturedReply("error-429-quota")] });
    await presetsReady();
    await user.click(screen.getByRole("button", { name: /Campus Carpool FYP/ }));
    await within(results()).findByText("Illustrative sample, not Gemini output");
    await user.type(screen.getByRole("textbox", { name: "Describe your app" }), DESCRIPTION);
    await user.click(screen.getByRole("button", { name: "Generate" }));
    const alert = await screen.findByRole("alert");
    expect(screen.getByText(STALE_TEXT)).toBeInTheDocument();
    expect(within(results()).getByText("Illustrative sample, not Gemini output")).toBeInTheDocument();
    expect(within(alert).getByRole("button", { name: "Load an offline sample" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: CLEAR_PREVIOUS_LABEL }));
    expect(screen.queryByText(STALE_TEXT)).toBeNull();
    expect(within(results()).queryByText("Illustrative sample, not Gemini output")).toBeNull();
  });

  it("'Load an offline sample' moves focus to the first preset", async () => {
    const user = userEvent.setup();
    renderPlanner({ audits: [capturedReply("error-503-missing-key")] });
    await presetsReady();
    await user.type(screen.getByRole("textbox", { name: "Describe your app" }), DESCRIPTION);
    await user.click(screen.getByRole("button", { name: "Generate" }));
    await user.click(within(await screen.findByRole("alert")).getByRole("button", { name: "Load an offline sample" }));
    expect(screen.getByRole("button", { name: /Campus Carpool FYP/ })).toHaveFocus();
  });

  it("shows the Retry-After wait and keeps Generate off", async () => {
    const user = userEvent.setup();
    renderPlanner({ audits: [capturedReply("error-429-rate-limited")] });
    await presetsReady();
    await user.type(screen.getByRole("textbox", { name: "Describe your app" }), DESCRIPTION);
    await user.click(screen.getByRole("button", { name: "Generate" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("You can try again in 60 seconds.");
    expect(within(alert).getByRole("button", { name: "Try again" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Generate" })).toBeDisabled();
  });

  it("disables Generate when Gemini is not configured, while presets still work", async () => {
    const user = userEvent.setup();
    const { auditCalls } = renderPlanner({
      health: { status: "ready", health: healthFixture("health") },
      audits: [CARPOOL],
    });
    await presetsReady();
    await user.type(screen.getByRole("textbox", { name: "Describe your app" }), DESCRIPTION);
    expect(screen.getByRole("button", { name: "Generate" })).toBeDisabled();
    expect(screen.getByText(/Gemini is not configured on the server/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Campus Carpool FYP/ }));
    await waitFor(() => expect(auditCalls()).toHaveLength(1));
  });
});

describe("PlannerPage layout", () => {
  it("puts a 360 px sticky panel beside the results from 1024 px, stacked below", async () => {
    const { container } = renderPlanner();
    await presetsReady();
    const grid = container.querySelector("[data-input-panel]")?.parentElement;
    expect(grid).toHaveClass("flex-col", "lg:grid", "lg:grid-cols-[22.5rem_minmax(0,55rem)]");
    expect(container.querySelector("[data-input-panel]")).toHaveClass("lg:sticky");
    expect(container.firstElementChild).toHaveClass("max-w-content");
    expect(container.querySelector("[data-summary-row]")).toBeNull();
  });

  it("collapses to a one-line summary with Edit at 768-1023 px once a result exists", async () => {
    const user = userEvent.setup();
    const { container } = renderPlanner({ audits: [capturedReply("audit-preset-campus-carpool-fyp-20000")] });
    await presetsReady();
    await user.click(screen.getByRole("button", { name: /Campus Carpool FYP/ }));
    await within(results()).findByText("Illustrative sample, not Gemini output");
    const row = container.querySelector("[data-summary-row]");
    expect(row).toHaveClass("hidden", "md:flex", "lg:hidden");
    expect(row).toHaveTextContent(/, 20,000 users/);
    expect(container.querySelector("[data-form-panel]")).toHaveClass("md:max-lg:hidden");
    await user.click(within(row as HTMLElement).getByRole("button", { name: EDIT_LABEL }));
    expect(container.querySelector("[data-summary-row]")).toBeNull();
    expect(container.querySelector("[data-form-panel]")).not.toHaveClass("md:max-lg:hidden");
  });
});

// ------------------------------------------------------------ task 12.3 ----
describe("PlannerPage repricing", () => {
  const AT_100K = capturedReply("costs-campus-carpool-fyp-100000");

  async function openCarpool(costs: RouteReply[]) {
    const fetchMock = mockApi({ "GET /api/presets": PRESETS, "POST /api/audits": [CARPOOL], "POST /api/costs": costs });
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/plan"]}>
        <HealthContext.Provider value={CONFIGURED}>
          <LiveRegionProvider>
            <PlannerPage />
          </LiveRegionProvider>
        </HealthContext.Provider>
      </MemoryRouter>,
    );
    await presetsReady();
    await user.click(screen.getByRole("button", { name: /Campus Carpool FYP/ }));
    await within(results()).findByText("At 5,000 users (baseline)");
    const costsCalls = () => fetchMock.mock.calls.filter(([url]) => String(url) === "/api/costs");
    return { user, fetchMock, costsCalls };
  }

  const usersField = () => screen.getByRole("spinbutton", { name: "Or type a number of users" });
  const pkr = () => results().querySelector('[data-figure="pkr"] [data-money="current"]')?.textContent;

  it("Enter reprices at once through /api/costs only, then updates figures, Revision and the live region", async () => {
    const gate = deferred();
    const { user, fetchMock, costsCalls } = await openCarpool([gate.promise]);
    const before = pkr();
    await user.clear(usersField());
    await user.type(usersField(), "100000");
    expect(results().querySelector('[data-reprice="pending"]')).toHaveTextContent("Showing 5,000 users. Will recalculate for 100,000.");
    expect(results().querySelector('[data-sheet="S-01"] [data-dimmed]')).not.toBeNull();
    await user.keyboard("{Enter}");
    expect(costsCalls()).toHaveLength(1);
    expect(await within(results()).findByText("Recalculating for 100,000 users...")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "S-01 Summary" })).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("region", { name: "S-02 Line items" })).toHaveAttribute("aria-busy", "true");
    expect(pkr()).toBe(before);

    await act(async () => gate.release(AT_100K));
    await within(results()).findByText("At 100,000 users \u00b7 Revision 2");
    const body = AT_100K.body as { summary: { net_known_pkr: number } };
    expect(pkr()).toBe(formatPkr(body.summary.net_known_pkr));
    await waitFor(() => expect(live()).toHaveTextContent("Updated for 100,000 users"));
    expect(fetchMock.mock.calls.filter(([url]) => String(url) === "/api/audits")).toHaveLength(1);
    expect(results().querySelector("[data-reprice]")).toBeNull();
  });

  it("a failed reprice keeps the old figures at full opacity with the inline note and Try again", async () => {
    const { user, costsCalls } = await openCarpool([capturedReply("error-500-internal-error"), AT_100K]);
    const before = pkr();
    await user.clear(usersField());
    await user.type(usersField(), "100000{Enter}");
    const note = await within(results()).findByRole("alert");
    expect(note).toHaveTextContent("Still showing 5,000 users. The recalculation failed: Something went wrong. Please try again.");
    expect(pkr()).toBe(before);
    expect(results().querySelector('[data-sheet="S-01"] [data-dimmed]')).toBeNull();
    expect(within(results()).getByText("At 5,000 users (baseline)")).toBeInTheDocument();
    expect(live()).not.toHaveTextContent("Updated for");

    await user.click(within(note).getByRole("button", { name: "Try again" }));
    await within(results()).findByText("At 100,000 users \u00b7 Revision 2");
    expect(costsCalls()).toHaveLength(2);
  });
});
