/**
 * Chapters (redesign-shell-and-cost, Requirements 2.1-2.2, 4.1-4.6):
 * the six sheets partition into the four chapters in the approved order,
 * and the chapter status words are built from AuditView fields only. The
 * literal cases read their expected numbers from the captured fixture JSON
 * fields (documented beside each assertion), not through buildAuditView.
 */
import { describe, expect, it } from "vitest";

import { buildAuditView } from "../../lib/audit";
import { diagramWasReplaced } from "../../lib/diagramNotices";
import { formatQuantity } from "../../lib/format";
import { auditFixture } from "../../test/fixtures";
import {
  CHAPTERS,
  NO_RESULT_STATUS,
  chapterDomId,
  chapterOf,
  chapterOrderOfSheets,
  chapterStatuses,
  type ChapterId,
} from "./chapters";
import { SHEETS, type SheetId } from "./sheets";

const AUDITS = [
  "audit-preset-campus-carpool-fyp",
  "audit-preset-lahore-food-rescue",
  "audit-preset-lahore-food-rescue-20000",
  "audit-preset-e-commerce-mvp-20000",
  "audit-gemini-fallback",
] as const;

const EXPECTED_PARTITION: Record<ChapterId, SheetId[]> = {
  cost: ["S-01", "S-02"],
  architecture: ["S-03"],
  "free-path": ["S-04"],
  risks: ["S-05", "S-06"],
};

describe("chapters", () => {
  it("lists the four chapters in the approved order with stable DOM ids", () => {
    expect(CHAPTERS.map((c) => c.id)).toEqual(["cost", "architecture", "free-path", "risks"]);
    expect(CHAPTERS.map((c) => c.name)).toEqual(["Cost", "Architecture", "Free path", "Risks and assumptions"]);
    for (const chapter of CHAPTERS) expect(chapterDomId(chapter.id)).toBe(`chapter-${chapter.id}`);
  });

  it("every sheet maps to exactly one chapter, and the sheet order yields the chapter order", () => {
    for (const sheet of SHEETS) expect(EXPECTED_PARTITION[chapterOf(sheet.id)]).toContain(sheet.id);
    expect(Object.values(EXPECTED_PARTITION).flat()).toHaveLength(SHEETS.length);
    expect(chapterOrderOfSheets()).toEqual(CHAPTERS.map((c) => c.id));
    for (const [chapter, sheets] of Object.entries(EXPECTED_PARTITION)) {
      expect(SHEETS.filter((s) => chapterOf(s.id) === chapter).map((s) => s.id)).toEqual(sheets);
    }
  });

  it.each(AUDITS)("%s: status words come from AuditView fields only", (name) => {
    const result = auditFixture(name);
    const view = buildAuditView(result);
    const statuses = chapterStatuses(view);
    const coverage = view.costs.coverage;
    expect(statuses.cost).toBe(
      `${coverage.priced} of ${coverage.total} services priced${view.costs.isComplete ? "" : ", partial"}`,
    );
    const simplified = !view.diagram.valid || diagramWasReplaced(view.attribution.notices);
    expect(statuses.architecture).toBe(
      simplified ? "diagram simplified for safety" : `${formatQuantity(view.components.length)} components`,
    );
    expect(statuses["free-path"]).toBe(`${formatQuantity(view.freeTierPath.length)} steps`);
    expect(["HIGH", "MEDIUM", "LOW"]).toContain(statuses.risks);
    expect(Object.keys(statuses)).toEqual(CHAPTERS.map((c) => c.id));
  });

  it("campus carpool, a complete result, reads exactly these literal status words", () => {
    // Fixture fields (tests/e2e/fixtures/deterministic/audit-preset-campus-carpool-fyp.json):
    // coverage.priced_services 4, coverage.total_services 4, summary.has_unknown false,
    // audit.components length 5, audit.free_tier_path length 3, highest_severity "High",
    // diagram.valid true, notices empty.
    const statuses = chapterStatuses(buildAuditView(auditFixture("audit-preset-campus-carpool-fyp")));
    expect(statuses.cost).toBe("4 of 4 services priced");
    expect(statuses.architecture).toBe("5 components");
    expect(statuses["free-path"]).toBe("3 steps");
    expect(statuses.risks).toBe("HIGH");
  });

  it("lahore food rescue, a partial result, reads exactly these literal status words", () => {
    // Fixture fields (audit-preset-lahore-food-rescue.json):
    // coverage.priced_services 3, coverage.total_services 4, summary.has_unknown true,
    // audit.components length 5, audit.free_tier_path length 3, highest_severity "High".
    const statuses = chapterStatuses(buildAuditView(auditFixture("audit-preset-lahore-food-rescue")));
    expect(statuses.cost).toBe("3 of 4 services priced, partial");
    expect(statuses.architecture).toBe("5 components");
    expect(statuses["free-path"]).toBe("3 steps");
    expect(statuses.risks).toBe("HIGH");
  });

  it("one component and one free-path step read as singular counts", () => {
    const result = auditFixture("audit-preset-campus-carpool-fyp");
    result.audit.components = [result.audit.components[0] as (typeof result.audit.components)[number]];
    result.audit.free_tier_path = [result.audit.free_tier_path[0] as (typeof result.audit.free_tier_path)[number]];
    const statuses = chapterStatuses(buildAuditView(result));
    expect(statuses.architecture).toBe("1 component");
    expect(statuses["free-path"]).toBe("1 step");
    expect(statuses.cost).toBe("4 of 4 services priced");
  });

  it("before any result, every chapter shows 'No result yet' and nothing else", () => {
    expect(Object.keys(NO_RESULT_STATUS)).toEqual(CHAPTERS.map((c) => c.id));
    for (const status of Object.values(NO_RESULT_STATUS)) expect(status).toBe("No result yet");
  });
});
