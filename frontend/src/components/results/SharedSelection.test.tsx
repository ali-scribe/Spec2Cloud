/**
 * Task 14.2: the design.md shared-selection matrix across S-01 (bar), S-02
 * (table), S-03 (components and explorer), with the URL hash and scrolling.
 */
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuditResponse, CostResult } from "../../api";
import { auditFixture, costFixture } from "../../test/fixtures";
import { LiveRegionProvider } from "../layout/LiveRegion";
import { SHOW_COST_LABEL } from "./ComponentDetailPanel";
import { SHOW_IN_TABLE_LABEL } from "./CompositionBar";
import { ResultsWorkspace } from "./ResultsWorkspace";
import { SHOW_ALL_LINES, serviceFilterText } from "./SheetLineItems";

const CARPOOL = auditFixture("audit-preset-campus-carpool-fyp");
const SERVICE = "Cloud Run";
const RUN_KEYS = CARPOOL.costs.summary.lines.filter((l) => l.service_name === SERVICE).map((l) => l.pricing_key);
const RUN_INDEX = CARPOOL.audit.components.findIndex((c) => c.cloud_service === SERVICE);
const HOSTING_INDEX = CARPOOL.audit.components.findIndex((c) => c.cloud_service.startsWith("Firebase Hosting"));
const FIRESTORE_INDEX = CARPOOL.audit.components.findIndex((c) => c.cloud_service === "Firestore");
const READS = "firestore.reads";

let scroll: ReturnType<typeof vi.fn<(arg?: boolean | ScrollIntoViewOptions) => void>>;
let push: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  window.history.replaceState(null, "", "/plan");
  scroll = vi.fn<(arg?: boolean | ScrollIntoViewOptions) => void>();
  Element.prototype.scrollIntoView = scroll;
  push = vi.spyOn(window.history, "pushState");
});
afterEach(() => {
  expect(push).not.toHaveBeenCalled();
  push.mockRestore();
});

function workspace(result: AuditResponse, extra: { costs?: CostResult; restoreSelection?: boolean } = {}) {
  return (
    <LiveRegionProvider>
      <ResultsWorkspace result={result} revision={1} priceListDate={null} {...extra} />
    </LiveRegionProvider>
  );
}

const highlightedRows = () => [...document.querySelectorAll<HTMLElement>("#sheet-s-02 tbody tr[data-highlighted]")].map((r) => r.id);
const visibleRows = () => [...document.querySelectorAll<HTMLElement>('#sheet-s-02 tbody tr[id^="line-"]')].map((r) => r.id);
const pressedSegments = () =>
  [...new Set([...document.querySelectorAll<HTMLElement>('[data-segment][aria-pressed="true"]')].map((s) => s.dataset.segment))].sort();
const linkedComponents = () => [...document.querySelectorAll<HTMLElement>("[data-component][data-linked]")].map((c) => Number(c.dataset.component));
const openComponent = () => document.querySelector<HTMLElement>('[data-component][aria-pressed="true"]')?.dataset.component ?? null;
const selectedNodes = () => document.querySelectorAll('[data-explorer] [data-node][aria-pressed="true"], [data-node-detail]').length;
const rowId = (key: string) => `line-${key}`;
const segment = (key: string) => document.querySelector<HTMLElement>(`[data-segment="${key}"]`) as HTMLElement;
const component = (index: number) => document.querySelector<HTMLElement>(`[data-component="${index}"]`) as HTMLElement;

