import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { Slider, USERS_INPUT_ERROR } from "./Slider";

function Harness({ start = 20_000, onCommit = vi.fn() }: { start?: number; onCommit?: (n: number) => void }) {
  const [value, setValue] = useState(start);
  return <Slider label="Monthly users" value={value} onChange={setValue} onCommit={onCommit} />;
}

const slider = () => screen.getByRole("slider", { name: "Monthly users" });
const numberField = () => screen.getByRole("spinbutton", { name: "Or type a number of users" });

describe("Slider", () => {
  it("reads its value as words and shows the four tick labels", () => {
    render(<Harness />);
    expect(slider()).toHaveAttribute("aria-valuetext", "20,000 users");
    expect(screen.getByRole("list", { name: "Scale" })).toHaveTextContent("1005,00050,000100,000");
  });

  it.each([
    ["{ArrowRight}", 20_100],
    ["{ArrowUp}", 20_100],
    ["{ArrowLeft}", 19_900],
    ["{ArrowDown}", 19_900],
    ["{PageUp}", 25_000],
    ["{PageDown}", 15_000],
    ["{Home}", 100],
    ["{End}", 100_000],
  ])("%s moves to %i", async (key, expected) => {
    render(<Harness />);
    slider().focus();
    await userEvent.keyboard(key);
    expect(slider()).toHaveValue(String(expected));
    expect(numberField()).toHaveValue(expected);
  });

  it("never leaves 100 to 100,000", async () => {
    render(<Harness start={100_000} />);
    slider().focus();
    await userEvent.keyboard("{PageUp}");
    expect(slider()).toHaveValue("100000");
  });

  it("fires the commit callback on release", () => {
    const onCommit = vi.fn();
    render(<Harness onCommit={onCommit} />);
    fireEvent.pointerUp(slider());
    expect(onCommit).toHaveBeenCalledWith(20_000);
  });

  it("commits a typed value on Enter", async () => {
    const onCommit = vi.fn();
    render(<Harness onCommit={onCommit} />);
    await userEvent.clear(numberField());
    await userEvent.type(numberField(), "50000{Enter}");
    expect(onCommit).toHaveBeenCalledWith(50_000);
    expect(slider()).toHaveValue("50000");
  });

  it("shows an inline error for an invalid typed value and does not commit", async () => {
    const onCommit = vi.fn();
    render(<Harness onCommit={onCommit} />);
    await userEvent.clear(numberField());
    await userEvent.type(numberField(), "150{Enter}");
    expect(onCommit).not.toHaveBeenCalled();
    expect(numberField()).toHaveAttribute("aria-invalid", "true");
    expect(numberField()).toHaveAccessibleDescription(USERS_INPUT_ERROR);
  });

  it("shows the error when the field is left with an invalid value, without committing", async () => {
    const onCommit = vi.fn();
    render(<Harness onCommit={onCommit} />);
    await userEvent.clear(numberField());
    await userEvent.type(numberField(), "150");
    expect(numberField()).not.toHaveAttribute("aria-invalid");
    await userEvent.tab();
    expect(numberField()).toHaveAttribute("aria-invalid", "true");
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("reports whether the typed value is usable", async () => {
    const onValidityChange = vi.fn();
    function WithValidity() {
      const [value, setValue] = useState(5_000);
      return (
        <Slider label="Monthly users" value={value} onChange={setValue} onCommit={vi.fn()} onValidityChange={onValidityChange} />
      );
    }
    render(<WithValidity />);
    expect(onValidityChange).toHaveBeenLastCalledWith(true);
    await userEvent.clear(numberField());
    expect(onValidityChange).toHaveBeenLastCalledWith(false);
    await userEvent.type(numberField(), "2500");
    expect(onValidityChange).toHaveBeenLastCalledWith(true);
    await userEvent.type(numberField(), "1");
    expect(onValidityChange).toHaveBeenLastCalledWith(false);
    slider().focus();
    await userEvent.keyboard("{Home}");
    expect(onValidityChange).toHaveBeenLastCalledWith(true);
  });

  it("meets the target and focus rules", () => {
    render(<Harness />);
    for (const control of [slider(), numberField()]) {
      expect(control).toHaveClass("min-h-6", "min-w-6", "focus-visible:outline-focus");
    }
  });
});