import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { App } from "./App";
import { mockApi } from "./test/fetchMock";
import { capturedReply, healthFixture } from "./test/fixtures";
import { resetThemeState } from "./test/matchMedia";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  resetThemeState();
  mockApi({
    "GET /api/health": { status: 200, body: healthFixture("health") },
    "GET /api/presets": capturedReply("presets"),
  });
});
afterEach(resetThemeState);

describe("App routes", () => {
  it("renders the landing page at /", () => {
    renderAt("/");
    expect(screen.getByRole("heading", { level: 1, name: "Spec2Cloud" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveTextContent("estimated monthly bill in PKR");
  });

  it("renders the planner at /plan", () => {
    renderAt("/plan");
    expect(screen.getByRole("heading", { level: 1, name: "Planner" })).toBeInTheDocument();
  });

  it("renders the not-found page for unknown paths, with a link home", () => {
    renderAt("/does-not-exist");
    expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /home page/i })).toHaveAttribute("href", "/");
  });

  it("shows no numbers on the landing page (no invented prices or statistics)", () => {
    renderAt("/");
    // The product name contains a "2"; any other digit would be a number on the page.
    const text = (screen.getByRole("main").textContent ?? "").replaceAll("Spec2Cloud", "");
    expect(text).not.toMatch(/\d/);
  });

  it.each(["/", "/plan", "/does-not-exist"])("%s has one h1, inside main, within the shell", async (path) => {
    renderAt(path);
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(screen.getByRole("main")).toContainElement(headings[0] ?? null);
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    await screen.findByText("Gemini not set up");
  });

  it("writes nothing to storage or cookies on load", async () => {
    renderAt("/plan");
    await screen.findByText("Gemini not set up");
    expect(window.localStorage).toHaveLength(0);
    expect(window.sessionStorage).toHaveLength(0);
    expect(document.cookie).toBe("");
  });
});
