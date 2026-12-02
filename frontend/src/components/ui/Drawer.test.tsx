import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { Drawer } from "./Drawer";

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open detail
      </button>
      <Drawer open={open} onClose={() => setOpen(false)} title="FastAPI backend">
        <button type="button">Show cost in Line items</button>
      </Drawer>
      <button type="button">After</button>
    </>
  );
}

describe("Drawer", () => {
  it("opens with its heading focused and closes with Esc, returning focus", async () => {
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Open detail" });
    await userEvent.click(opener);
    expect(screen.getByRole("dialog", { name: "FastAPI backend" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "FastAPI backend" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });

  it("closes with the close button and returns focus", async () => {
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Open detail" });
    await userEvent.click(opener);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });

  it("does not trap the keyboard", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Open detail" }));
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
  });
});