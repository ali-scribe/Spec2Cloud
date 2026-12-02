import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { SegmentedControl } from "./SegmentedControl";

type View = "composition" | "line" | "free";
const OPTIONS = [
  { value: "composition", label: "Composition" },
  { value: "line", label: "By line" },
  { value: "free", label: "Free vs paid" },
] as const;

function Harness() {
  const [value, setValue] = useState<View>("composition");
  return <SegmentedControl label="Cost view" value={value} options={OPTIONS} onChange={setValue} />;
}

const radio = (name: string) => screen.getByRole("radio", { name });

describe("SegmentedControl", () => {
  it("is a labelled radio group with one checked option in the tab order", () => {
    render(<Harness />);
    expect(screen.getByRole("radiogroup", { name: "Cost view" })).toBeInTheDocument();
    expect(radio("Composition")).toHaveAttribute("aria-checked", "true");
    expect(radio("Composition")).toHaveAttribute("tabindex", "0");
    expect(radio("By line")).toHaveAttribute("tabindex", "-1");
    expect(radio("Composition")).toHaveClass("border-ink", "bg-selected", "font-semibold");
  });

  it("moves and selects with the arrow keys, Home and End", async () => {
    render(<Harness />);
    radio("Composition").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(radio("By line")).toHaveAttribute("aria-checked", "true");
    expect(radio("By line")).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(radio("Free vs paid")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(radio("Composition")).toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard("{ArrowLeft}");
    expect(radio("Free vs paid")).toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard("{Home}");
    expect(radio("Composition")).toHaveFocus();
  });

  it("selects on click and meets the target and focus rules", async () => {
    render(<Harness />);
    await userEvent.click(radio("Free vs paid"));
    expect(radio("Free vs paid")).toHaveAttribute("aria-checked", "true");
    for (const option of screen.getAllByRole("radio")) {
      expect(option).toHaveClass("min-h-6", "min-w-6", "focus-visible:outline-focus");
    }
  });
});