import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { ApiError } from "../../api";
import { clientError } from "../../api/errors";
import { HealthContext, type HealthState } from "../../hooks/useHealth";
import { healthFixture } from "../../test/fixtures";
import { API_STATUS_WORDS, Header, apiStatus, type ApiStatus } from "./Header";

function renderHeader(state: HealthState, path = "/") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <HealthContext.Provider value={state}>
        <Header />
      </HealthContext.Provider>
    </MemoryRouter>,
  );
}

const backendError = new ApiError({ kind: "internal_error", message: "x", status: 500, fromBackend: true });

const CASES: [string, HealthState, ApiStatus, string][] = [
  ["loading", { status: "loading" }, "checking", "Checking server"],
  ["ok, Gemini configured", { status: "ready", health: healthFixture("health-configured") }, "ready", "Server ready"],
  ["ok, Gemini not configured", { status: "ready", health: healthFixture("health") }, "no_gemini", "Gemini not set up"],
  ["network failure", { status: "error", error: clientError("client_network") }, "unreachable", "Server unreachable"],
  ["gateway without body", { status: "error", error: clientError("backend_unavailable", 502) }, "unreachable", "Server unreachable"],
  ["backend 500", { status: "error", error: backendError }, "error", "Server error"],
  ["invalid response", { status: "error", error: clientError("invalid_response", 200) }, "error", "Server error"],
];

describe("Header API status", () => {
  it.each(CASES)("%s shows the words for that response", (_name, state, status, words) => {
    expect(apiStatus(state)).toBe(status);
    expect(API_STATUS_WORDS[status]).toBe(words);
    renderHeader(state);
    const tag = document.querySelector(`[data-api-status="${status}"]`);
    expect(tag).not.toBeNull();
    expect(tag).toHaveTextContent(`API status: ${words}`);
    // A shape always accompanies the colour.
    expect(tag?.querySelector("svg[data-glyph]")).toHaveAttribute("aria-hidden", "true");
  });

  it("uses a different shape for each kind of status", () => {
    const glyphs = new Set(
      CASES.map(([, state]) => {
        const { unmount } = renderHeader(state);
        const glyph = document.querySelector("[data-api-status] svg")?.getAttribute("data-glyph");
        unmount();
        return `${apiStatus(state)}:${glyph}`;
      }),
    );
    const byStatus = new Map([...glyphs].map((g) => g.split(":") as [string, string]));
    expect(byStatus.get("ready")).not.toBe(byStatus.get("no_gemini"));
    expect(byStatus.get("no_gemini")).not.toBe(byStatus.get("unreachable"));
    expect(byStatus.get("checking")).not.toBe(byStatus.get("ready"));
  });
});

describe("Header navigation", () => {
  it("has a labelled nav with Overview and Planner, marking the current page", () => {
    renderHeader({ status: "loading" }, "/plan");
    const nav = screen.getByRole("navigation", { name: "Main" });
    const overview = within(nav).getByRole("link", { name: "Overview" });
    const planner = within(nav).getByRole("link", { name: "Planner" });
    expect(overview).toHaveAttribute("href", "/");
    expect(planner).toHaveAttribute("href", "/plan");
    expect(planner).toHaveAttribute("aria-current", "page");
    expect(overview).not.toHaveAttribute("aria-current");
    expect(planner).toHaveClass("border-ink");
  });

  it("links the wordmark home and contains no heading", () => {
    renderHeader({ status: "loading" });
    expect(screen.getByRole("link", { name: "Spec2Cloud" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Spec2Cloud" });
    // The Brand mark and its wordmark sit inside the home link, named once.
    expect(within(link).getAllByText("Spec2Cloud")).toHaveLength(1);
    expect(within(link).getByText("Spec2Cloud")).toHaveClass("font-sans");
    expect(within(link).getByText("Spec2Cloud")).not.toHaveClass("font-display");
    expect(link.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(link.querySelector("svg")).not.toHaveAttribute("aria-label");
  });

  it("gives every link the minimum target and focus token", () => {
    renderHeader({ status: "loading" });
    for (const link of screen.getAllByRole("link")) {
      expect(link).toHaveClass("min-h-6", "min-w-6", "focus-visible:outline-focus");
    }
  });
});
