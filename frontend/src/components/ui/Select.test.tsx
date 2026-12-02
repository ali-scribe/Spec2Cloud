import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Select } from "./Select";

describe("Select", () => {
  it("is a labelled native select that reports changes", async () => {
    const onChange = vi.fn();
    render(
      <Select
        label="Sort by"
        value="cost"
        onChange={onChange}
        options={[
          { value: "cost", label: "After free tier" },
          { value: "name", label: "Service name" },
        ]}
      />,
    );
    const select = screen.getByRole("combobox", { name: "Sort by" });
    expect(select).toHaveClass("min-h-6", "min-w-6", "focus-visible:outline-focus", "border-control");
    await userEvent.selectOptions(select, "name");
    expect(onChange).toHaveBeenCalledWith("name");
  });
});