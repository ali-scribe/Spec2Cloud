/**
 * useFlipList (redesign-shell-and-cost, Requirement 9): after the DOM order
 * changes at once, only groups that moved animate, each with translateY only
 * over the slow token; a group's row and its detail row animate together; at
 * most 15 groups animate (more animates none); reduced motion animates
 * nothing; animations cancel on unmount; and a group's elements keep their
 * DOM nodes across a reorder.
 *
 * jsdom has no layout, so each group's row carries its top as data-top, and
 * getBoundingClientRect is stubbed to read it, exactly as the hook measures
 * the first element of each data-flip-id group.
 */
import { act, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Fragment, useRef, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useFlipList } from "./animate";
import { DURATION_MS, EASING } from "./motion";

type Calls = { el: Element; frames: Keyframe[]; options: { duration?: number; easing?: string } };

let animateCalls: Calls[] = [];
let cancels: ReturnType<typeof vi.fn>[] = [];

function List({ order, enabled = true }: { order: string[]; enabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  if (enabled) useFlipList({ root: ref, ids: order });
  return (
    <div ref={ref} data-list="">
      {order.map((id, index) => (
        <Fragment key={id}>
          <p data-flip-id={id} data-row={id} data-top={String(index * 10)}>
            {id}
          </p>
          <p data-flip-id={id} data-detail={id}>
            {id} details
          </p>
        </Fragment>
      ))}
    </div>
  );
}

function mount(order: string[]) {
  return render(<List order={order} />);
}

beforeEach(() => {
  animateCalls = [];
  cancels = [];
  vi.stubGlobal(
    "matchMedia",
    vi.fn((media: string) => ({ media, matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
  );
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const top = Number((this as HTMLElement).dataset?.top ?? 0) || 0;
    return { top, bottom: top, left: 0, right: 0, width: 0, height: 0, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
  };
  Element.prototype.animate = function (this: Element, frames: Keyframe[], options: { duration?: number; easing?: string }) {
    animateCalls.push({ el: this, frames, options });
    const cancel = vi.fn();
    cancels.push(cancel);
    return { cancel } as unknown as Animation;
  };
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete (Element.prototype as unknown as { animate?: unknown }).animate;
});

describe("useFlipList", () => {
  it("animates nothing on first render or when the order is unchanged", () => {
    const view = mount(["a", "b", "c", "d"]);
    expect(animateCalls).toEqual([]);
    view.rerender(<List order={["a", "b", "c", "d"]} />);
    expect(animateCalls).toEqual([]);
  });

  it("animates only the groups that moved, row and details together, translateY only over slow", () => {
    const view = mount(["a", "b", "c", "d"]);
    view.rerender(<List order={["d", "b", "c", "a"]} />);
    // Moved: a (top 30 -> 0) and d (top 0 -> 30); b and c keep their tops.
    expect(animateCalls).toHaveLength(4);
    const movedRows = animateCalls
      .map((c) => (c.el as HTMLElement).dataset.row ?? (c.el as HTMLElement).dataset.detail)
      .sort();
    expect(movedRows).toEqual(["a", "a", "d", "d"]);
    const transforms = new Set(animateCalls.map((c) => String(c.frames[0]?.transform)));
    expect(transforms).toEqual(new Set(["translateY(-30px)", "translateY(30px)"]));
    for (const call of animateCalls) {
      expect(call.frames[1]?.transform).toBe("none");
      expect(call.frames[0]).not.toHaveProperty("opacity");
      expect(call.options.duration).toBe(DURATION_MS.slow);
      expect(call.options.easing).toBe(EASING.standard);
    }
  });

  it("animates none when more than 15 groups would move", () => {
    const order = Array.from({ length: 16 }, (_, i) => `id_${i}`);
    const view = mount(order);
    view.rerender(<List order={[...order].reverse()} />);
    expect(animateCalls).toEqual([]);
  });

  it("animates none under reduced motion", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((media: string) => ({
        media,
        matches: media.includes("prefers-reduced-motion: reduce"),
        addEventListener: () => {},
        removeEventListener: () => {},
      })),
    );
    const view = mount(["a", "b", "c", "d"]);
    view.rerender(<List order={["d", "b", "c", "a"]} />);
    expect(animateCalls).toEqual([]);
  });

  it("cancels its animations on unmount", () => {
    const view = mount(["a", "b", "c", "d"]);
    view.rerender(<List order={["d", "b", "c", "a"]} />);
    expect(cancels).toHaveLength(4);
    view.unmount();
    for (const cancel of cancels) expect(cancel).toHaveBeenCalled();
  });

  it("keeps each group's DOM nodes across a reorder", () => {
    const view = mount(["a", "b", "c", "d"]);
    const rowBefore = document.querySelector('[data-row="a"]');
    const detailBefore = document.querySelector('[data-detail="a"]');
    view.rerender(<List order={["d", "c", "b", "a"]} />);
    expect(document.querySelector('[data-row="a"]')).toBe(rowBefore);
    expect(document.querySelector('[data-detail="a"]')).toBe(detailBefore);
  });
});
