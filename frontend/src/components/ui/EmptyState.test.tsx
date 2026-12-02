import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Button } from "./Button";
import { EmptyState } from "./EmptyState";

describe("EmptyState", () => {
  it("shows one sentence and one action, with no digits", () => {
    const { container } = render(
      <EmptyState
        message="Pick an offline sample or describe your app, then Generate."
        action={<Button>Load an offline sample</Button>}
      />,
    );
    expect(container.textContent).not.toMatch(/\d/);
    expect(screen.getByRole("button", { name: "Load an offline sample" })).toBeInTheDocument();
  });

  it("reports a message with a number in development", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<EmptyState message="Rs. 0 so far" />);
    expect(error).toHaveBeenCalledOnce();
  });
});