/**
 * The six result sheets in the order of Requirement 4.13 and their index-rail
 * status words (DESIGN-SYSTEM.md 6.1, 6.2). Status words count items the API
 * sent; they never compute money.
 */
import type { AuditView } from "../../lib/audit";
import { formatQuantity } from "../../lib/format";

export const SHEETS = [
  { id: "S-01", name: "Summary" },
  { id: "S-02", name: "Line items" },
  { id: "S-03", name: "Architecture" },
  { id: "S-04", name: "Free path" },
  { id: "S-05", name: "Watch out for" },
  { id: "S-06", name: "Easy to miss" },
] as const;

export type SheetId = (typeof SHEETS)[number]["id"];

/** DOM id of a sheet's section, for example "sheet-s-01". */
export function sheetDomId(id: SheetId): string {
  return `sheet-${id.toLowerCase()}`;
}

/** DOM id of a cost line's row in S-02, so S-06 can point to it. */
export function lineRowId(pricingKey: string): string {
  return `line-${pricingKey}`;
}

function count(n: number, one: string, many: string): string {
  return `${formatQuantity(n)} ${n === 1 ? one : many}`;
}

/** Number of entries S-06 lists (one per unknown line, key, note, assumption and the fallback rate). */
export function easyToMissCount(view: AuditView): number {
  const t = view.traps;
  return t.unknownLines.length + t.droppedKeys.length + t.notes.length + t.assumptions.length + (t.fallbackRate ? 1 : 0);
}

export function sheetStatuses(view: AuditView): Record<SheetId, string> {
  const unknown = view.costs.unknownLines.length;
  return {
    "S-01": view.costs.isComplete ? "complete" : "partial",
    "S-02": unknown > 0 ? count(unknown, "unknown", "unknown") : "all priced",
    "S-03": count(view.components.length, "component", "components"),
    "S-04": count(view.freeTierPath.length, "step", "steps"),
    "S-05": view.highestSeverity.word,
    "S-06": count(easyToMissCount(view), "item", "items"),
  };
}
