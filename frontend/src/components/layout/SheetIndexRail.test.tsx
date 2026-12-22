import { act, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ResultsWorkspace } from "../results/ResultsWorkspace";
import { SHEETS, sheetDomId, sheetStatuses } from "../results/sheets";
import { buildAuditView } from "../../lib/audit";
import { auditFixture } from "../../test/fixtures";
import { RAIL_QUERY, SheetIndexRail } from "./SheetIndexRail";

type ObserverCallback = (entries: { target: Element; isIntersecting: boolean }[]) => void;
let observerCallback: ObserverCallback | null = null;

function mockWidth(wide: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((media: string) => ({
      media,
      matches: media === RAIL_QUERY && wide,
      addEventListener: () => {},
      removeEventListener: () => {},
    })),
  );
}

beforeEach(() => {
  observerCallback = null;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(cb: ObserverCallback) {
        observerCallback = cb;
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

function renderWithSheets() {
  const result = auditFixture("audit-preset-lahore-food-rescue");
  const statuses = sheetStatuses(buildAuditView(result));
  render(
    <>
      <ResultsWorkspace result={result} revision={1} priceListDate={null} />
      <SheetIndexRail statuses={statuses} />
    </>,
  );
  return statuses;
}

describe("SheetIndexRail", () => {
  it("at 1440 px lists S-01 to S-06 with status words and marks the current sheet", () => {
    mockWidth(true);
    const statuses = renderWithSheets();
    const nav = screen.getByRole("navigation", { name: "Result sheets" });
    const links = within(nav).getAllByRole("link");
    expect(links).toHaveLength(6);
    for (const [i, sheet] of SHEETS.entries()) {
      expect(links[i]).toHaveTextContent(`${sheet.id} ${sheet.name}, ${statuses[sheet.id]}`);
      expect(links[i]).toHaveAttribute("href", `#${sheetDomId(sheet.id)}`);
    }
    expect(nav.querySelector('[aria-current="true"]')).toHaveTextContent("S-01");

    act(() =>
      observerCallback?.([
        { target: document.getElementById(sheetDomId("S-01")) as Element, isIntersecting: false },
        { target: document.getElementById(sheetDomId("S-04")) as Element, isIntersecting: true },
      ]),
    );
    expect(nav.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
    expect(nav.querySelector('[aria-current="true"]')).toHaveTextContent("S-04");
  });

  it("is not rendered below 1440 px", () => {
    mockWidth(false);
    renderWithSheets();
    expect(screen.queryByRole("navigation", { name: "Result sheets" })).toBeNull();
  });

  it("is not rendered where matchMedia is missing", () => {
    vi.stubGlobal("matchMedia", undefined);
    renderWithSheets();
    expect(screen.queryByRole("navigation", { name: "Result sheets" })).toBeNull();
  });

  it("sheets sit inside their chapter sections (scroll margins come from the stylesheet height property)", () => {
    mockWidth(true);
    renderWithSheets();
    for (const sheet of SHEETS) {
      const element = document.getElementById(sheetDomId(sheet.id));
      expect(element).not.toBeNull();
      expect(element?.closest("section[data-chapter]")).not.toBeNull();
    }
  });
});
