import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ComponentCategory } from "../../api/types";
import { CategoryMarker } from "./CategoryMarker";

const CASES: [ComponentCategory, string, string][] = [
  ["compute", "square", "Compute"],
  ["database", "cylinder", "Database"],
  ["storage", "stacked-bars", "Storage"],
  ["networking", "diamond", "Networking"],
  ["security", "shield", "Security"],
  ["other", "circle", "Other"],
];

describe("CategoryMarker", () => {
  it.each(CASES)("%s is a %s followed by the word %s", (category, shape, word) => {
    const { container } = render(<CategoryMarker category={category} />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-shape", shape);
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveClass(`text-category-${category}`);
    // The word comes after the shape, so meaning never depends on colour.
    expect(svg?.nextElementSibling).toHaveTextContent(word);
    expect(container).toHaveTextContent(word);
  });

  it("uses an 8 px marker by default", () => {
    const { container } = render(<CategoryMarker category="compute" />);
    expect(container.querySelector("svg")).toHaveAttribute("width", "8");
  });
});