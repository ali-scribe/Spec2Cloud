/**
 * Task 16.1 overlay motion: Disclosure, Popover, Drawer and Tooltip enter
 * with opacity from 0.6 and a shift of at most 8 px; Disclosure, Popover and
 * Drawer keep their content (inert) until the exit ends; focus, keyboard and
 * semantics are unchanged; reduced motion is instant.
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ENTER_OPACITY, EXIT_MIN_MS, exitDurationMs } from "../../lib/animate";
import { DURATION_MS } from "../../lib/motion";
import { recordAnimations, stubReducedMotion, translatePx, type AnimateCall } from "../../test/animations";
import { Disclosure } from "./Disclosure";
import { Drawer } from "./Drawer";
import { Popover } from "./Popover";
import { Tooltip } from "./Tooltip";

let rec: ReturnType<typeof recordAnimations>;
beforeEach(() => {
  vi.useFakeTimers();
  stubReducedMotion(false);
  rec = recordAnimations();
});
afterEach(() => {
  rec.restore();
  vi.useRealTimers();
});

function expectEntrance(call: AnimateCall | undefined, duration: number) {
  expect(call).toBeDefined();
  expect(Number(call?.keyframes[0]?.opacity)).toBeGreaterThanOrEqual(ENTER_OPACITY);
  for (const px of translatePx(call?.keyframes ?? [])) expect(Math.abs(px)).toBeLessThanOrEqual(8);
  expect(call?.options).toMatchObject({ duration, iterations: 1 });
  for (const k of call?.keyframes ?? []) for (const key of Object.keys(k)) expect(["opacity", "transform"]).toContain(key);
}

describe("Disclosure motion", () => {
  it("does not animate on first render, animates on open, and keeps content inert until the exit ends", () => {
    render(
      <Disclosure title="Connections" count={2}>
        <p>A to B</p>
      </Disclosure>,
    );
    expect(rec.calls).toHaveLength(0);
    const button = screen.getByRole("button", { name: /Connections/ });
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("A to B")).toBeVisible();
    expectEntrance(rec.calls[0], DURATION_MS.base);
    expect(rec.calls[0]?.keyframes[0]?.transform).toBe("translateY(-4px)");

    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
    const panel = screen.getByText("A to B").parentElement as HTMLElement;
    expect(panel).not.toHaveAttribute("hidden");
    expect(panel).toHaveAttribute("inert");
    expect(rec.calls[1]?.options.duration).toBe(exitDurationMs("base", false));
    act(() => vi.advanceTimersByTime(exitDurationMs("base", false)));
    expect(screen.getByText("A to B")).not.toBeVisible();
  });

  it("reduced motion: a disclosure that starts open closes at once with no animation", () => {
    stubReducedMotion(true);
    render(
      <Disclosure title="Connections" defaultOpen>
        <p>A to B</p>
      </Disclosure>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Connections/ }));
    expect(screen.getByText("A to B")).not.toBeVisible();
    expect(rec.calls).toHaveLength(0);
  });

  it("reduced motion: opening and closing are immediate, never inert, and nothing animates", () => {
    stubReducedMotion(true);
    render(
      <Disclosure title="Connections" count={1}>
        <p>A to B</p>
      </Disclosure>,
    );
    const button = screen.getByRole("button", { name: /Connections/ });
    const panel = screen.getByText("A to B").parentElement as HTMLElement;
    expect(button).toHaveAttribute("aria-controls", panel.id);

    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("A to B")).toBeVisible();
    expect(panel).not.toHaveAttribute("inert");
    expect(panel).not.toHaveAttribute("hidden");

    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(panel).toHaveAttribute("hidden");
    expect(panel).not.toHaveAttribute("inert");
    expect(rec.calls).toHaveLength(0);
  });
});

describe("Popover motion", () => {
  it("enters over fast, keeps focus and Esc behaviour, and exits in about 100 ms while inert", () => {
    render(
      <Popover label="About Priced services" title="Priced services">
        costs.coverage.priced_services
      </Popover>,
    );
    const opener = screen.getByRole("button", { name: "About Priced services" });
    fireEvent.click(opener);
    const panel = screen.getByRole("dialog", { name: "Priced services" });
    expect(panel).toHaveFocus();
    expectEntrance(rec.calls[0], DURATION_MS.fast);

    fireEvent.keyDown(panel, { key: "Escape" });
    expect(opener).toHaveFocus();
    expect(opener).toHaveAttribute("aria-expanded", "false");
    expect(panel).toHaveAttribute("inert");
    expect(rec.calls[1]?.options.duration).toBe(EXIT_MIN_MS);
    act(() => vi.advanceTimersByTime(EXIT_MIN_MS));
    expect(screen.queryByText("costs.coverage.priced_services")).toBeNull();
  });

  it("reduced motion: Esc removes the panel at once, focus returns to the opener, and nothing animates", () => {
    stubReducedMotion(true);
    render(
      <Popover label="About Priced services" title="Priced services">
        costs.coverage.priced_services
      </Popover>,
    );
    const opener = screen.getByRole("button", { name: "About Priced services" });
    fireEvent.click(opener);
    const panel = screen.getByRole("dialog", { name: "Priced services" });
    expect(panel).toHaveFocus();
    expect(panel).not.toHaveAttribute("inert");
    fireEvent.keyDown(panel, { key: "Escape" });
    // No timer is needed: the panel is gone in the same update.
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText("costs.coverage.priced_services")).toBeNull();
    expect(opener).toHaveFocus();
    expect(opener).toHaveAttribute("aria-expanded", "false");
    expect(rec.calls).toHaveLength(0);
  });

  it("an outside click still closes it", () => {
    render(
      <>
        <Popover label="About" title="T">
          body
        </Popover>
        <button type="button">Outside</button>
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "About" }));
    fireEvent.pointerDown(screen.getByRole("button", { name: "Outside" }));
    act(() => vi.advanceTimersByTime(EXIT_MIN_MS));
    expect(screen.queryByText("body")).toBeNull();
  });
});

function DrawerHarness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open detail
      </button>
      <Drawer open={open} onClose={() => setOpen(false)} title="FastAPI backend">
        <button type="button">Show cost in Line items</button>
      </Drawer>
    </>
  );
}

describe("Drawer motion", () => {
  it("enters over slow from 8 px, exits in about 180 ms, and cannot be used while closing", () => {
    render(<DrawerHarness />);
    const opener = screen.getByRole("button", { name: "Open detail" });
    opener.focus();
    fireEvent.click(opener);
    const drawer = screen.getByRole("dialog", { name: "FastAPI backend" });
    expect(screen.getByRole("heading", { name: "FastAPI backend" })).toHaveFocus();
    expectEntrance(rec.calls[0], DURATION_MS.slow);
    expect(rec.calls[0]?.keyframes[0]?.transform).toBe("translateX(8px)");

    fireEvent.keyDown(drawer, { key: "Escape" });
    expect(opener).toHaveFocus();
    expect(drawer).toHaveAttribute("inert");
    // A second Esc while it animates out does nothing.
    fireEvent.keyDown(drawer, { key: "Escape" });
    const exit = exitDurationMs("slow", false);
    expect(exit).toBeGreaterThanOrEqual(175);
    expect(exit).toBeLessThanOrEqual(185);
    expect(rec.calls[1]?.options.duration).toBe(exit);
    act(() => vi.advanceTimersByTime(exit));
    expect(document.querySelector("aside")).toBeNull();
  });

  it("unmounting during the exit cancels its animation", () => {
    const view = render(<DrawerHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Open detail" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    view.unmount();
    for (const c of rec.calls) expect(c.cancel).toHaveBeenCalled();
  });

  it("reduced motion: no animation and it closes at once", () => {
    stubReducedMotion(true);
    render(<DrawerHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Open detail" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(document.querySelector("aside")).toBeNull();
    expect(rec.calls).toHaveLength(0);
  });
});

describe("Tooltip motion", () => {
  it("enters over fast on focus, keeps its description link, closes with Esc at once", () => {
    render(
      <Tooltip content="Cloud Run · Compute">
        <button type="button">Cloud Run</button>
      </Tooltip>,
    );
    const trigger = screen.getByRole("button", { name: "Cloud Run" });
    fireEvent.focus(trigger);
    const tip = screen.getByRole("tooltip");
    expect(tip).toHaveAttribute("data-open", "true");
    expect(trigger).toHaveAccessibleDescription("Cloud Run · Compute");
    expectEntrance(rec.calls[0], DURATION_MS.fast);
    fireEvent.keyDown(trigger, { key: "Escape" });
    expect(tip).toHaveAttribute("data-open", "false");
    expect(rec.calls[0]?.cancel).toHaveBeenCalled();
  });

  it("reduced motion: opens with no animation and the text stays in the reading order", () => {
    stubReducedMotion(true);
    render(
      <Tooltip content="Cloud Run · Compute">
        <button type="button">Cloud Run</button>
      </Tooltip>,
    );
    fireEvent.focus(screen.getByRole("button", { name: "Cloud Run" }));
    expect(screen.getByRole("tooltip")).toHaveAttribute("data-open", "true");
    expect(rec.calls).toHaveLength(0);
  });
});