describe("shared selection matrix", () => {
  it("fixture facts the matrix relies on", () => {
    expect(RUN_KEYS.length).toBeGreaterThan(1);
    expect(RUN_INDEX).toBeGreaterThanOrEqual(0);
    expect(HOSTING_INDEX).toBeGreaterThanOrEqual(0);
    expect(FIRESTORE_INDEX).toBeGreaterThanOrEqual(0);
  });

  it("line: outlines its segment, highlights its row, links the matching component, leaves the explorer, no scroll", async () => {
    const user = userEvent.setup();
    render(workspace(CARPOOL));
    const key = RUN_KEYS[0] as string;
    await user.click(segment(key));
    expect(pressedSegments()).toEqual([key]);
    expect(highlightedRows()).toEqual([rowId(key)]);
    expect(linkedComponents()).toEqual([RUN_INDEX]);
    expect(openComponent()).toBeNull();
    expect(selectedNodes()).toBe(0);
    expect(window.location.hash).toBe(`#select=line:${encodeURIComponent(key)}`);
    expect(scroll).not.toHaveBeenCalled();
    expect(visibleRows().length).toBe(CARPOOL.costs.summary.lines.length);
  });

  it("component: outlines its service's segments, highlights its rows and opens its detail", async () => {
    const user = userEvent.setup();
    render(workspace(CARPOOL));
    await user.click(component(FIRESTORE_INDEX));
    const keys = CARPOOL.costs.summary.lines.filter((l) => l.service_name === "Firestore").map((l) => l.pricing_key);
    expect(highlightedRows()).toEqual(visibleRows().filter((id) => keys.map(rowId).includes(id)));
    expect(highlightedRows().length).toBe(keys.length);
    const drawn = keys.filter((k) => segment(k) !== null);
    expect(pressedSegments()).toEqual([...drawn].sort());
    expect(openComponent()).toBe(String(FIRESTORE_INDEX));
    expect(screen.getByText("Cost lines for Firestore")).toBeVisible();
    expect(window.location.hash).toBe(`#select=component:${FIRESTORE_INDEX}`);
    expect(scroll).not.toHaveBeenCalled();
  });

  it("a component with no priced lines stays unassociated", async () => {
    const user = userEvent.setup();
    render(workspace(CARPOOL));
    await user.click(component(HOSTING_INDEX));
    expect(screen.getByText("No priced lines for this service")).toBeVisible();
    expect(highlightedRows()).toEqual([]);
    expect(pressedSegments()).toEqual([]);
    expect(screen.queryByRole("button", { name: SHOW_COST_LABEL })).toBeNull();
  });

  it("service (Show cost in Line items): filters S-02 exactly, highlights and focuses its rows, opens the only match, keeps the URL clean", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/plan#select=line:firestore.reads");
    render(workspace(CARPOOL, { restoreSelection: true }));
    await user.click(component(RUN_INDEX));
    await user.click(screen.getByRole("button", { name: SHOW_COST_LABEL }));
    expect(screen.getByText(serviceFilterText(SERVICE))).toBeVisible();
    expect(visibleRows().sort()).toEqual(RUN_KEYS.map(rowId).sort());
    expect(highlightedRows().sort()).toEqual(RUN_KEYS.map(rowId).sort());
    expect(pressedSegments()).toEqual(RUN_KEYS.filter((k) => segment(k) !== null).sort());
    expect(openComponent()).toBe(String(RUN_INDEX));
    expect(window.location.hash).toBe("");
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(document.activeElement?.id).toBe(visibleRows()[0]);

    await user.click(screen.getByRole("button", { name: SHOW_ALL_LINES }));
    expect(screen.queryByText(serviceFilterText(SERVICE))).toBeNull();
    expect(visibleRows().length).toBe(CARPOOL.costs.summary.lines.length);
    expect(highlightedRows().sort()).toEqual(RUN_KEYS.map(rowId).sort());
  });

  it("below 768 px Show cost closes the component Drawer and moves focus to the S-02 rows", async () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: true,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    try {
      const user = userEvent.setup();
      render(workspace(CARPOOL));
      await user.click(component(RUN_INDEX));
      const drawer = screen.getByRole("dialog");
      await user.click(within(drawer).getByRole("button", { name: SHOW_COST_LABEL }));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(RUN_KEYS.map(rowId)).toContain(document.activeElement?.id);
      expect(highlightedRows().sort()).toEqual(RUN_KEYS.map(rowId).sort());
    } finally {
      window.matchMedia = original;
    }
  });

  it("node: highlights only in the explorer and leaves every cost view unchanged", async () => {
    const user = userEvent.setup();
    render(workspace(CARPOOL));
    const before = { rows: visibleRows(), segments: pressedSegments() };
    const node = document.querySelector<SVGGElement>('[data-explorer] [role="button"][data-node]') as SVGGElement;
    await user.click(node);
    expect(document.querySelector("[data-node-detail]")).not.toBeNull();
    expect(highlightedRows()).toEqual([]);
    expect(pressedSegments()).toEqual(before.segments);
    expect(visibleRows()).toEqual(before.rows);
    expect(linkedComponents()).toEqual([]);
    expect(openComponent()).toBeNull();
    expect(window.location.hash).toBe(`#select=node:${node.dataset.node}`);
    // Selecting a line replaces the node: one Selection.
    await user.click(segment(READS));
    expect(document.querySelector("[data-node-detail]")).toBeNull();
  });

  it("Show in table moves focus to the row, resets a hiding status filter and is the only thing that scrolls", async () => {
    const user = userEvent.setup();
    render(workspace(CARPOOL));
    const key = RUN_KEYS[0] as string;
    const s02 = document.getElementById("sheet-s-02") as HTMLElement;
    const status = CARPOOL.costs.summary.lines.find((l) => l.pricing_key === key)?.status;
    await user.click(within(s02).getByRole("radio", { name: status === "paid" ? /^Not priced/ : /^Paid/ }));
    expect(visibleRows()).not.toContain(rowId(key));
    await user.click(segment(key));
    expect(scroll).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: SHOW_IN_TABLE_LABEL }));
    expect(visibleRows()).toContain(rowId(key));
    expect(document.activeElement?.id).toBe(rowId(key));
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it("sorting reorders rows and the highlight follows its row", async () => {
    const user = userEvent.setup();
    render(workspace(CARPOOL));
    await user.click(segment(READS));
    const before = visibleRows();
    await user.click(within(document.getElementById("sheet-s-02") as HTMLElement).getByRole("button", { name: /Service and item/ }));
    await user.click(within(document.getElementById("sheet-s-02") as HTMLElement).getByRole("button", { name: /Service and item/ }));
    expect(visibleRows()).not.toEqual(before);
    expect(highlightedRows()).toEqual([rowId(READS)]);
  });

  it("Esc clears the Selection and the hash", async () => {
    const user = userEvent.setup();
    render(workspace(CARPOOL));
    await user.click(segment(READS));
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(highlightedRows()).toEqual([]);
    expect(pressedSegments()).toEqual([]);
    expect(window.location.hash).toBe("");
  });

  it("Esc on a selected explorer node clears only the node; a line selection survives a click on empty canvas", async () => {
    const user = userEvent.setup();
    render(workspace(CARPOOL));
    await user.click(segment(READS));
    await user.click(document.querySelector("[data-canvas]") as Element);
    expect(highlightedRows()).toEqual([rowId(READS)]);
    const node = document.querySelector<SVGGElement>('[data-explorer] [role="button"][data-node]') as SVGGElement;
    await user.click(node);
    expect(document.querySelector("[data-node-detail]")).not.toBeNull();
    node.focus();
    await user.keyboard("{Escape}");
    expect(document.querySelector("[data-node-detail]")).toBeNull();
    expect(window.location.hash).toBe("");
  });
});

