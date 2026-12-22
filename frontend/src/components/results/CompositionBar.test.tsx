import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import type { CostResult } from "../../api";
import { FREE_ALLOWANCE_CAPTION } from "../../lib/costs";
import { GROUP_LABELS } from "../../lib/composition";
import { formatUsd } from "../../lib/format";
import { auditFixture, costFixture } from "../../test/fixtures";
import { CompositionBar } from "./CompositionBar";

function Harness({ costs }: { costs: CostResult }) {
  const [selected, setSelected] = useState<string | null>(null);
  return <CompositionBar costs={costs} selectedKey={selected} onSelect={setSelected} />;
}

const LAHORE = () => auditFixture("audit-preset-lahore-food-rescue").costs;

describe("CompositionBar views", () => {
  it("offers Composition, By line and Free vs paid as a radio group", async () => {
    const user = userEvent.setup();
    render(<Harness costs={LAHORE()} />);
    const group = screen.getByRole("radiogroup", { name: "Cost view" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.map((r) => r.textContent)).toEqual(["Composition", "By line", "Free vs paid"]);
    expect(radios[0]).toHaveAttribute("aria-checked", "true");
    radios[0]?.focus();
    await user.keyboard("{ArrowRight}");
    expect(document.querySelector('[data-view="by_line"]')).not.toBeNull();
    await user.keyboard("{ArrowRight}");
    expect(document.querySelector('[data-view="free_vs_paid"]')).not.toBeNull();
  });

  it("Composition: paid segments, a ring per free line and one fixed dashed block for unknown lines", () => {
    const costs = LAHORE();
    render(<Harness costs={costs} />);
    const lines = costs.summary.lines;
    const paid = lines.filter((l) => l.status === "paid").length;
    const free = lines.filter((l) => l.status === "within_free_allowance").length;
    const unknown = lines.filter((l) => l.net_cost_usd === null).length;
    expect(document.querySelectorAll('[data-view="composition"] [data-group="paid"]')).toHaveLength(paid);
    expect(document.querySelectorAll('[data-view="composition"] [data-group="free"]')).toHaveLength(free);
    expect(unknown).toBeGreaterThan(0);
    const block = document.querySelector("[data-unknown-block]");
    expect(block).toHaveTextContent(`${unknown} line${unknown === 1 ? "" : "s"} not priced`);
    expect(block).toHaveClass("border-dashed");
    // The unknown block never gets a length from data.
    expect((block as HTMLElement).style.flexGrow).toBe("");
  });

  it("By line: one row per line, unknown lines last as dashed outlines with their status words", async () => {
    const user = userEvent.setup();
    const costs = LAHORE();
    render(<Harness costs={costs} />);
    await user.click(screen.getByRole("radio", { name: "By line" }));
    const rows = [...document.querySelectorAll('[data-view="by_line"] > li')];
    expect(rows).toHaveLength(costs.summary.lines.length);
    const unknown = costs.summary.lines.filter((l) => l.net_cost_usd === null).length;
    for (const row of rows.slice(-unknown)) {
      expect(row.querySelector("[data-segment]")).toHaveClass("border-dashed");
      expect(row).toHaveTextContent(/unknown \(/);
    }
  });

  it("Free vs paid: three groups with line counts and API amounts", async () => {
    const user = userEvent.setup();
    const costs = LAHORE();
    render(<Harness costs={costs} />);
    await user.click(screen.getByRole("radio", { name: "Free vs paid" }));
    const counts = {
      paid: costs.summary.lines.filter((l) => l.status === "paid"),
      free: costs.summary.lines.filter((l) => l.status === "within_free_allowance"),
      unknown: costs.summary.lines.filter((l) => l.net_cost_usd === null),
    };
    for (const [group, lines] of Object.entries(counts)) {
      const section = document.querySelector(`[data-group-list="${group}"]`) as HTMLElement;
      const groupHeading = within(section).getByRole("heading", { level: 4 });
      expect(groupHeading).toHaveTextContent(GROUP_LABELS[group as keyof typeof GROUP_LABELS]);
      expect(section.querySelector("[data-group-count]")).toHaveTextContent(String(lines.length));
      for (const line of lines) expect(section).toHaveTextContent(formatUsd(line.net_cost_usd));
    }
    expect(screen.getByRole("region", { name: "Price not verified or allowance not applied" })).toBeInTheDocument();
  });
});

describe("CompositionBar honesty", () => {
  it.each(["audit-preset-campus-carpool-fyp", "audit-preset-e-commerce-mvp-20000", "audit-gemini-success"])(
    "%s prints no percentage, share or subtotal in any view",
    async (name) => {
      const user = userEvent.setup();
      const { container } = render(<Harness costs={auditFixture(name).costs} />);
      await user.click(screen.getByRole("button", { name: "Show as table" }));
      for (const view of ["Composition", "By line", "Free vs paid"]) {
        await user.click(screen.getByRole("radio", { name: view }));
        const text = container.textContent ?? "";
        expect(text).not.toMatch(/%|percent|share|subtotal|total/i);
        // Only API amounts appear as money.
        const amounts = text.match(/\$[\d,]+\.\d+/g) ?? [];
        const api = new Set(auditFixture(name).costs.summary.lines.map((l) => formatUsd(l.net_cost_usd)));
        for (const amount of amounts) expect(api.has(amount) || amount === "$0.00").toBe(true);
      }
    },
  );

  it("is not a donut or pie: no circular chart paths", () => {
    const { container } = render(<Harness costs={LAHORE()} />);
    expect(container.querySelector("[data-composition] svg path[d*='A']")).toBeNull();
    expect(container.querySelector("circle[stroke-dasharray]")).toBeNull();
  });

  it("all free: only rings and the 4.4 sentence", () => {
    const costs = LAHORE();
    costs.summary.lines = costs.summary.lines.map((l) => ({ ...l, status: "within_free_allowance", net_cost_usd: 0, gross_cost_usd: 0 }));
    render(<Harness costs={costs} />);
    expect(document.querySelectorAll('[data-view="composition"] [data-group="paid"]')).toHaveLength(0);
    expect(document.querySelector("[data-unknown-block]")).toBeNull();
    expect(document.querySelectorAll('[data-view="composition"] [data-group="free"]')).toHaveLength(costs.summary.lines.length);
    expect(screen.getByText(FREE_ALLOWANCE_CAPTION)).toBeInTheDocument();
  });

  it("an empty line list says so instead of drawing anything", () => {
    const costs = LAHORE();
    costs.summary.lines = [];
    render(<Harness costs={costs} />);
    expect(screen.getByText("No cost lines were sent with this result.")).toBeInTheDocument();
    expect(document.querySelector("[data-segment]")).toBeNull();
  });
});

describe("CompositionBar interaction and text alternatives", () => {
  it("focus shows a tooltip with service, item, API amount and status; Enter and Space select", async () => {
    const user = userEvent.setup();
    const costs = costFixture("costs-campus-carpool-fyp-100000");
    render(<Harness costs={costs} />);
    const first = costs.summary.lines.find((l) => l.status === "paid");
    expect(first).toBeDefined();
    const segment = document.querySelector(`[data-segment="${first?.pricing_key}"]`) as HTMLButtonElement;
    act(() => segment.focus());
    // Every tooltip's text is always in the DOM (never hover-only); this one is open.
    const tip = document.querySelector('[role="tooltip"][data-open="true"]') as HTMLElement;
    expect(tip).not.toBeNull();
    expect(tip).toHaveTextContent(first?.service_name ?? "");
    expect(tip).toHaveTextContent(formatUsd(first?.net_cost_usd));
    expect(tip).toHaveTextContent("known cost");
    expect(segment).toHaveAccessibleDescription(expect.stringContaining(formatUsd(first?.net_cost_usd)));
    await user.keyboard("{Enter}");
    expect(segment).toHaveAttribute("aria-pressed", "true");
    expect(document.querySelector("[data-selected-line]")).toHaveTextContent(first?.service_name ?? "");
    await user.keyboard(" ");
    expect(segment).toHaveAttribute("aria-pressed", "false");
  });

  it("hover shows the tooltip after the delay", async () => {
    const user = userEvent.setup();
    render(<Harness costs={costFixture("costs-campus-carpool-fyp-100000")} />);
    const segment = document.querySelector('[data-group="paid"]') as HTMLElement;
    await user.hover(segment);
    const id = segment.getAttribute("aria-describedby") ?? "";
    await waitFor(() => expect(document.getElementById(id)).toHaveAttribute("data-open", "true"));
  });

  it("arrow keys move between segments", async () => {
    const user = userEvent.setup();
    render(<Harness costs={costFixture("costs-campus-carpool-fyp-100000")} />);
    const segments = [...document.querySelectorAll<HTMLButtonElement>('[data-view="composition"] [data-segment]')];
    expect(segments.length).toBeGreaterThan(1);
    act(() => segments[0]?.focus());
    await user.keyboard("{ArrowRight}");
    expect(segments[1]).toHaveFocus();
    await user.keyboard("{End}");
    expect(segments.at(-1)).toHaveFocus();
  });

  it("has an aria-describedby summary of counts and a Show as table control", async () => {
    const user = userEvent.setup();
    const costs = LAHORE();
    render(<Harness costs={costs} />);
    const figure = document.querySelector("[data-composition]") as HTMLElement;
    const summary = document.getElementById(figure.getAttribute("aria-describedby") ?? "");
    expect(summary?.textContent).toMatch(/^This bill has \d+ lines? with a known cost/);
    const toggle = screen.getByRole("button", { name: "Show as table" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    const table = screen.getByRole("table", { name: "Cost lines in the bar, with their API amounts" });
    expect(within(table).getAllByRole("row")).toHaveLength(costs.summary.lines.length + 1);
  });

  it("uses only theme tokens for colour (works in both themes)", () => {
    const costs = costFixture("costs-campus-carpool-fyp-100000");
    costs.summary.lines = [...costs.summary.lines, ...LAHORE().summary.lines];
    const { container } = render(<Harness costs={costs} />);
    const classes = [...container.querySelectorAll("[class]")].map((el) => el.getAttribute("class") ?? "").join(" ");
    expect(classes).toMatch(/bg-chart-known/);
    expect(classes).toMatch(/border-chart-free/);
    expect(classes).toMatch(/border-chart-unknown/);
    expect(classes).not.toMatch(/#[0-9a-f]{3,6}|rgb\(|bg-(red|green|blue)-/i);
    expect(container.querySelector("[style*='color']")).toBeNull();
  });
});
