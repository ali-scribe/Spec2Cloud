/**
 * Chapter strip (redesign-shell-and-cost, Requirements 3-5): the nav and its
 * four links with API status words, the plain-text no-result state, exactly
 * one aria-current with an opacity-crossfade marker, activation that focuses
 * the chapter title and never writes the URL hash, instant scrolling under
 * reduced motion, and the strip-height property published to the document.
 */
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildAuditView } from "../../lib/audit";
import { auditFixture } from "../../test/fixtures";
import { Chapter } from "./Chapter";
import { CHAPTERS, chapterDomId, chapterStatuses, type ChapterId } from "./chapters";
import { ChapterStrip } from "./ChapterStrip";

type ObserverCallback = (entries: { target: Element; isIntersecting: boolean }[]) => void;
let observerCallback: ObserverCallback | null = null;

function mockMedia(reduced: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((media: string) => ({
      media,
      matches: reduced && media.includes("prefers-reduced-motion: reduce"),
      addEventListener: () => {},
      removeEventListener: () => {},
    })),
  );
}

beforeEach(() => {
  observerCallback = null;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(cb: ObserverCallback) {
        observerCallback = cb;
      }
      observe() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.style.removeProperty("--s2c-strip-h");
});

function statusesOf(fixture = "audit-preset-lahore-food-rescue"): Record<ChapterId, string> {
  return chapterStatuses(buildAuditView(auditFixture(fixture)));
}

function renderStrip(statuses: Record<ChapterId, string> | null) {
  return render(
    <>
      <ChapterStrip statuses={statuses} />
      {CHAPTERS.map(({ id }) => (
        <Chapter key={id} id={id}>
          <p>{id} sheet content</p>
        </Chapter>
      ))}
    </>,
  );
}

describe("ChapterStrip with a result", () => {
  it("is a nav of four links whose accessible names pair each chapter with its status word", () => {
    const statuses = statusesOf();
    renderStrip(statuses);
    const nav = screen.getByRole("navigation", { name: "Report chapters" });
    const links = within(nav).getAllByRole("link");
    expect(links).toHaveLength(4);
    for (const [i, chapter] of CHAPTERS.entries()) {
      expect(links[i]).toHaveAccessibleName(`${chapter.name}: ${statuses[chapter.id]}`);
      expect(links[i]).toHaveAttribute("href", `#${chapterDomId(chapter.id)}`);
      expect(links[i]).toHaveAttribute("data-chapter-link", chapter.id);
    }
    expect(within(nav).getAllByRole("listitem")).toHaveLength(4);
    expect(nav.querySelector('[role="tablist"], [role="tab"], [role="tabpanel"]')).toBeNull();
    expect(nav).not.toHaveAttribute("aria-live");
  });

  it("marks exactly one chapter current, with the marker crossfading by class only", () => {
    renderStrip(statusesOf());
    const nav = screen.getByRole("navigation", { name: "Report chapters" });
    expect(nav.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
    const current = nav.querySelector('[aria-current="true"]') as HTMLElement;
    expect(current.getAttribute("data-chapter-link")).toBe("cost");
    const marker = current.querySelector("[data-marker]") as HTMLElement;
    expect(marker.getAttribute("aria-hidden")).toBe("true");
    expect(marker).toHaveClass("transition-[opacity]", "duration-(--s2c-dur-base)", "opacity-100");
    for (const other of nav.querySelectorAll("[data-chapter-link]")) {
      if (other === current) continue;
      expect(other.querySelector("[data-marker]")).toHaveClass("opacity-0");
      expect(other).not.toHaveAttribute("aria-current");
    }

    act(() =>
      observerCallback?.([
        { target: document.getElementById(chapterDomId("cost")) as Element, isIntersecting: false },
        { target: document.getElementById(chapterDomId("risks")) as Element, isIntersecting: true },
      ]),
    );
    const moved = nav.querySelector('[aria-current="true"]') as HTMLElement;
    expect(moved).not.toBe(current);
    expect(moved.getAttribute("data-chapter-link")).toBe("risks");
  });

  it("keeps Cost current when IntersectionObserver is missing", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    renderStrip(statusesOf());
    const nav = screen.getByRole("navigation", { name: "Report chapters" });
    expect(nav.querySelector('[aria-current="true"]')).toHaveTextContent("Cost");
  });

  it("activation focuses the chapter title, scrolls to the section and leaves the hash untouched", async () => {
    const user = userEvent.setup();
    renderStrip(statusesOf());
    const before = window.location.hash;
    await user.click(screen.getByRole("link", { name: /^Free path:/ }));
    expect(screen.getByRole("heading", { name: "Free path", level: 2 })).toHaveFocus();
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith(
      expect.objectContaining({ block: "start", behavior: "smooth" }),
    );
    expect(window.location.hash).toBe(before);
  });

  it("scrolls instantly under reduced motion", async () => {
    mockMedia(true);
    const user = userEvent.setup();
    renderStrip(statusesOf());
    await user.click(screen.getByRole("link", { name: /^Risks and assumptions:/ }));
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith(
      expect.objectContaining({ block: "start", behavior: "instant" }),
    );
  });

  it("publishes its rendered height as --s2c-strip-h and clears it on unmount", () => {
    const { unmount } = renderStrip(statusesOf());
    expect(document.documentElement.style.getPropertyValue("--s2c-strip-h")).toMatch(/^\d+(\.\d+)?px$/);
    unmount();
    expect(document.documentElement.style.getPropertyValue("--s2c-strip-h")).toBe("");
  });
});

describe("ChapterStrip before any result", () => {
  it("shows the four names as plain text with 'No result yet', no links and no digits", () => {
    renderStrip(null);
    const nav = screen.getByRole("navigation", { name: "Report chapters" });
    expect(within(nav).queryAllByRole("link")).toEqual([]);
    const items = [...nav.querySelectorAll("[data-chapter-item]")];
    expect(items.map((i) => i.getAttribute("data-chapter-item"))).toEqual(CHAPTERS.map((c) => c.id));
    for (const [i, item] of items.entries()) {
      expect(item).toHaveTextContent(CHAPTERS[i]?.name ?? "");
      expect(item).toHaveTextContent("No result yet");
    }
    expect(nav.textContent).not.toMatch(/\d/);
    expect(nav.querySelector("[aria-current]")).toBeNull();
    // The height property is published in this state too: the strip is shown.
    expect(document.documentElement.style.getPropertyValue("--s2c-strip-h")).toMatch(/^\d+(\.\d+)?px$/);
  });
});
