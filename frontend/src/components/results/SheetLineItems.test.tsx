import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { CostResult, LineCost } from "../../api";
import { PRICE_NOT_VERIFIED_NOTE } from "../../lib/costs";
import { formatUsd } from "../../lib/format";
import { auditFixture } from "../../test/fixtures";
import { COLUMNS, NO_MATCH_TEXT, SheetLineItems, orderLines } from "./SheetLineItems";
import { lineRowId } from "./sheets";

const LAHORE = () => auditFixture("audit-preset-lahore-food-rescue");
const sheet = () => screen.getByRole("region", { name: "S-02 Line items" });
const lineRows = () => [...sheet().querySelectorAll<HTMLTableRowElement>('tbody tr[id^="line-"]')];
const keys = () => lineRows().map((r) => r.id.replace(/^line-/, ""));

function renderSheet(costs: CostResult, usage = LAHORE().audit.usage) {
  return render(<SheetLineItems costs={costs} usage={usage} />);
}

describe("S-02 table structure", () => {
  it("is a native table with the five columns and right-aligned figures", () => {
    renderSheet(LAHORE().costs);
    const table = within(sheet()).getByRole("table");
    const headers = within(table).getAllByRole("columnheader").map((h) => h.textContent?.replace(/[\u2191\u2193\u2195]|, sort.*$/g, "").trim());
    expect(headers).toEqual([...COLUMNS]);
    const row = lineRows()[0] as HTMLTableRowElement;
    expect(within(row).getByRole("rowheader")).toBeInTheDocument();
    const cells = row.querySelectorAll("td");
    expect(cells[0]).toHaveClass("text-right", "font-mono", "tabular-nums");
    expect(cells[1]).toHaveClass("text-right");
    expect(cells[2]).toHaveClass("text-right");
  });

  it.each([
    "audit-preset-campus-carpool-fyp",
    "audit-preset-lahore-food-rescue-20000",
    "audit-preset-e-commerce-mvp-20000",
    "audit-gemini-fallback",
  ])("%s: every line in API order, API amounts, status words, unknown never 0", (name) => {
    const result = auditFixture(name);
    renderSheet(result.costs, result.audit.usage);
    expect(keys()).toEqual(result.costs.summary.lines.map((l) => l.pricing_key));
    for (const [i, line] of result.costs.summary.lines.entries()) {
      const cells = lineRows()[i]?.querySelectorAll("td") ?? [];
      expect(cells[1]?.textContent).toBe(formatUsd(line.gross_cost_usd));
      expect(cells[2]?.textContent).toBe(formatUsd(line.net_cost_usd));
      if (line.net_cost_usd === null) {
        expect(cells[2]?.textContent).toBe("unknown");
        expect(cells[3]?.textContent).toMatch(/^unknown \(/);
      }
      if (line.status === "within_free_allowance") expect(cells[3]?.textContent).toBe("$0.00 (within verified free allowance)");
      if (line.status === "paid") expect(cells[3]?.textContent).toBe("known cost");
    }
  });

  it("shows the price-not-verified explanation and the dropped keys below the table", () => {
    const costs = LAHORE().costs;
    costs.summary.dropped_keys = ["cdn.egress_gb", "<b>x</b>"];
    renderSheet(costs);
    expect(within(sheet()).getByText(PRICE_NOT_VERIFIED_NOTE)).toBeInTheDocument();
    const dropped = sheet().querySelector("[data-dropped-keys]") as HTMLElement;
    expect(within(dropped).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["cdn.egress_gb", "<b>x</b>"]);
    expect(dropped.querySelector("b")).toBeNull();
  });
});

describe("S-02 filters", () => {
  it("offers All, Paid, Within free allowance and Not priced with line counts, and filters", async () => {
    const user = userEvent.setup();
    const costs = auditFixture("audit-preset-campus-carpool-fyp-20000").costs;
    renderSheet(costs);
    const lines = costs.summary.lines;
    const expected = {
      All: lines.length,
      Paid: lines.filter((l) => l.status === "paid").length,
      "Within free allowance": lines.filter((l) => l.status === "within_free_allowance").length,
      "Not priced": lines.filter((l) => l.net_cost_usd === null).length,
    };
    const group = within(sheet()).getByRole("radiogroup", { name: "Show lines" });
    for (const [label, count] of Object.entries(expected)) {
      const radio = within(group).getByRole("radio", { name: `${label} ${count}` });
      await user.click(radio);
      expect(radio).toHaveAttribute("aria-checked", "true");
      expect(lineRows()).toHaveLength(count);
    }
    await user.click(within(group).getByRole("radio", { name: /^Not priced/ }));
    expect(lineRows().every((r) => ["unknown_price", "unknown_allowance"].includes(r.dataset.status ?? ""))).toBe(true);
  });

  it("shows an empty state for a filter with no lines and a way back", async () => {
    const user = userEvent.setup();
    const costs = LAHORE().costs;
    costs.summary.lines = costs.summary.lines.filter((l) => l.status !== "paid");
    renderSheet(costs);
    await user.click(screen.getByRole("radio", { name: "Paid 0" }));
    expect(lineRows()).toHaveLength(0);
    expect(screen.getByText(NO_MATCH_TEXT)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show all lines" }));
    expect(lineRows()).toHaveLength(costs.summary.lines.length);
  });
});

describe("S-02 sorting", () => {
  it("sorts by After free tier and by service name with aria-sort, unknown always last", async () => {
    const user = userEvent.setup();
    const costs = auditFixture("audit-preset-e-commerce-mvp-20000").costs;
    renderSheet(costs);
    const after = () => screen.getByRole("columnheader", { name: /After free tier/ });
    const service = () => screen.getByRole("columnheader", { name: /Service and item/ });
    expect(after()).toHaveAttribute("aria-sort", "none");
    expect(service()).toHaveAttribute("aria-sort", "none");

    await user.click(within(after()).getByRole("button"));
    expect(after()).toHaveAttribute("aria-sort", "descending");
    expect(keys()).toEqual(orderLines(costs.summary.lines, { key: "after", direction: "descending" }).map((l) => l.pricing_key));
    const nulls = costs.summary.lines.filter((l) => l.net_cost_usd === null).length;
    expect(keys().slice(keys().length - nulls).every((k) => costs.summary.lines.find((l) => l.pricing_key === k)?.net_cost_usd === null)).toBe(true);

    await user.click(within(after()).getByRole("button"));
    expect(after()).toHaveAttribute("aria-sort", "ascending");
    expect(keys().slice(keys().length - nulls).every((k) => costs.summary.lines.find((l) => l.pricing_key === k)?.net_cost_usd === null)).toBe(true);

    within(service()).getByRole("button").focus();
    await user.keyboard("{Enter}");
    expect(service()).toHaveAttribute("aria-sort", "ascending");
    expect(after()).toHaveAttribute("aria-sort", "none");
    const names = lineRows().map((r) => r.querySelector("th span span")?.textContent ?? "");
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  it("orderLines never changes API values and keeps API order without a sort", () => {
    const lines = LAHORE().costs.summary.lines;
    const copy = structuredClone(lines);
    expect(orderLines(lines, null)).toEqual(lines);
    orderLines(lines, { key: "after", direction: "ascending" });
    expect(lines).toEqual(copy);
  });
});

describe("S-02 row details", () => {
  it("expands a row with quantities, allowance, item label and the matching assumptions", async () => {
    const user = userEvent.setup();
    const result = LAHORE();
    renderSheet(result.costs, result.audit.usage);
    const line = result.costs.summary.lines[0] as LineCost;
    const toggle = within(lineRows()[0] as HTMLElement).getByRole("button", { name: /details/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    const details = document.getElementById(toggle.getAttribute("aria-controls") ?? "") as HTMLElement;
    expect(details).not.toBeVisible();
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(details).toBeVisible();
    expect(details).toHaveTextContent("Monthly quantity");
    expect(details).toHaveTextContent(line.item_label);
    for (const u of result.audit.usage.filter((x) => x.pricing_key === line.pricing_key)) {
      expect(details).toHaveTextContent(u.assumption);
    }
    for (const u of result.audit.usage.filter((x) => x.pricing_key !== line.pricing_key)) {
      if (!result.audit.usage.some((x) => x.pricing_key === line.pricing_key && x.assumption === u.assumption)) {
        expect(details).not.toHaveTextContent(u.assumption);
      }
    }
  });

  it("says when a line has no stated assumption and when an allowance cannot be applied", async () => {
    const user = userEvent.setup();
    const costs = LAHORE().costs;
    const line = { ...(costs.summary.lines[0] as LineCost), status: "unknown_allowance" as const, free_allowance_monthly: null, paid_quantity_monthly: null, net_cost_usd: null };
    costs.summary.lines = [line];
    renderSheet(costs, []);
    await user.click(screen.getByRole("button", { name: /details/ }));
    expect(screen.getByText("None stated for this line.")).toBeInTheDocument();
    expect(screen.getByText("unknown (cannot be applied)")).toBeInTheDocument();
  });
});

describe("S-02 scale and small screens", () => {
  it("renders a large line collection with every line and no invented values", () => {
    const base = LAHORE().costs;
    const template = base.summary.lines[0] as LineCost;
    base.summary.lines = Array.from({ length: 250 }, (_, i) => ({
      ...template,
      pricing_key: `svc.item_${i}`,
      service_name: `Service ${i}`,
      net_cost_usd: i % 3 === 0 ? null : i / 100,
      status: i % 3 === 0 ? ("unknown_price" as const) : ("paid" as const),
    }));
    renderSheet(base, []);
    expect(lineRows()).toHaveLength(250);
    expect(screen.getByRole("radio", { name: "Not priced 84" })).toBeInTheDocument();
    expect(lineRows()[0]?.querySelectorAll("td")[2]?.textContent).toBe("unknown");
  });

  it("below 768 px each row becomes a stacked card with all five labelled values", () => {
    renderSheet(LAHORE().costs);
    const row = lineRows()[0] as HTMLElement;
    expect(row).toHaveClass("max-md:block");
    const labels = [...row.querySelectorAll("td")].map((td) => td.getAttribute("data-label"));
    expect(labels).toEqual(COLUMNS.slice(1));
    expect(row.querySelector("th")).toHaveClass("max-md:block");
    expect(sheet().querySelector("thead")).toHaveClass("max-md:sr-only");
  });

  it("controls meet the target size and focus rules", () => {
    renderSheet(LAHORE().costs);
    for (const button of within(sheet()).getAllByRole("button")) {
      expect(button).toHaveClass("min-h-6", "focus-visible:outline-focus");
    }
  });
});

describe("S-02 reorder keeps each line's own state", () => {
  it("a sort moves rows without opening or selecting another line, and row elements persist", async () => {
    const user = userEvent.setup();
    const result = LAHORE();
    const lines = result.costs.summary.lines;
    const target = lines.find((l) => l.service_name === "Cloud Run") ?? lines[0]!;
    render(
      <SheetLineItems
        costs={result.costs}
        usage={result.audit.usage}
        highlightedKeys={new Set([target.pricing_key])}
      />,
    );
    const rowOf = (key: string) => document.getElementById(lineRowId(key)) as HTMLElement;
    await user.click(rowOf(target.pricing_key).querySelector("button") as HTMLElement);
    const expanded = within(sheet()).getAllByRole("button").find((b) => b.getAttribute("aria-expanded") === "true") as HTMLElement;
    expect(expanded.closest("tr")?.id).toBe(lineRowId(target.pricing_key));

    const before = rowOf(target.pricing_key);
    await user.click(within(sheet()).getByRole("button", { name: /Service and item/ }));

    expect(document.getElementById(lineRowId(target.pricing_key))).toBe(before);
    expect(before).toHaveClass("bg-selected");
    expect(expanded.closest("tr")?.id).toBe(lineRowId(target.pricing_key));
    expect(expanded.getAttribute("aria-expanded")).toBe("true");

    const sorted = orderLines(lines, { key: "service", direction: "ascending" }).map((l) => l.pricing_key);
    expect(keys()).toEqual(sorted);
    const serviceHeader = within(sheet()).getAllByRole("columnheader")[0] as HTMLElement;
    expect(serviceHeader).toHaveAttribute("aria-sort", "ascending");
    expect(rowOf(target.pricing_key).getAttribute("data-flip-id")).toBe(target.pricing_key);
    expect(sheet().querySelectorAll('[data-flip-id="' + target.pricing_key + '"]')).toHaveLength(2);
  });
});