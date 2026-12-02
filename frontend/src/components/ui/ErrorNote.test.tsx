import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ApiError, clientError } from "../../api/errors";
import { errorView } from "../../lib/errors";
import { ErrorNote } from "./ErrorNote";

const quota = errorView(
  new ApiError({ kind: "quota", message: "Gemini quota reached.", status: 429, fromBackend: true }),
);
const limited = errorView(
  new ApiError({ kind: "rate_limited", message: "Too many requests.", status: 429, retryAfter: 42, fromBackend: true }),
);

describe("ErrorNote", () => {
  it("shows the title, message and recovery actions with a 2 px danger rule", async () => {
    const onAction = vi.fn();
    const { container } = render(<ErrorNote view={quota} onAction={onAction} />);
    expect(screen.getByRole("heading", { name: "Gemini quota reached" })).toBeInTheDocument();
    expect(screen.getByText("Gemini quota reached.")).toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass("border-l-2", "border-danger");
    await userEvent.click(screen.getByRole("button", { name: "Load an offline sample" }));
    expect(onAction).toHaveBeenCalledWith("load_sample");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("uses role alert only after a user action", () => {
    const { rerender } = render(<ErrorNote view={quota} onAction={() => undefined} />);
    expect(screen.queryByRole("alert")).toBeNull();
    rerender(<ErrorNote view={quota} onAction={() => undefined} afterUserAction />);
    expect(screen.getByRole("alert")).toHaveTextContent("Gemini quota reached.");
  });

  it("can move focus to its heading", () => {
    render(<ErrorNote view={quota} onAction={() => undefined} focusOnMount />);
    expect(screen.getByRole("heading", { name: "Gemini quota reached" })).toHaveFocus();
  });

  it("states the Retry-After seconds and can hold the retry while waiting", () => {
    render(<ErrorNote view={limited} onAction={() => undefined} waiting />);
    expect(screen.getByText(/You can try again in/)).toHaveTextContent("You can try again in 42 seconds.");
    expect(screen.getByRole("button", { name: "Try again" })).toBeDisabled();
  });

  it("renders nothing for a cancelled request", () => {
    const { container } = render(<ErrorNote view={errorView(clientError("aborted"))} onAction={() => undefined} />);
    expect(container).toBeEmptyDOMElement();
  });
});