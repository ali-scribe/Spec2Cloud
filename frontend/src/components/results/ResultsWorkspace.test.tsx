import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { AuditResponse } from "../../api";
import { buildAuditView } from "../../lib/audit";
import { summaryLabel } from "../../lib/costs";
import { formatPkr, formatRate, formatUsd } from "../../lib/format";
import { auditFixture } from "../../test/fixtures";
import { ResultsWorkspace } from "./ResultsWorkspace";
import { CHAPTERS, chapterOf, chapterStatuses } from "./chapters";
import { KEY_FIGURES } from "./SheetSummary";
import { SHEETS } from "./sheets";

const AUDITS = [
  "audit-preset-campus-carpool-fyp",
  "audit-preset-campus-carpool-fyp-20000",
  "audit-preset-lahore-food-rescue",
  "audit-preset-lahore-food-rescue-20000",
  "audit-preset-e-commerce-mvp",
  "audit-preset-e-commerce-mvp-20000",
  "audit-gemini-success",
  "audit-gemini-fallback",
];

function renderWorkspace(result: AuditResponse, extra: Partial<Parameters<typeof ResultsWorkspace>[0]> = {}) {
  return render(<ResultsWorkspace result={result} revision={1} priceListDate="2026-11-29" {...extra} />);
}

const s01 = () => screen.getByRole("region", { name: "S-01 Summary" });

