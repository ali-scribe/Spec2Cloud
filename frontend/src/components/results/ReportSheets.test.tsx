import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { Risk } from "../../api";
import { buildAuditView, FREE_PATH_NOTE } from "../../lib/audit";
import { sortRisksBySeverity } from "../../lib/severity";
import { auditFixture } from "../../test/fixtures";
import { SheetFreePath } from "./SheetFreePath";
import { GROUP_TITLES, SheetHiddenCosts } from "./SheetHiddenCosts";
import { SheetLineItems } from "./SheetLineItems";
import { SheetRisks, SORT_LABEL } from "./SheetRisks";
import { easyToMissCount, sheetStatuses } from "./sheets";

const HOSTILE = [
  '<img src=x onerror="alert(1)">',
  "javascript:alert(1)",
  "[click me](javascript:alert(1)) **bold** <script>alert(1)</script>",
];

describe("S-04 Free path", () => {
  it.each(["audit-preset-campus-carpool-fyp", "audit-preset-lahore-food-rescue", "audit-preset-e-commerce-mvp"])(
    "%s shows Alternative, Eligibility, Region and Limits for every step and ends with the note",
    (name) => {
      const view = buildAuditView(auditFixture(name));
      render(<SheetFreePath steps={view.freeTierPath} />);
      const sheet = screen.getByRole("region", { name: "S-04 Free path" });
      const steps = within(sheet).getAllByRole("listitem");
      expect(steps).toHaveLength(view.freeTierPath.length);
      for (const [i, step] of view.freeTierPath.entries()) {
        const terms = [...(steps[i] as HTMLElement).querySelectorAll("dt")].map((dt) => dt.textContent);
        const values = [...(steps[i] as HTMLElement).querySelectorAll("dd")].map((dd) => dd.textContent);
        expect(terms).toEqual(["Alternative", "Eligibility", "Region", "Limits"]);
        expect(values).toEqual([step.alternative, step.eligibility, step.region, step.limits]);
        expect(within(steps[i] as HTMLElement).getByRole("heading", { level: 3 })).toHaveTextContent(step.service);
      }
      const last = sheet.lastElementChild?.lastElementChild;
      expect(last).toHaveTextContent(FREE_PATH_NOTE);
    },
  );

  it("still shows the note with no steps, and says no steps were sent", () => {
    render(<SheetFreePath steps={[]} />);
    expect(screen.getByText("No free-tier steps were sent with this result.")).toBeInTheDocument();
    expect(screen.getByText(FREE_PATH_NOTE)).toBeInTheDocument();
  });
});

describe("S-05 Watch out for", () => {
  const risks: Risk[] = [
    { severity: "Low", title: "Low one", explanation: "e1", mitigation: "m1" },
    { severity: "High", title: "High one", explanation: "e2", mitigation: "m2" },
    { severity: "Medium", title: "Medium one", explanation: "e3", mitigation: "m3" },
  ];

  it("shows the three risks in API order with marker, word, title, explanation and a mono Fix line", () => {
    render(<SheetRisks risks={risks} />);
    const items = within(screen.getByRole("region", { name: "S-05 Watch out for" })).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items.map((li) => within(li).getByRole("heading", { level: 3 }).textContent)).toEqual(["Low one", "High one", "Medium one"]);
    const words = items.map((li) => li.querySelector("[data-severity]")?.textContent);
    expect(words).toEqual(["LOW", "HIGH", "MEDIUM"]);
    const shapes = items.map((li) => li.querySelector("svg")?.getAttribute("data-shape"));
    expect(shapes).toEqual(["open-triangle", "filled-triangle", "filled-circle"]);
    const fix = items[0]?.querySelector("[data-fix]");
    expect(fix).toHaveTextContent("Fix: m1");
    expect(fix).toHaveClass("font-mono");
  });

  it("sorts by severity with sortRisksBySeverity and back, from the keyboard", async () => {
    const user = userEvent.setup();
    render(<SheetRisks risks={risks} />);
    const toggle = screen.getByRole("button", { name: SORT_LABEL });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    toggle.focus();
    await user.keyboard("{Enter}");
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    const titles = () => screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(titles()).toEqual(sortRisksBySeverity(risks).map((r) => r.title));
    await user.keyboard(" ");
    expect(titles()).toEqual(["Low one", "High one", "Medium one"]);
    expect(toggle).toHaveClass("min-h-6", "focus-visible:outline-focus");
  });

  it.each(["audit-preset-campus-carpool-fyp", "audit-gemini-success"])("%s renders the API risks unchanged", (name) => {
    const result = auditFixture(name);
    render(<SheetRisks risks={result.audit.risks} />);
    for (const risk of result.audit.risks) {
      expect(screen.getByText(risk.title)).toBeInTheDocument();
      expect(screen.getByText(`Fix: ${risk.mitigation}`)).toBeInTheDocument();
    }
  });
});

