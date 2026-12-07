import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HealthContext, type HealthState } from "../hooks/useHealth";
import { clearSamplePreviewCache } from "../hooks/useSamplePreview";
import { mockApi, type RouteReply } from "../test/fetchMock";
import { capturedReply, healthFixture } from "../test/fixtures";
import { HOW_HEADING } from "../components/landing/HowItIsMade";
import { LIMITS_HEADING } from "../components/landing/HonestLimits";
import { PREVIEW_HEADING, SAMPLES_UNAVAILABLE } from "../components/landing/SamplePreview";
import { EXPLORE_SAMPLE, LandingPage, VALUE_PROPOSITION } from "./LandingPage";

const CONFIGURED: HealthState = { status: "ready", health: healthFixture("health-configured") };

function renderLanding(presets: RouteReply = capturedReply("presets"), audits: RouteReply = capturedReply("audit-preset-campus-carpool-fyp")) {
  const fetchMock = mockApi({ "GET /api/presets": presets, "POST /api/audits": audits });
  const view = render(
    <MemoryRouter initialEntries={["/"]}>
      <HealthContext.Provider value={CONFIGURED}>
        <Routes>
          <Route index element={<LandingPage />} />
          <Route path="plan" element={<p>Planner page</p>} />
        </Routes>
      </HealthContext.Provider>
    </MemoryRouter>,
  );
  return { ...view, fetchMock };
}

const preview = () => screen.getByRole("region", { name: PREVIEW_HEADING });

/** Text of the page outside the Sample_Preview, without the product name. */
function textOutsidePreview(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelector("[data-sample-preview]")?.remove();
  return (copy.textContent ?? "").replaceAll("Spec2Cloud", "");
}

beforeEach(() => {
  clearSamplePreviewCache();
  vi.stubGlobal("IntersectionObserver", undefined);
  Element.prototype.scrollIntoView = vi.fn();
});

describe("LandingPage", () => {
  it("sections in order: hero, Sample_Preview, How it is made, the honest limits", () => {
    const { container } = renderLanding();
    const sections = [...container.querySelectorAll("section[aria-labelledby]")]
      .filter((s) => s.parentElement?.closest("section") === null)
      .map((s) => document.getElementById(s.getAttribute("aria-labelledby") ?? "")?.textContent);
    expect(sections).toEqual(["Spec2Cloud", PREVIEW_HEADING, HOW_HEADING, LIMITS_HEADING]);
  });

  it("shows one h1, the value proposition and Start planning to /plan", () => {
    renderLanding();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByText(VALUE_PROPOSITION)).toBeInTheDocument();
    const starts = screen.getAllByRole("link", { name: "Start planning" });
    expect(starts.length).toBeGreaterThan(0);
    for (const a of starts) expect(a).toHaveAttribute("href", "/plan");
  });

  it("requests nothing at load", async () => {
    const { fetchMock } = renderLanding();
    await act(async () => {});
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("below 768 px order: headline, sentence, actions, then the illustration, then the Sample_Preview", () => {
    const { container } = renderLanding();
    const order = [
      container.querySelector("h1"),
      container.querySelector("[data-value-proposition]"),
      container.querySelector("[data-hero-actions]"),
      container.querySelector("[data-landing-hero] [data-hero-illustration]"),
      container.querySelector("[data-sample-preview]"),
    ];
    for (let i = 1; i < order.length; i += 1) {
      const a = order[i - 1] as Node;
      const b = order[i] as Node;
      expect(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it("no price, quota, rate or statistic outside the Sample_Preview, before and after it loads", async () => {
    const { container } = renderLanding();
    expect(textOutsidePreview(container)).not.toMatch(/\d|Rs\.|\$|%/);
    act(() => {
      fireEvent.focus(preview());
    });
    await waitFor(() => expect(preview().querySelector("[data-preview-ready]")).not.toBeNull());
    await userEvent.setup().click(within(preview()).getByRole("tab", { name: "Cost" }));
    expect(preview().textContent).toMatch(/Rs\./);
    expect(textOutsidePreview(container)).not.toMatch(/\d|Rs\.|\$|%/);
  });

  it("Explore a sample loads the preview and focuses its first preset tab", async () => {
    const user = userEvent.setup();
    renderLanding();
    await user.click(screen.getByRole("button", { name: EXPLORE_SAMPLE }));
    await waitFor(() => expect(document.activeElement).toHaveAttribute("role", "tab"));
    expect(document.activeElement?.textContent).toBe("Campus Carpool FYP");
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it("a presets failure shows the notice in the preview's place and keeps the static content", async () => {
    renderLanding(new TypeError("Failed to fetch"));
    act(() => {
      fireEvent.focus(preview());
    });
    await waitFor(() => expect(within(preview()).getByText(SAMPLES_UNAVAILABLE)).toBeInTheDocument());
    expect(screen.getByRole("heading", { name: HOW_HEADING })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: LIMITS_HEADING })).toBeInTheDocument();
    expect(screen.getByText(VALUE_PROPOSITION)).toBeInTheDocument();
  });

  it("Start planning navigates to the planner with a plain navigation when View Transitions are missing", async () => {
    const user = userEvent.setup();
    renderLanding();
    await user.click(within(document.querySelector("[data-hero-actions]") as HTMLElement).getByRole("link", { name: "Start planning" }));
    expect(screen.getByText("Planner page")).toBeInTheDocument();
  });

  it("Start planning uses document.startViewTransition when present", async () => {
    const user = userEvent.setup();
    const start = vi.fn((update: () => void) => {
      update();
      return {};
    });
    Object.defineProperty(document, "startViewTransition", { value: start, configurable: true });
    try {
      renderLanding();
      await user.click(within(document.querySelector("[data-hero-actions]") as HTMLElement).getByRole("link", { name: "Start planning" }));
      expect(start).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Planner page")).toBeInTheDocument();
    } finally {
      delete (document as { startViewTransition?: unknown }).startViewTransition;
    }
  });
});
