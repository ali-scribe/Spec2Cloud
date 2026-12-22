/**
 * Chapter section (redesign-shell-and-cost, Requirement 2): the wrapper's
 * accessible name, stable ids, the level-2 focusable title and the children.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Chapter } from "./Chapter";

describe("Chapter", () => {
  it("renders a labelled section with a stable id and its sheets inside", () => {
    const { container } = render(
      <Chapter id="cost">
        <p>sheet content</p>
      </Chapter>,
    );
    const section = screen.getByRole("region", { name: "Cost" });
    expect(section).toBe(container.firstElementChild);
    expect(section).toHaveAttribute("id", "chapter-cost");
    expect(section).toHaveAttribute("data-chapter", "cost");
    expect(section).toHaveAttribute("aria-labelledby", "chapter-cost-heading");
    expect(section).not.toHaveAttribute("tabindex");
    expect(screen.getByText("sheet content").closest("section")).toBe(section);
  });

  it("its title is a level-2 heading that can take focus with a visible keyboard focus style", () => {
    render(
      <Chapter id="risks">
        <p>risks sheets</p>
      </Chapter>,
    );
    const heading = screen.getByRole("heading", { name: "Risks and assumptions", level: 2 });
    expect(heading).toHaveAttribute("id", "chapter-risks-heading");
    expect(heading).toHaveAttribute("data-chapter-heading");
    expect(heading).toHaveAttribute("tabindex", "-1");
    expect(heading.className).toContain("focus-visible:outline-focus");
    expect(heading.className).not.toContain("outline-none");
  });
});