describe("ResultsWorkspace structure", () => {
  it.each(AUDITS)("%s has the six sheets in order, each with one h3 naming its identifier", (name) => {
    const { container } = renderWorkspace(auditFixture(name));
    const sections = [...container.querySelectorAll("section[data-sheet]")];
    expect(sections.map((s) => s.getAttribute("data-sheet"))).toEqual(SHEETS.map((s) => s.id));
    for (const [i, section] of sections.entries()) {
      const h3s = section.querySelectorAll("h3");
      expect(h3s).toHaveLength(1);
      expect(h3s[0]).toHaveTextContent(`${SHEETS[i]?.id} ${SHEETS[i]?.name}`);
      expect(screen.getByRole("region", { name: `${SHEETS[i]?.id} ${SHEETS[i]?.name}` })).toBe(section);
    }
    // The title block comes before S-01 and no h1 is added (the page owns it).
    expect(container.querySelector("[data-title-block]")?.compareDocumentPosition(sections[0] as Node)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(container.querySelector("h1")).toBeNull();
  });

  it("wraps the six sheets in the four chapters, in order, each named by its focusable level-2 title", () => {
    const { container } = renderWorkspace(auditFixture("audit-preset-campus-carpool-fyp"));
    const chapters = [...container.querySelectorAll<HTMLElement>("section[data-chapter]")];
    expect(chapters.map((c) => c.getAttribute("data-chapter"))).toEqual(CHAPTERS.map((c) => c.id));
    for (const [i, chapter] of chapters.entries()) {
      const id = CHAPTERS[i]?.id ?? "";
      expect(chapter.id).toBe(`chapter-${id}`);
      const heading = chapter.querySelector("h2");
      expect(heading).not.toBeNull();
      expect(heading?.id).toBe(`chapter-${id}-heading`);
      expect(chapter.getAttribute("aria-labelledby")).toBe(`chapter-${id}-heading`);
      expect(heading).toHaveTextContent(CHAPTERS[i]?.name ?? "");
      expect(screen.getByRole("heading", { name: CHAPTERS[i]?.name ?? "", level: 2 })).toBe(heading);
      expect(heading).toHaveAttribute("tabindex", "-1");
      const sheetsInside = [...chapter.querySelectorAll("section[data-sheet]")].map((s) => s.getAttribute("data-sheet"));
      expect(sheetsInside).toEqual(SHEETS.filter((s) => chapterOf(s.id) === id).map((s) => s.id));
    }
    // Every sheet sits inside its chapter, and the chapter order follows the sheet order.
    const sheetOrder = [...container.querySelectorAll("section[data-sheet]")].map((s) => s.getAttribute("data-sheet"));
    expect(container.querySelectorAll("section[data-sheet]").length).toBe(SHEETS.length);
    expect(sheetOrder).toEqual(SHEETS.map((s) => s.id));
  });

  it("the report outline has no skipped heading level (h2 chapters, h3 sheets, h4 and h5 inside)", () => {
    const { container } = renderWorkspace(auditFixture("audit-preset-campus-carpool-fyp"));
    const levels = [...container.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((el) => Number(el.tagName.slice(1)));
    expect(levels[0]).toBe(2);
    for (const [i, level] of levels.entries()) {
      if (i === 0) continue;
      expect(level - (levels[i - 1] ?? level)).toBeLessThanOrEqual(1);
    }
    expect(new Set(levels)).toEqual(new Set([2, 3, 4]));
  });

  it("renders the chapter strip above the chapters, with link names built from the API statuses", () => {
    const result = auditFixture("audit-preset-lahore-food-rescue");
    const { container } = renderWorkspace(result);
    const statuses = chapterStatuses(buildAuditView(result));
    const nav = screen.getByRole("navigation", { name: "Report chapters" });
    const chapters = [...container.querySelectorAll("section[data-chapter]")];
    expect(chapters.length).toBeGreaterThan(0);
    expect(nav.compareDocumentPosition(chapters[0] as Node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(
      CHAPTERS.map((c) => `${c.name}${statuses[c.id]}`),
    );
  });

  it("shows each API notice as a warning, and none when there are none", () => {
    const fallback = auditFixture("audit-gemini-fallback");
    expect(fallback.notices.length).toBeGreaterThan(0);
    const { container, unmount } = renderWorkspace(fallback);
    const notices = [...container.querySelectorAll("[data-notice]")];
    expect(notices.map((n) => n.textContent)).toEqual(fallback.notices.map((n) => `Notice: ${n}`));
    expect(notices.every((n) => n.className.includes("border-warn"))).toBe(true);
    unmount();
    renderWorkspace(auditFixture("audit-preset-campus-carpool-fyp"));
    expect(screen.queryByRole("list", { name: "Notices" })).toBeNull();
  });

  it("renders the slot between the title block and S-01", () => {
    const { container } = renderWorkspace(auditFixture("audit-preset-campus-carpool-fyp"), {
      beforeSheets: <p data-testid="slot">slot</p>,
    });
    const slot = screen.getByTestId("slot");
    expect(container.querySelector("[data-title-block]")?.compareDocumentPosition(slot)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(slot.compareDocumentPosition(s01())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("marks S-01 and S-02 busy while a request runs", () => {
    renderWorkspace(auditFixture("audit-preset-campus-carpool-fyp"), { loading: true });
    expect(s01()).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("region", { name: "S-02 Line items" })).toHaveAttribute("aria-busy", "true");
  });
});

// At least 100 combinations: every fixture x rate state x summary values, including zero and edge cases.
const SUMMARY_VARIANTS: { name: string; pkr: number; usd: number; unknown: boolean }[] = [
  { name: "fixture", pkr: Number.NaN, usd: Number.NaN, unknown: false },
  { name: "zero", pkr: 0, usd: 0, unknown: false },
  { name: "zero with unknown", pkr: 0, usd: 0, unknown: true },
  { name: "below half a rupee", pkr: 0.49, usd: 0.0017, unknown: true },
  { name: "half a rupee", pkr: 0.5, usd: 0.0018, unknown: true },
  { name: "half-even down", pkr: 2.5, usd: 0.009, unknown: false },
  { name: "half-even up", pkr: 3.5, usd: 0.0125, unknown: true },
  { name: "thousands", pkr: 12_345.5, usd: 44.41, unknown: false },
];
const RATES = [
  { rate: 278, live: false, label: "fallback rate 278, not live" },
  { rate: 279.875, live: true, label: "live rate from open.er-api.com, updated Wed, 02 Dec 2026" },
];

const COMBOS = AUDITS.flatMap((audit) =>
  SUMMARY_VARIANTS.flatMap((variant) => RATES.map((rate) => ({ audit, variant, rate }))),
);

describe("S-01 figures are the API values, formatted character for character", () => {
  it("covers at least 100 combinations", () => {
    expect(COMBOS.length).toBeGreaterThanOrEqual(100);
  });

  it.each(COMBOS)("$audit, $variant.name, live=$rate.live", ({ audit, variant, rate }) => {
    const result = auditFixture(audit);
    const summary = result.costs.summary;
    if (!Number.isNaN(variant.pkr)) {
      summary.net_known_pkr = variant.pkr;
      summary.net_known_usd = variant.usd;
      summary.has_unknown = variant.unknown;
    }
    result.costs.rate = rate;
    renderWorkspace(result);
    const sheet = s01();
    const pkr = formatPkr(summary.net_known_pkr);
    const usd = formatUsd(summary.net_known_usd);
    expect(sheet.querySelector('[data-figure="pkr"]')).toHaveTextContent(pkr, { normalizeWhitespace: false });
    expect(sheet.querySelector("[data-usd-caption]")?.textContent).toBe(`\u2248 ${usd} USD at ${formatRate(rate.rate)} (${rate.label}).`);
    expect(sheet.querySelector('[data-key-figure="costs.summary.net_known_pkr"] dd')?.textContent).toBe(pkr);
    expect(sheet.querySelector('[data-key-figure="costs.summary.net_known_usd"] dd')?.textContent).toBe(usd);
    const expected = summaryLabel(summary, result.costs.coverage.unknown_services);
    expect(sheet.querySelector("[data-summary-label]")?.textContent).toBe(expected.label);
    for (const caption of expected.captions) expect(sheet).toHaveTextContent(caption);
    expect(sheet.querySelector("[data-fallback-rate]") !== null).toBe(!rate.live);
  });
});

describe("S-01 wording", () => {
  it.each([
    ["complete", false, 10, 0.04, "Estimated monthly bill", null],
    ["complete and free", false, 0, 0, "Estimated monthly bill", "Within verified free allowances. Allowances can change."],
    ["partial", true, 1_896, 6.82, "Known monthly cost (priced services only)", "Known cost only. The real total may be higher"],
    ["partial at Rs. 0", true, 0.2, 0.0007, "Known monthly cost (priced services only)", "Rs. 0 is the known part only. This does not mean the deployment is free"],
  ] as const)("%s shows the Streamlit text", (_name, unknown, pkr, usd, label, caption) => {
    const result = auditFixture("audit-preset-lahore-food-rescue");
    Object.assign(result.costs.summary, { has_unknown: unknown, net_known_pkr: pkr, net_known_usd: usd });
    renderWorkspace(result);
    expect(s01().querySelector("[data-summary-label]")).toHaveTextContent(label);
    if (caption) expect(s01()).toHaveTextContent(caption);
    if (unknown) expect(s01()).not.toHaveTextContent("Estimated monthly bill");
  });

  it("names the unpriced services in the partial-estimate notice (Lahore Food Rescue)", () => {
    const result = auditFixture("audit-preset-lahore-food-rescue");
    expect(result.costs.coverage.unknown_services).toEqual(["Cloud Firestore"]);
    renderWorkspace(result);
    expect(s01().querySelector("[data-partial-notice]")).toHaveTextContent(
      "Partial estimate: Cloud Firestore has no verified price, so it is not in this total.",
    );
  });

  it("has no partial notice when every service is priced", () => {
    const result = auditFixture("audit-preset-lahore-food-rescue");
    result.costs.coverage.unknown_services = [];
    renderWorkspace(result);
    expect(s01().querySelector("[data-partial-notice]")).toBeNull();
  });
});

describe("S-01 key figures", () => {
  it("is one row of four figures, not cards, each with an (i) popover that names its field", async () => {
    const user = userEvent.setup();
    const result = auditFixture("audit-preset-campus-carpool-fyp-20000");
    renderWorkspace(result);
    const figures = [...s01().querySelectorAll("[data-key-figure]")];
    expect(figures.map((f) => f.getAttribute("data-key-figure"))).toEqual(Object.values(KEY_FIGURES).map((k) => k.field));
    expect(figures[0]?.parentElement?.tagName).toBe("DL");
    expect(figures.every((f) => !/shadow|rounded-panel/.test(f.className))).toBe(true);
    expect(figures[1]).toHaveTextContent(`${result.costs.coverage.priced_services} of ${result.costs.coverage.total_services}`);
    expect(figures[3]).toHaveTextContent(result.highest_severity.toUpperCase());

    for (const figure of Object.values(KEY_FIGURES)) {
      const opener = screen.getByRole("button", { name: `About ${figure.label}` });
      await user.click(opener);
      const dialog = screen.getByRole("dialog", { name: figure.label });
      expect(dialog).toHaveTextContent(figure.field);
      expect(dialog).toHaveTextContent(figure.assumption);
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(opener).toHaveFocus();
    }
  });

  it("links Highest risk to S-05 without changing the URL hash", async () => {
    const user = userEvent.setup();
    renderWorkspace(auditFixture("audit-preset-campus-carpool-fyp"));
    const before = window.location.hash;
    await user.click(within(s01()).getByRole("link", { name: "See the risks" }));
    expect(screen.getByRole("region", { name: "S-05 Watch out for" })).toHaveFocus();
    expect(window.location.hash).toBe(before);
  });
});

describe("no invented values", () => {
  it.each(AUDITS)("%s: a null cost never shows as $0.00 or Rs. 0", (name) => {
    const result = auditFixture(name);
    const { container } = renderWorkspace(result);
    for (const line of result.costs.summary.lines) {
      const row = container.querySelector(`[id="line-${line.pricing_key}"]`);
      expect(row).not.toBeNull();
      if (line.net_cost_usd === null) {
        const cells = [...(row as HTMLElement).querySelectorAll("td")].map((td) => td.textContent ?? "");
        expect(cells.at(-1)).toMatch(/^unknown \(/);
        expect(cells.join(" ")).not.toMatch(/\$0\.00(?! \(within)|Rs\. 0/);
      }
    }
  });

  it.each(AUDITS)("%s: S-02 shows every API line, in API order, with the API amounts", (name) => {
    const result = auditFixture(name);
    const { container } = renderWorkspace(result);
    // The S-02 line rows only (not their detail rows or the composition bar's table view).
    const rows = [...container.querySelectorAll('[data-sheet="S-02"] tbody tr[id^="line-"]')];
    expect(rows.map((r) => r.id)).toEqual(result.costs.summary.lines.map((l) => `line-${l.pricing_key}`));
    for (const [i, line] of result.costs.summary.lines.entries()) {
      const cells = rows[i]?.querySelectorAll("td") ?? [];
      expect(cells[1]?.textContent).toBe(formatUsd(line.gross_cost_usd));
      if (line.status === "paid") expect(cells[2]?.textContent).toBe(formatUsd(line.net_cost_usd));
    }
  });

  it("S-03 lists the API components and connections, and says when the diagram was simplified", () => {
    const result = auditFixture("audit-preset-e-commerce-mvp");
    result.diagram.valid = false;
    renderWorkspace(result);
    const sheet = screen.getByRole("region", { name: "S-03 Architecture" });
    for (const c of result.audit.components) expect(sheet).toHaveTextContent(c.name);
    const connections = within(sheet).getAllByRole("listitem").filter((li) => li.closest("ol"));
    expect(connections.map((li) => li.textContent)).toEqual(result.diagram.text);
    expect(sheet).toHaveTextContent("Diagram simplified for safety.");
  });
});
