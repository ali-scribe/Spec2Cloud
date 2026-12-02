import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ICON_NAMES, Icon } from "./Icon";
import source from "./Icon.tsx?raw";

describe("Icon", () => {
  it.each(ICON_NAMES)("%s draws in currentColor and is hidden when decorative", (name) => {
    const { container } = render(<Icon name={name} />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("stroke", "currentColor");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).not.toHaveAttribute("role");
    expect(svg).toHaveAttribute("data-icon", name);
  });

  it("is announced as an image when labelled", () => {
    render(<Icon name="info" label="More information" />);
    const img = screen.getByRole("img", { name: "More information" });
    expect(img).not.toHaveAttribute("aria-hidden");
  });

  it("uses a 16 px default size and a 1.5 px stroke", () => {
    const { container } = render(<Icon name="close" />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("width", "16");
    expect(svg).toHaveAttribute("stroke-width", "1.5");
  });

  it("imports no icon library", () => {
    expect(source).not.toMatch(/from\s+["'](?!react|\.)/);
  });
});