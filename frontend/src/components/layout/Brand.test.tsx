/**
 * Brand (redesign-type-and-brand, Requirement 11): the Logomark as an inline
 * SVG in currentColor, the "Spec2Cloud" wordmark as text, one accessible name,
 * and no decorative effect in the mark.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BRAND_NAME, Brand, LOGOMARK_PATHS } from "./Brand";

/** Markup fragments the flat mark must never contain (Requirement 11.3). */
const FORBIDDEN = ["lineargradient", "radialgradient", "<filter", "filter=", "<mask", "mask=", "opacity", "<script", "<animate", "href", "url("];

describe("Brand", () => {
  it("renders the mark as an inline SVG and the wordmark as text, named once", () => {
    const { container } = render(<Brand />);
    const svgs = container.querySelectorAll("svg");
    expect(svgs).toHaveLength(1);
    expect(svgs[0]).toHaveAttribute("aria-hidden", "true");
    expect(svgs[0]).not.toHaveAttribute("role");
    expect(svgs[0]).not.toHaveAttribute("aria-label");
    expect(screen.getByText(BRAND_NAME).tagName).toBe("SPAN");
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.textContent).toBe(BRAND_NAME);
  });

  it("without the wordmark, the mark carries the name and no text is shown", () => {
    const { container } = render(<Brand wordmark={false} />);
    expect(screen.getByRole("img", { name: BRAND_NAME }).tagName.toLowerCase()).toBe("svg");
    expect(container.textContent).toBe("");
  });

  it("draws the shared paths in currentColor only", () => {
    const { container } = render(<Brand />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("viewBox", "0 0 32 32");
    expect(svg).toHaveAttribute("stroke", "currentColor");
    expect(svg).toHaveAttribute("fill", "none");
    expect([...container.querySelectorAll("path")].map((p) => p.getAttribute("d"))).toEqual([...LOGOMARK_PATHS]);
    const markup = svg?.outerHTML ?? "";
    expect(markup).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
    for (const attr of ["fill", "stroke"]) {
      for (const el of container.querySelectorAll(`svg [${attr}]`)) expect(el.getAttribute(attr)).toMatch(/^(currentColor|none)$/);
    }
  });

  it("contains no gradient, filter, mask, opacity, script, animation or external reference", () => {
    const { container } = render(<Brand />);
    const markup = (container.querySelector("svg")?.outerHTML ?? "").toLowerCase();
    expect(FORBIDDEN.filter((f) => markup.includes(f))).toEqual([]);
  });

  it("the forbidden-markup check fires on a decorated mark", () => {
    const decorated = '<svg><linearGradient id="g"/><path fill="url(#g)" opacity="0.5"/></svg>'.toLowerCase();
    expect(FORBIDDEN.filter((f) => decorated.includes(f))).toEqual(["lineargradient", "opacity", "url("]);
  });

  it("sets the wordmark in the system sans stack, not the display family", () => {
    render(<Brand />);
    const word = screen.getByText(BRAND_NAME);
    expect(word).toHaveClass("font-sans");
    expect(word).not.toHaveClass("font-display");
  });
});
