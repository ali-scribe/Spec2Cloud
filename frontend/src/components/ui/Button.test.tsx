import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button } from "./Button";
import { TextButton } from "./TextButton";

describe("Button", () => {
  it("is a button that fires onClick and meets the target and focus rules", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Generate plan</Button>);
    const button = screen.getByRole("button", { name: "Generate plan" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveClass("min-h-6", "min-w-6", "h-11", "md:h-10", "focus-visible:outline-focus");
    expect(button).toHaveClass("bg-ink", "text-on-ink", "rounded-control");
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("activates with Enter and Space from the keyboard", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);
    screen.getByRole("button").focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("secondary is outlined in the control colour", () => {
    render(<Button variant="secondary">Cancel</Button>);
    expect(screen.getByRole("button")).toHaveClass("border", "border-control");
  });

  it("loading shows its label, sets aria-busy and cannot be used", async () => {
    const onClick = vi.fn();
    render(
      <Button loading loadingLabel="Generating..." onClick={onClick}>
        Generate plan
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Generating..." });
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("a disabled button shows its reason as text and links it", () => {
    render(
      <Button disabled disabledReason="Gemini is not set up on the server.">
        Generate plan
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Generate plan" });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription("Gemini is not set up on the server.");
    expect(screen.getByText("Gemini is not set up on the server.")).toBeVisible();
  });

  it("press feedback is turned off under reduced motion", () => {
    render(<Button>Go</Button>);
    expect(screen.getByRole("button")).toHaveClass("active:scale-[0.98]", "motion-reduce:active:scale-100");
  });
});

describe("TextButton", () => {
  it("is an ink text button with an underline on hover and focus", async () => {
    const onClick = vi.fn();
    render(<TextButton onClick={onClick}>Clear previous result</TextButton>);
    const button = screen.getByRole("button", { name: "Clear previous result" });
    expect(button).toHaveClass("text-ink", "hover:underline", "focus-visible:underline", "min-h-6", "min-w-6");
    expect(button).toHaveClass("focus-visible:outline-focus");
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });
});