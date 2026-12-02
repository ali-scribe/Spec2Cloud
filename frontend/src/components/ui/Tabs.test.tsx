import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { Tabs } from "./Tabs";

type View = "architecture" | "cost" | "risks";

function Harness() {
  const [value, setValue] = useState<View>("architecture");
  return (
    <Tabs
      label="Sample view"
      value={value}
      onChange={setValue}
      items={[
        { value: "architecture", label: "Architecture", content: <p>Architecture panel</p> },
        { value: "cost", label: "Cost", content: <p>Cost panel</p> },
        { value: "risks", label: "Risks", content: <p>Risks panel</p> },
      ]}
    />
  );
}

const tab = (name: string) => screen.getByRole("tab", { name });

describe("Tabs", () => {
  it("links the selected tab to its panel", () => {
    render(<Harness />);
    expect(screen.getByRole("tablist", { name: "Sample view" })).toBeInTheDocument();
    expect(tab("Architecture")).toHaveAttribute("aria-selected", "true");
    expect(tab("Cost")).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("tabpanel", { name: "Architecture" })).toHaveTextContent("Architecture panel");
    expect(tab("Architecture")).toHaveClass("border-ink");
  });

  it("moves with the arrow keys, Home and End, with roving tab index", async () => {
    render(<Harness />);
    tab("Architecture").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(tab("Cost")).toHaveFocus();
    expect(tab("Cost")).toHaveAttribute("aria-selected", "true");
    expect(tab("Cost")).toHaveAttribute("tabindex", "0");
    expect(tab("Architecture")).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Cost panel");
    await userEvent.keyboard("{End}");
    expect(tab("Risks")).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(tab("Architecture")).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(tab("Risks")).toHaveAttribute("aria-selected", "true");
  });

  it("meets the target and focus rules", () => {
    render(<Harness />);
    for (const t of screen.getAllByRole("tab")) {
      expect(t).toHaveClass("min-h-6", "min-w-6", "focus-visible:outline-focus");
    }
  });
});