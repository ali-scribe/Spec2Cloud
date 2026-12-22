import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { NO_PRICED_LINES } from "../../lib/componentCosts";
import { formatUsd } from "../../lib/format";
import { auditFixture } from "../../test/fixtures";
import { CATEGORY_SHAPE, CATEGORY_WORD } from "../ui/CategoryMarker";
import { SHOW_COST_LABEL } from "./ComponentDetailPanel";
import { ComponentList, SMALL_SCREEN_QUERY } from "./ComponentList";
import { SheetArchitecture } from "./SheetArchitecture";

function mockSmall(small: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((media: string) => ({ media, matches: media === SMALL_SCREEN_QUERY && small, addEventListener() {}, removeEventListener() {} })),
  );
}
afterEach(() => vi.unstubAllGlobals());

const CARPOOL = () => auditFixture("audit-preset-campus-carpool-fyp");

function renderList(onShowCost?: (s: string) => void) {
  const audit = CARPOOL();
  render(<ComponentList components={audit.audit.components} lines={audit.costs.summary.lines} steps={audit.audit.free_tier_path} onShowCost={onShowCost} />);
  return audit;
}

describe("ComponentList", () => {
  it("shows each component with its category word and marker shape, name, cloud service and purpose", () => {
    const audit = renderList();
    const rows = [...document.querySelectorAll<HTMLButtonElement>("[data-component]")];
    expect(rows).toHaveLength(audit.audit.components.length);
    for (const [i, c] of audit.audit.components.entries()) {
      const row = rows[i] as HTMLElement;
      expect(row).toHaveTextContent(CATEGORY_WORD[c.category]);
      expect(row.querySelector("svg")).toHaveAttribute("data-shape", CATEGORY_SHAPE[c.category]);
      expect(row).toHaveTextContent(c.name);
      expect(row).toHaveTextContent(c.cloud_service);
      expect(row).toHaveTextContent(c.purpose);
    }
  });

  it("selecting a component shows exactly its matching lines with API amounts", async () => {
    const user = userEvent.setup();
    const audit = renderList();
    const index = audit.audit.components.findIndex((c) => c.cloud_service === "Cloud Run");
    const row = document.querySelector(`[data-component="${index}"]`) as HTMLButtonElement;
    row.focus();
    await user.keyboard("{Enter}");
    expect(row).toHaveAttribute("aria-pressed", "true");
    expect(row).toHaveClass("bg-selected", "border-ink");
    const detail = document.querySelector("[data-component-detail]") as HTMLElement;
    expect(detail).toHaveTextContent("Cost lines for Cloud Run");
    const expected = audit.costs.summary.lines.filter((l) => l.service_name === "Cloud Run");
    expect(within(detail).getAllByRole("listitem")).toHaveLength(expected.length);
    for (const line of expected) expect(detail).toHaveTextContent(formatUsd(line.net_cost_usd));
  });

  it("a component without matching lines says so", async () => {
    const user = userEvent.setup();
    const audit = renderList();
    const index = audit.audit.components.findIndex((c) => c.cloud_service.startsWith("Firebase Hosting"));
    await user.click(document.querySelector(`[data-component="${index}"]`) as Element);
    expect(screen.getByText(NO_PRICED_LINES)).toBeInTheDocument();
  });

  it("hover and focus show a tooltip with the name and category", () => {
    const audit = renderList();
    const row = document.querySelector('[data-component="0"]') as HTMLButtonElement;
    act(() => row.focus());
    const first = audit.audit.components[0];
    const tip = document.querySelector('[role="tooltip"][data-open="true"]');
    expect(tip).toHaveTextContent(`${first?.name} \u00b7 ${CATEGORY_WORD[first?.category ?? "other"]}`);
  });

  it("renders Show cost in Line items only when the callback is given, and calls it with the service", async () => {
    const user = userEvent.setup();
    const onShowCost = vi.fn();
    const audit = renderList(onShowCost);
    const index = audit.audit.components.findIndex((c) => c.cloud_service === "Cloud Run");
    await user.click(document.querySelector(`[data-component="${index}"]`) as Element);
    await user.click(screen.getByRole("button", { name: SHOW_COST_LABEL }));
    expect(onShowCost).toHaveBeenCalledWith("Cloud Run");
  });

  it("has no Show cost button without the callback (wired in task 14.2)", async () => {
    const user = userEvent.setup();
    renderList();
    await user.click(document.querySelector('[data-component="0"]') as Element);
    expect(screen.queryByRole("button", { name: SHOW_COST_LABEL })).toBeNull();
  });

  it("below 768 px the detail opens in a Drawer that Esc closes", async () => {
    mockSmall(true);
    const user = userEvent.setup();
    const audit = renderList();
    await user.click(document.querySelector('[data-component="0"]') as Element);
    const drawer = screen.getByRole("dialog", { name: audit.audit.components[0]?.name });
    expect(drawer).toContainElement(document.querySelector("[data-component-detail]") as HTMLElement);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("headings step down one level inside the sheet: list title 4, detail title 4, detail sections 5", async () => {
    const user = userEvent.setup();
    const audit = renderList();
    expect(screen.getByRole("heading", { name: "Components", level: 4 })).toBeInTheDocument();
    const index = audit.audit.components.findIndex((c) => c.cloud_service === "Cloud Run");
    await user.click(document.querySelector('[data-component="' + index + '"]') as Element);
    const detail = document.querySelector("[data-component-detail]") as HTMLElement;
    const name = audit.audit.components[index]?.name ?? "";
    expect(within(detail).getByRole("heading", { name, level: 4 })).toBeInTheDocument();
    expect(within(detail).getAllByRole("heading", { level: 5 }).map((h) => h.textContent)).toEqual([
      "Cost lines for Cloud Run",
      "Free path for Cloud Run",
    ]);
  });
});

describe("S-03 layout", () => {
  it("puts diagram and components side by side from 1024 px, components first below 768 px, connections in an open disclosure", () => {
    const audit = CARPOOL();
    render(
      <SheetArchitecture
        summary=""
        components={audit.audit.components}
        diagram={audit.diagram}
        notices={audit.notices}
        lines={audit.costs.summary.lines}
        steps={audit.audit.free_tier_path}
      />,
    );
    const grid = document.querySelector("[data-diagram-column]")?.parentElement;
    expect(grid).toHaveClass("lg:grid", "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]");
    expect(document.querySelector("[data-component-column]")).toHaveClass("max-md:order-first");
    const toggle = screen.getByRole("button", { name: `Connections ${audit.diagram.text.length}` });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const list = document.querySelector("[data-connection-list]") as HTMLElement;
    expect([...list.querySelectorAll("li")].map((li) => li.textContent)).toEqual(audit.diagram.text);
    expect(screen.getByRole("group", { name: "Architecture diagram" })).toHaveAttribute("aria-describedby", list.id);
  });
});
