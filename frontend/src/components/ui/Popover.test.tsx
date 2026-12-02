import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Popover } from "./Popover";

function renderPopover() {
  render(
    <>
      <Popover label="About the known monthly cost" title="Known monthly cost">
        net_known_pkr: known cost after free allowances, in PKR at the shown rate.
      </Popover>
      <button type="button">Next control</button>
    </>,
  );
  return screen.getByRole("button", { name: "About the known monthly cost" });
}

describe("Popover", () => {
  it("opens a labelled panel and moves focus into it", async () => {
    const opener = renderPopover();
    expect(opener).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(opener);
    const panel = screen.getByRole("dialog", { name: "Known monthly cost" });
    expect(panel).toHaveFocus();
    expect(panel).toHaveTextContent("net_known_pkr");
    expect(opener).toHaveAttribute("aria-expanded", "true");
  });

  it("closes with Esc and returns focus to the opener", async () => {
    const opener = renderPopover();
    await userEvent.click(opener);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });

  it("closes on an outside click", async () => {
    const opener = renderPopover();
    await userEvent.click(opener);
    await userEvent.click(document.body);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("does not trap the keyboard", async () => {
    const opener = renderPopover();
    await userEvent.click(opener);
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Next control" })).toHaveFocus();
  });

  it("the opener meets the target and focus rules", () => {
    const opener = renderPopover();
    expect(opener).toHaveClass("min-h-6", "min-w-6", "focus-visible:outline-focus");
  });
});