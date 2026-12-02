import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Fragment, StrictMode, type ComponentType, type ReactNode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { callOf, mockFetch } from "../../test/fetchMock";
import { healthFixture } from "../../test/fixtures";
import { resetThemeState } from "../../test/matchMedia";
import { AppShell, SKIP_LINK_LABEL } from "./AppShell";

function Page() {
  const location = useLocation();
  return (
    <>
      <h1>Test page</h1>
      <p data-testid="location">{location.pathname + location.hash}</p>
    </>
  );
}

function renderShell(Wrapper: ComponentType<{ children: ReactNode }> = Fragment) {
  return render(
    <Wrapper>
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<Page />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Wrapper>,
  );
}

beforeEach(resetThemeState);
afterEach(resetThemeState);

describe("AppShell", () => {
  it("has the header, nav, main and footer landmarks around the page", async () => {
    mockFetch({ status: 200, body: healthFixture("health-configured") });
    renderShell();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toContainElement(screen.getByRole("heading", { level: 1 }));
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(screen.getAllByRole("status")).toHaveLength(1);
    await screen.findByText("Server ready");
  });

  it("makes the skip link the first stop and moves focus to main without changing the hash", async () => {
    mockFetch({ status: 200, body: healthFixture("health") });
    const user = userEvent.setup();
    renderShell();
    await user.tab();
    const skip = screen.getByRole("link", { name: SKIP_LINK_LABEL });
    expect(skip).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("main")).toHaveFocus();
    expect(screen.getByTestId("location")).toHaveTextContent(/^\/$/);
  });

  it("requests health once and shares it with header and footer", async () => {
    const fetchMock = mockFetch({ status: 200, body: healthFixture("health") });
    renderShell();
    await screen.findByText("Gemini not set up");
    expect(screen.getByRole("contentinfo")).toHaveTextContent("Price list last verified 2026-11-29");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(callOf(fetchMock)[0]).toBe("/api/health");
  });

  // The duplicate request is the development-only StrictMode check
  // (mount, unmount, mount). Production sends one request.
  it("under StrictMode shows the second reply in header and footer", async () => {
    const fetchMock = mockFetch(
      { status: 200, body: healthFixture("health") },
      { status: 200, body: healthFixture("health-configured") },
    );
    renderShell(StrictMode);
    await screen.findByText("Server ready");
    expect(screen.queryByText("Gemini not set up")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(callOf(fetchMock, 0)[1].signal?.aborted).toBe(true);
    expect(callOf(fetchMock, 1)[1].signal?.aborted).toBe(false);
    expect(screen.getByRole("contentinfo")).toHaveTextContent("Price list last verified 2026-11-29");
  });

  it("shows Server unreachable when the request fails", async () => {
    mockFetch(new TypeError("Failed to fetch"));
    renderShell();
    await screen.findByText("Server unreachable");
    expect(screen.getByRole("contentinfo").querySelector("time")).toBeNull();
  });

  it("aborts the health request when the shell unmounts", async () => {
    const fetchMock = mockFetch({ status: 200, body: healthFixture("health") });
    const { unmount } = renderShell();
    const [, init] = callOf(fetchMock);
    unmount();
    await waitFor(() => expect(init.signal?.aborted).toBe(true));
  });
});
