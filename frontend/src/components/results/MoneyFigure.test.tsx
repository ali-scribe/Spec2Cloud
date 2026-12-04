import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MoneyFigure } from "./MoneyFigure";

function mockReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((media: string) => ({ media, matches: reduce && media.includes("reduce"), addEventListener() {}, removeEventListener() {} })),
  );
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("MoneyFigure", () => {
  it("crossfades between the old and new API strings only, over 180 ms", async () => {
    mockReducedMotion(false);
    const { container, rerender } = render(<MoneyFigure value="Rs. 1,000" name="pkr" />);
    const seen = new Set<string>();
    const record = () => {
      for (const span of container.querySelectorAll("[data-money]")) seen.add(span.textContent ?? "");
    };
    const observer = new MutationObserver(record);
    observer.observe(container, { subtree: true, childList: true, characterData: true });

    rerender(<MoneyFigure value="Rs. 4,200" name="pkr" />);
    record();
    expect(container.querySelector('[data-money="previous"]')).toHaveTextContent("Rs. 1,000");
    expect(container.querySelector('[data-money="previous"]')).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector('[data-money="current"]')).toHaveTextContent("Rs. 4,200");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(179);
    });
    expect(container.querySelector('[data-money="previous"]')).not.toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    record();
    observer.disconnect();
    expect(container.querySelector('[data-money="previous"]')).toBeNull();
    expect([...seen].sort()).toEqual(["Rs. 1,000", "Rs. 4,200"]);
  });

  it("swaps instantly under reduced motion", () => {
    mockReducedMotion(true);
    const { container, rerender } = render(<MoneyFigure value="Rs. 1,000" />);
    rerender(<MoneyFigure value="Rs. 4,200" />);
    expect(container.querySelector('[data-money="previous"]')).toBeNull();
    expect(container.textContent).toBe("Rs. 4,200");
  });

  it("exposes only the current value to assistive technology", () => {
    mockReducedMotion(false);
    const { container, rerender } = render(<MoneyFigure value="unknown" />);
    rerender(<MoneyFigure value="Rs. 0" />);
    const visible = [...container.querySelectorAll("[data-money]")].filter((el) => el.getAttribute("aria-hidden") !== "true");
    expect(visible.map((el) => el.textContent)).toEqual(["Rs. 0"]);
  });
});
