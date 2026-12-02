import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { Dialog } from "./Dialog";

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Clear previous result
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Clear the previous result?">
        <button type="button">Cancel</button>
        <button type="button">Clear</button>
      </Dialog>
    </>
  );
}

describe("Dialog", () => {
  it("opens with its heading focused, keeps Tab inside and closes with Esc", async () => {
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Clear previous result" });
    await userEvent.click(opener);
    expect(screen.getByRole("heading", { name: "Clear the previous result?" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Clear" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("heading", { name: "Clear the previous result?" })).toBeNull();
    expect(opener).toHaveFocus();
  });
});