describe("S-06 Easy to miss", () => {
  it("groups the API data with counts (Lahore Food Rescue)", async () => {
    const user = userEvent.setup();
    const result = auditFixture("audit-preset-lahore-food-rescue");
    const view = buildAuditView(result);
    render(
      <>
        <SheetLineItems costs={result.costs} usage={result.audit.usage} />
        <SheetHiddenCosts traps={view.traps} />
      </>,
    );
    const sheet = screen.getByRole("region", { name: "S-06 Easy to miss" });
    const expected: [string, number][] = [
      [GROUP_TITLES.unknownLines, view.traps.unknownLines.length],
      [GROUP_TITLES.droppedKeys, view.traps.droppedKeys.length],
      [GROUP_TITLES.notes, view.traps.notes.length],
      [GROUP_TITLES.assumptions, view.traps.assumptions.length],
      [GROUP_TITLES.fallbackRate, 1],
    ];
    for (const [title, count] of expected) {
      const button = within(sheet).getByRole("button", { name: `${title} ${count}` });
      expect(button).toHaveAttribute("aria-expanded", "false");
    }
    expect(view.traps.unknownLines.length).toBeGreaterThan(0);

    await user.click(within(sheet).getByRole("button", { name: new RegExp(`^${GROUP_TITLES.unknownLines}`) }));
    const first = view.traps.unknownLines[0];
    const link = within(sheet).getByRole("link", { name: `${first?.service}, ${first?.item}` });
    const before = window.location.hash;
    await user.click(link);
    expect(document.getElementById(`line-${first?.pricingKey}`)).toHaveFocus();
    expect(window.location.hash).toBe(before);

    await user.click(within(sheet).getByRole("button", { name: new RegExp(`^${GROUP_TITLES.notes}`) }));
    for (const note of result.costs.summary.notes) expect(within(sheet).getByText(note)).toBeInTheDocument();
    await user.click(within(sheet).getByRole("button", { name: new RegExp(`^${GROUP_TITLES.fallbackRate}`) }));
    expect(sheet.querySelector("[data-fallback-rate]")).toHaveTextContent(result.costs.rate.label);
  });

  it("shows zero counts and says so, instead of hiding or inventing items", async () => {
    const user = userEvent.setup();
    const result = auditFixture("audit-preset-campus-carpool-fyp");
    result.costs.rate = { rate: 280, live: true, label: "live" };
    const view = buildAuditView(result);
    render(<SheetHiddenCosts traps={{ ...view.traps, droppedKeys: [] }} />);
    const button = screen.getByRole("button", { name: `${GROUP_TITLES.droppedKeys} 0` });
    await user.click(button);
    expect(screen.getAllByText("None in this result.").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: `${GROUP_TITLES.fallbackRate} 0` })).toBeInTheDocument();
  });
});

describe("untrusted API text renders literally", () => {
  it.each(HOSTILE)("%j creates no element or link in S-05 and S-06", async (text) => {
    const user = userEvent.setup();
    const result = auditFixture("audit-preset-campus-carpool-fyp");
    result.audit.risks = result.audit.risks.map((r) => ({ ...r, title: text, explanation: text, mitigation: text }));
    result.audit.assumptions = [text];
    result.costs.summary.notes = [text];
    result.costs.summary.dropped_keys = [text];
    const view = buildAuditView(result);
    const { container } = render(
      <>
        <SheetRisks risks={result.audit.risks} />
        <SheetHiddenCosts traps={view.traps} />
      </>,
    );
    for (const button of screen.getAllByRole("button", { expanded: false })) await user.click(button);
    expect(container.querySelector("img, script")).toBeNull();
    for (const a of container.querySelectorAll("a")) expect(a.getAttribute("href")).toMatch(/^#line-/);
    expect(container.querySelector("strong, b")).toBeNull();
    expect(screen.getAllByText(text).length).toBeGreaterThanOrEqual(3);
  });
});

describe("sheet status words", () => {
  it("counts only what the API sent", () => {
    const view = buildAuditView(auditFixture("audit-preset-lahore-food-rescue"));
    const statuses = sheetStatuses(view);
    expect(statuses["S-01"]).toBe(view.costs.isComplete ? "complete" : "partial");
    expect(statuses["S-02"]).toBe(`${view.costs.unknownLines.length} unknown`);
    expect(statuses["S-03"]).toBe(`${view.components.length} components`);
    expect(statuses["S-04"]).toBe(`${view.freeTierPath.length} steps`);
    expect(statuses["S-05"]).toBe(view.highestSeverity.word);
    expect(statuses["S-06"]).toBe(`${easyToMissCount(view)} items`);
  });
});
