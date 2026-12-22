/**
 * One report chapter (redesign-shell-and-cost, Requirement 2): a section
 * holding its sheets, labelled by its level-2 title. The section can take
 * focus for in-page jumps; the strip scrolls to it under its own rule.
 */
import type { ReactNode } from "react";

import { CHAPTERS, chapterDomId, type ChapterId } from "./chapters";
import { FOCUS_RING } from "../ui/styles";

export interface ChapterProps {
  id: ChapterId;
  children: ReactNode;
}

export function Chapter({ id, children }: ChapterProps) {
  const domId = chapterDomId(id);
  const headingId = `${domId}-heading`;
  const name = CHAPTERS.find((c) => c.id === id)?.name ?? id;
  return (
    <section id={domId} aria-labelledby={headingId} data-chapter={id}>
      <h2 id={headingId} data-chapter-heading="" tabIndex={-1} className={FOCUS_RING}>
        {name}
      </h2>
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </section>
  );
}