describe("shared selection lifecycle in the workspace", () => {
  it("restores a valid hash for the first result and ignores it otherwise", () => {
    window.history.replaceState(null, "", `/plan#select=line:${READS}`);
    const first = render(workspace(CARPOOL, { restoreSelection: true }));
    expect(highlightedRows()).toEqual([rowId(READS)]);
    first.unmount();
    window.history.replaceState(null, "", `/plan#select=line:${READS}`);
    render(workspace(CARPOOL, { restoreSelection: false }));
    expect(highlightedRows()).toEqual([]);
    expect(window.location.hash).toBe("");
  });

  it.each(["#select=service:Cloud%20Run", "#select=line:%3Cscript%3E", "#select=component:42", "#select=node:Q9"])(
    "an ignored hash %s selects nothing",
    (hash) => {
      window.history.replaceState(null, "", `/plan${hash}`);
      render(workspace(CARPOOL, { restoreSelection: true }));
      expect(highlightedRows()).toEqual([]);
      expect(pressedSegments()).toEqual([]);
      expect(window.location.hash).toBe("");
    },
  );

  it("a new Audit_Result clears the Selection, the service filter and the hash", async () => {
    const user = userEvent.setup();
    const view = render(workspace(CARPOOL));
    await user.click(component(RUN_INDEX));
    await user.click(screen.getByRole("button", { name: SHOW_COST_LABEL }));
    view.rerender(workspace(auditFixture("audit-preset-campus-carpool-fyp")));
    expect(highlightedRows()).toEqual([]);
    expect(screen.queryByText(serviceFilterText(SERVICE))).toBeNull();
    expect(openComponent()).toBeNull();
    expect(window.location.hash).toBe("");
  });

  it("repricing keeps a line that still exists and clears one that is gone", async () => {
    const user = userEvent.setup();
    const view = render(workspace(CARPOOL));
    await user.click(segment(READS));
    const repriced = costFixture("costs-campus-carpool-fyp-100000");
    view.rerender(workspace(CARPOOL, { costs: repriced }));
    expect(highlightedRows()).toEqual([rowId(READS)]);
    const without = structuredClone(repriced);
    without.summary.lines = without.summary.lines.filter((l) => l.pricing_key !== READS);
    view.rerender(workspace(CARPOOL, { costs: without }));
    expect(highlightedRows()).toEqual([]);
    expect(window.location.hash).toBe("");
    view.rerender(workspace(CARPOOL, { costs: repriced }));
    expect(highlightedRows()).toEqual([]);
  });

  it("announces a selection once in the polite live region", async () => {
    const user = userEvent.setup();
    render(workspace(CARPOOL));
    await user.click(component(RUN_INDEX));
    await act(async () => {});
    const region = document.querySelector("[data-live-region]") as HTMLElement;
    expect(region.textContent).toBe(`Selected ${CARPOOL.audit.components[RUN_INDEX]?.name}, ${RUN_KEYS.length} lines`);
  });
});
