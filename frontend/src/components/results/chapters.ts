/**
 * The four report chapters (redesign-shell-and-cost, Requirement 2;
 * DESIGN-SYSTEM.md 20.2): the chapter table, the sheet-to-chapter mapping and
 * the chapter status words. Status words are API values shown as sent, or the
 * length of an API list; none is computed here. `formatCount` is shared with
 * sheets.ts so the rail and the strip never word the same count differently.
 */
import type { AuditView } from "../../lib/audit";
import { diagramWasReplaced } from "../../lib/diagramNotices";
import { formatQuantity } from "../../lib/format";
import { SHEETS, type SheetId } from "./sheets";

export const CHAPTERS = [
  { id: "cost", name: "Cost" },
  { id: "architecture", name: "Architecture" },
  { id: "free-path", name: "Free path" },
  { id: "risks", name: "Risks and assumptions" },
] as const;

export type ChapterId = (typeof CHAPTERS)[number]["id"];

/** DOM id of a chapter section, for example "chapter-cost". */
export function chapterDomId(id: ChapterId): string {
  return `chapter-${id}`;
}

const CHAPTER_OF_SHEET: Readonly<Record<SheetId, ChapterId>> = {
  "S-01": "cost",
  "S-02": "cost",
  "S-03": "architecture",
  "S-04": "free-path",
  "S-05": "risks",
  "S-06": "risks",
};

/** The chapter a sheet belongs to. Unknown ids are a type error at compile time. */
export function chapterOf(sheetId: SheetId): ChapterId {
  return CHAPTER_OF_SHEET[sheetId];
}

/** Statuses shown before any result exists (Requirement 4.6). */
export const NO_RESULT_STATUS: Readonly<Record<ChapterId, string>> = {
  cost: "No result yet",
  architecture: "No result yet",
  "free-path": "No result yet",
  risks: "No result yet",
};

/** "3 components", "1 step": API counts in words, shared with sheetStatuses(). */
export function formatCount(n: number, one: string, many: string): string {
  return `${formatQuantity(n)} ${n === 1 ? one : many}`;
}

/**
 * Status words for the chapter strip (Requirement 4), from the AuditView only:
 * coverage numbers, has_unknown, diagram validity and notices, list lengths
 * and the highest severity word. No money arithmetic.
 */
export function chapterStatuses(view: AuditView): Record<ChapterId, string> {
  const costs = view.costs;
  const cost = `${costs.coverage.priced} of ${costs.coverage.total} services priced${costs.isComplete ? "" : ", partial"}`;
  const diagramSimplified = !view.diagram.valid || diagramWasReplaced(view.attribution.notices);
  return {
    cost,
    architecture: diagramSimplified ? "diagram simplified for safety" : formatCount(view.components.length, "component", "components"),
    "free-path": formatCount(view.freeTierPath.length, "step", "steps"),
    risks: view.highestSeverity.word,
  };
}

/** Chapter ids in sheet order, deduplicated: ["cost", "architecture", "free-path", "risks"]. */
export function chapterOrderOfSheets(): ChapterId[] {
  const seen: ChapterId[] = [];
  for (const sheet of SHEETS) {
    const id = chapterOf(sheet.id);
    if (!seen.includes(id)) seen.push(id);
  }
  return seen;
}
