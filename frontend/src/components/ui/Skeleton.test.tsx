import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Skeleton } from "./Skeleton";

describe("Skeleton", () => {
  it("keeps its given size, is hidden from assistive technology and does not shimmer", () => {
    const { container } = render(<Skeleton width="100%" height={240} />);
    const block = container.firstElementChild as HTMLElement;
    expect(block.style.width).toBe("100%");
    expect(block.style.height).toBe("240px");
    expect(block).toHaveAttribute("aria-hidden", "true");
    expect(block).toHaveClass("bg-surface-2");
    expect(block.className).not.toMatch(/animate-/);
  });
});