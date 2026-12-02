import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { Field } from "./Field";

function Controlled(props: { error?: string; multiline?: boolean }) {
  const [value, setValue] = useState("");
  return (
    <Field
      label="Describe your app"
      value={value}
      onChange={setValue}
      hint="15 to 4,000 characters."
      countMax={4000}
      {...props}
    />
  );
}

describe("Field", () => {
  it("labels the input and links the hint and the count", () => {
    render(<Controlled />);
    const input = screen.getByLabelText("Describe your app");
    expect(input).toHaveAccessibleDescription("15 to 4,000 characters. 0 / 4,000");
    expect(input).toHaveClass("min-h-6", "min-w-6", "focus-visible:outline-focus", "border-control");
  });

  it("updates the count as the user types", async () => {
    render(<Controlled multiline />);
    const textarea = screen.getByLabelText("Describe your app");
    expect(textarea.tagName).toBe("TEXTAREA");
    await userEvent.type(textarea, "A food rescue app");
    expect(screen.getByText("17 / 4,000")).toBeInTheDocument();
  });

  it("links the error with aria-describedby and marks the field invalid", () => {
    render(<Controlled error="Describe your app in at least 15 characters." />);
    const input = screen.getByLabelText("Describe your app");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription(
      "15 to 4,000 characters. Describe your app in at least 15 characters. 0 / 4,000",
    );
    expect(input).toHaveClass("border-danger");
  });

  it("can be disabled", () => {
    render(<Field label="Name" value="" onChange={() => undefined} disabled />);
    expect(screen.getByLabelText("Name")).toBeDisabled();
  });
});