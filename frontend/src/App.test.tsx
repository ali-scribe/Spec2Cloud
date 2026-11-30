import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { App } from "./App";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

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
});
