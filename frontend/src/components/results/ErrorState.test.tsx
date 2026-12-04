import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ApiError, CLIENT_ERROR_MESSAGES, type ClientErrorKind } from "../../api";
import { clientError } from "../../api/errors";
import { errorView } from "../../lib/errors";
import { capturedReply } from "../../test/fixtures";
import { CLEAR_PREVIOUS_LABEL, ErrorState } from "./ErrorState";

const BACKEND_FIXTURES: [string, string][] = [
  ["input", "error-422-input-short"],
  ["missing_key", "error-503-missing-key"],
  ["invalid_key", "error-502-invalid-key"],
  ["quota", "error-429-quota"],
  ["model_unavailable", "error-503-model-unavailable"],
  ["network", "error-502-network"],
  ["bad_output", "error-502-bad-output"],
  ["api_error", "error-502-api-error"],
  ["rate_limited", "error-429-rate-limited"],
  ["payload_too_large", "error-413-payload-too-large"],
];

function backendError(fixture: string): ApiError {
  const reply = capturedReply(fixture);
  const body = reply.body as { error: { kind: string; message: string; details: never[] } };
  const retry = Number(reply.headers["retry-after"]);
  return new ApiError({
    kind: body.error.kind,
    message: body.error.message,
    details: body.error.details,
    status: reply.status,
    retryAfter: Number.isFinite(retry) ? retry : null,
    fromBackend: true,
  });
}

function renderState(error: ApiError, stale = false, waiting = false) {
  const onAction = vi.fn();
  const onClearPrevious = vi.fn();
  render(
    <ErrorState view={errorView(error)} stale={stale} waiting={waiting} onAction={onAction} onClearPrevious={onClearPrevious} />,
  );
  return { onAction, onClearPrevious };
}

describe("ErrorState", () => {
  it.each(BACKEND_FIXTURES)("%s shows the backend message", (kind, fixture) => {
    const error = backendError(fixture);
    expect(error.kind).toBe(kind);
    renderState(error);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(error.message);
    expect(alert.textContent).not.toMatch(/Traceback|at \w+ \(|stack/i);
  });

  it.each<ClientErrorKind>(["client_network", "backend_unavailable", "invalid_response", "unexpected"])(
    "%s shows the fixed client text",
    (kind) => {
      renderState(clientError(kind));
      expect(screen.getByRole("alert")).toHaveTextContent(CLIENT_ERROR_MESSAGES[kind]);
    },
  );

  it.each(["missing_key", "invalid_key", "quota", "model_unavailable"])("%s offers Load an offline sample", (kind) => {
    const fixture = BACKEND_FIXTURES.find(([k]) => k === kind)?.[1] ?? "";
    renderState(backendError(fixture));
    expect(within(screen.getByRole("alert")).getByRole("button", { name: "Load an offline sample" })).toBeInTheDocument();
  });

  it("shows the Retry-After seconds and keeps the retry off while waiting", () => {
    renderState(backendError("error-429-rate-limited"), false, true);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("You can try again in 60 seconds.");
    expect(within(alert).getByRole("button", { name: "Try again" })).toBeDisabled();
  });

  it("moves focus to the heading when there is no previous result", () => {
    renderState(clientError("client_network"));
    expect(screen.getByRole("heading", { name: "Cannot reach the server" })).toHaveFocus();
  });

  it("with a previous result offers Clear previous result and Load an offline sample, without stealing focus", async () => {
    const user = userEvent.setup();
    const { onClearPrevious, onAction } = renderState(clientError("client_network"), true);
    expect(screen.getByRole("heading", { name: "Cannot reach the server" })).not.toHaveFocus();
    await user.click(screen.getByRole("button", { name: CLEAR_PREVIOUS_LABEL }));
    expect(onClearPrevious).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Load an offline sample" }));
    expect(onAction).toHaveBeenCalledWith("load_sample");
  });

  it("shows nothing for a cancelled request", () => {
    const { container } = render(
      <ErrorState
        view={errorView(clientError("aborted"))}
        stale={false}
        waiting={false}
        onAction={vi.fn()}
        onClearPrevious={vi.fn()}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
