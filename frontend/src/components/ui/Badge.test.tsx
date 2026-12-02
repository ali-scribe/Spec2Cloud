import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Badge } from "./Badge";

describe("Badge", () => {
  it.each([
    ["neutral", "border-control"],
    ["warn", "border-warn"],
    ["danger", "border-danger"],
    ["free", "border-free"],
  ] as const)("%s is an outlined, non-interactive tag with text", (tone, border) => {
    const { container } = render(<Badge tone={tone}>fallback rate 278, not live</Badge>);
    const tag = container.firstElementChild;
    expect(tag?.tagName).toBe("SPAN");
    expect(tag).toHaveClass("border", border, "rounded-control", "h-5", "text-xs");
    expect(tag?.className).not.toMatch(/\bbg-/);
    expect(tag).toHaveTextContent("fallback rate 278, not live");
    expect(container.querySelector("button, a, [tabindex]")).toBeNull();
  });
});