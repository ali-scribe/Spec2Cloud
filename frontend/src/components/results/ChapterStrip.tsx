/**
 * Sticky chapter strip (redesign-shell-and-cost, Requirements 3-5): in-page
 * navigation over the four chapters with a status word each, from
 * chapterStatuses(). Before any result exists the four names render as plain
 * text with "No result yet" and no link. Activation focuses the chapter's
 * level-2 title and scrolls to the section, without touching the URL hash,
 * which is reserved for the Selection. The current chapter comes from an
 * IntersectionObserver and is UI state only. The strip publishes its rendered
 * height as --s2c-strip-h on the document root, so scroll margins and padding
 * cannot drift from the real bar. The marker is a class-based opacity
 * crossfade over the base duration; it never slides and needs no motion-audit
 * exception.
 */
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";

import { prefersReducedMotion } from "../../lib/motion";
import { FOCUS_RING, MIN_TARGET, cx } from "../ui/styles";
import { CHAPTERS, NO_RESULT_STATUS, chapterDomId, type ChapterId } from "./chapters";

/** The chapter whose section is in view, from IntersectionObserver; Cost where it is missing. */
export function useCurrentChapter(enabled = true): ChapterId {
  const [current, setCurrent] = useState<ChapterId>("cost");
  useEffect(() => {
    if (!enabled || typeof IntersectionObserver === "undefined") return;
    const visible = new Set<ChapterId>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = CHAPTERS.find((c) => chapterDomId(c.id) === entry.target.id)?.id;
          if (!id) continue;
          if (entry.isIntersecting) visible.add(id);
          else visible.delete(id);
        }
        const first = CHAPTERS.find((c) => visible.has(c.id));
        if (first) setCurrent(first.id);
      },
      { rootMargin: "0px 0px -60% 0px" },
    );
    for (const chapter of CHAPTERS) {
      const element = document.getElementById(chapterDomId(chapter.id));
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [enabled]);
  return current;
}

function jumpTo(id: ChapterId, event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
  const heading = document.getElementById(`${chapterDomId(id)}-heading`);
  heading?.focus({ preventScroll: true });
  document.getElementById(chapterDomId(id))?.scrollIntoView?.({
    block: "start",
    behavior: prefersReducedMotion() ? "instant" : "smooth",
  });
}

export function ChapterStrip({ statuses }: { statuses: Record<ChapterId, string> | null }) {
  const current = useCurrentChapter(statuses !== null);
  const navRef = useRef<HTMLElement>(null);

  // Publish the strip's rendered height; 0 (property removed) once it unmounts.
  useLayoutEffect(() => {
    const element = navRef.current;
    const root = document.documentElement;
    const publish = () => root.style.setProperty("--s2c-strip-h", `${element?.getBoundingClientRect().height ?? 0}px`);
    publish();
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined" && element) {
      observer = new ResizeObserver(publish);
      observer.observe(element);
    }
    return () => {
      observer?.disconnect();
      root.style.removeProperty("--s2c-strip-h");
    };
  }, []);

  const words: Record<ChapterId, string> = statuses ?? NO_RESULT_STATUS;
  return (
    <nav
      ref={navRef}
      aria-label="Report chapters"
      data-chapter-strip=""
      className="sticky top-0 z-10 border-b border-rule bg-surface py-2"
    >
      <ol className="grid grid-cols-4 gap-2">
        {CHAPTERS.map(({ id, name }) => {
          const status = words[id];
          const isCurrent = statuses !== null && id === current;
          const item =
            statuses === null ? (
              <span className="flex min-h-6 flex-col items-start px-2 py-1 text-left" data-chapter-item={id}>
                <span className="text-sm font-semibold">{name}</span>
                <span className="text-xs text-text-2">{status}</span>
              </span>
            ) : (
              <a
                href={`#${chapterDomId(id)}`}
                onClick={(event) => jumpTo(id, event)}
                aria-current={isCurrent ? "true" : undefined}
                aria-label={`${name}: ${status}`}
                data-chapter-link={id}
                className={cx(
                  "relative flex min-h-6 flex-col items-start rounded-control px-2 py-1 text-left text-text no-underline hover:underline",
                  MIN_TARGET,
                  FOCUS_RING,
                )}
              >
                <span className="text-sm font-semibold">{name}</span>
                <span className="text-xs text-text-2">{status}</span>
                <span
                  data-marker=""
                  aria-hidden="true"
                  className={cx(
                    "absolute inset-x-0 -bottom-0.5 h-0.5 bg-ink transition-[opacity] duration-(--s2c-dur-base)",
                    isCurrent ? "opacity-100" : "opacity-0",
                  )}
                />
              </a>
            );
          return (
            <li key={id} className="relative min-w-0">
              {item}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
