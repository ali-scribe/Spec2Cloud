import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Disclosure } from "./Disclosure";

describe("Disclosure", () => {
  it("toggles with Enter and Space and sets aria-expanded", async () => {
    render(
      <Disclosure title="Dropped pricing keys" count={2}>
        <p>made_up.key</p>
      </Disclosure>,
    );
    const button = screen.getByRole("button", { name: /Dropped pricing keys/ });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("made_up.key")).not.toBeVisible();
    button.focus();
    await userEvent.keyboard("{Enter}");
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("made_up.key")).toBeVisible();
    await userEvent.keyboard(" ");
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("links the button to its content and shows the count", () => {
    render(
      <Disclosure title="Notes" count={4} defaultOpen>
        <p>note</p>
      </Disclosure>,
    );
    const button = screen.getByRole("button", { name: "Notes 4" });
    const panel = document.getElementById(button.getAttribute("aria-controls") ?? "");
    expect(panel).toHaveTextContent("note");
    expect(button).toHaveClass("min-h-6", "min-w-6", "focus-visible:outline-focus");
  });
});