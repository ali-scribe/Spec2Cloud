/**
 * Sheet index rail (Requirement 8.4; DESIGN-SYSTEM.md 6.1): from 1440 px, a
 * sticky in-page navigation listing S-01 to S-06 with a status word each, and
 * aria-current on the sheet in view. Below 1440 px it is not rendered (the
 * sheets are reached by scrolling). Links move focus without changing the
 * URL hash, which is reserved for the Selection.
 */
import { useEffect, useState } from "react";

import { JumpLink } from "../results/JumpLink";
import { SHEETS, sheetDomId, type SheetId } from "../results/sheets";
import { cx } from "../ui/styles";

export const RAIL_QUERY = "(min-width: 90rem)";

function railQuery(): MediaQueryList | null {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(RAIL_QUERY) : null;
}

function useWideScreen(): boolean {
  const [wide, setWide] = useState(() => railQuery()?.matches ?? false);
  useEffect(() => {
    const query = railQuery();
    if (!query) return;
    const onChange = () => setWide(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return wide;
}

/** The sheet whose section is in view, from IntersectionObserver; S-01 where it is missing. */
function useCurrentSheet(enabled: boolean): SheetId {
  const [current, setCurrent] = useState<SheetId>("S-01");
  useEffect(() => {
    if (!enabled || typeof IntersectionObserver === "undefined") return;
    const visible = new Set<SheetId>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = SHEETS.find((s) => sheetDomId(s.id) === entry.target.id)?.id;
          if (!id) continue;
          if (entry.isIntersecting) visible.add(id);
          else visible.delete(id);
        }
        const first = SHEETS.find((s) => visible.has(s.id));
        if (first) setCurrent(first.id);
      },
      { rootMargin: "0px 0px -60% 0px" },
    );
    for (const sheet of SHEETS) {
      const element = document.getElementById(sheetDomId(sheet.id));
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [enabled]);
  return current;
}

export function SheetIndexRail({ statuses }: { statuses: Record<SheetId, string> }) {
  const wide = useWideScreen();
  const current = useCurrentSheet(wide);
  if (!wide) return null;
  return (
    <nav aria-label="Result sheets" className="sticky top-4">
      <ol className="flex flex-col gap-1 border-l border-rule">
        {SHEETS.map((sheet) => {
          const isCurrent = sheet.id === current;
          return (
            <li key={sheet.id}>
              <span aria-current={isCurrent ? "true" : undefined} className={cx("-ml-px flex border-l-2 pl-3", isCurrent ? "border-ink" : "border-transparent")}>
                <JumpLink targetId={sheetDomId(sheet.id)} className="flex-col items-start py-1 text-sm text-text no-underline hover:underline">
                  <span>
                    <span className="font-mono text-xs text-text-2">{sheet.id}</span> {sheet.name}
                  </span>
                  <span className="sr-only">, </span>
                  <span className="text-xs text-text-2">{statuses[sheet.id]}</span>
                </JumpLink>
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
