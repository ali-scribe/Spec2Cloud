/**
 * S-06 Easy to miss (Requirements 4.11, 15.9, 15.14; DESIGN-SYSTEM.md 8.7):
 * what is not in the total, built only from API fields and grouped in
 * disclosures with counts: lines without a known cost (each linked to its
 * S-02 row), ignored pricing keys, notes, assumptions and the fallback-rate
 * warning. Every string is untrusted API text and renders as text.
 */
import type { HiddenCostTraps } from "../../lib/audit";
import { Disclosure } from "../ui/Disclosure";
import { EvidenceMarker } from "../ui/EvidenceMarker";
import { JumpLink } from "./JumpLink";
import { Sheet } from "./Sheet";
import { lineRowId } from "./sheets";

export const GROUP_TITLES = {
  unknownLines: "Lines without a known cost",
  droppedKeys: "Ignored pricing keys",
  notes: "Notes",
  assumptions: "Assumptions",
  fallbackRate: "Exchange rate",
} as const;

export const INTRO = "These are not in the known total, or they change how far you can rely on it.";
const NONE = "None in this result.";

function TextList({ items, mono = false }: { items: readonly string[]; mono?: boolean }) {
  if (items.length === 0) return <p className="text-sm text-text-2">{NONE}</p>;
  return (
    <ul className={`list-disc space-y-1 pl-6 text-sm ${mono ? "font-mono" : ""}`}>
      {items.map((item, index) => (
        <li key={`${item}-${index}`}>{item}</li>
      ))}
    </ul>
  );
}

export function SheetHiddenCosts({ traps }: { traps: HiddenCostTraps }) {
  return (
    <Sheet id="S-06">
      <p className="max-w-prose text-sm text-text">{INTRO}</p>
      <div className="mt-3 flex flex-col divide-y divide-rule">
        <div className="py-2">
          <Disclosure title={GROUP_TITLES.unknownLines} count={traps.unknownLines.length}>
            {traps.unknownLines.length === 0 ? (
              <p className="text-sm text-text-2">{NONE}</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {traps.unknownLines.map((line) => (
                  <li key={line.pricingKey} className="flex flex-col gap-1">
                    <JumpLink targetId={lineRowId(line.pricingKey)}>
                      {line.service}, {line.item}
                    </JumpLink>
                    <EvidenceMarker status={line.status} />
                  </li>
                ))}
              </ul>
            )}
          </Disclosure>
        </div>
        <div className="py-2">
          <Disclosure title={GROUP_TITLES.droppedKeys} count={traps.droppedKeys.length}>
            <TextList items={traps.droppedKeys} mono />
          </Disclosure>
        </div>
        <div className="py-2">
          <Disclosure title={GROUP_TITLES.notes} count={traps.notes.length}>
            <TextList items={traps.notes} />
          </Disclosure>
        </div>
        <div className="py-2">
          <Disclosure title={GROUP_TITLES.assumptions} count={traps.assumptions.length}>
            <TextList items={traps.assumptions} />
          </Disclosure>
        </div>
        <div className="py-2">
          <Disclosure title={GROUP_TITLES.fallbackRate} count={traps.fallbackRate ? 1 : 0}>
            {traps.fallbackRate ? (
              <p className="text-sm text-text" data-fallback-rate="">
                The PKR figures use a fallback exchange rate: {traps.fallbackRate}.
              </p>
            ) : (
              <p className="text-sm text-text-2">{NONE}</p>
            )}
          </Disclosure>
        </div>
      </div>
    </Sheet>
  );
}
