import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { clientError } from "../../api/errors";
import { HealthContext, type HealthState } from "../../hooks/useHealth";
import { healthFixture } from "../../test/fixtures";
import { FOOTER_ESTIMATE, FOOTER_FREE_TIER, Footer } from "./Footer";

function renderFooter(state: HealthState) {
  return render(
    <HealthContext.Provider value={state}>
      <Footer />
    </HealthContext.Provider>,
  );
}

describe("Footer", () => {
  it("shows both caveats and the price-list date from the health response", () => {
    renderFooter({ status: "ready", health: healthFixture("health") });
    const footer = screen.getByRole("contentinfo");
    expect(footer).toHaveTextContent("Estimates only, not a quote");
    expect(footer).toHaveTextContent("Free tier is not guaranteed");
    expect(footer).toHaveTextContent("Price list last verified 2026-11-29");
    expect(footer.querySelector("time")).toHaveAttribute("dateTime", "2026-11-29");
  });

  it.each<[string, HealthState]>([
    ["loading", { status: "loading" }],
    ["unreachable", { status: "error", error: clientError("client_network") }],
    ["no date sent", { status: "ready", health: { ...healthFixture("health"), pricing_last_verified: null } }],
  ])("shows no date and no digits when %s", (_name, state) => {
    renderFooter(state);
    const footer = screen.getByRole("contentinfo");
    expect(footer).toHaveTextContent(FOOTER_ESTIMATE);
    expect(footer).toHaveTextContent(FOOTER_FREE_TIER);
    expect(footer.querySelector("time")).toBeNull();
    expect(footer.textContent).not.toMatch(/\d/);
  });
});
