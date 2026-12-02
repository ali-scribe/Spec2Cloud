import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SeverityMarker } from "./SeverityMarker";

describe("SeverityMarker", () => {
  it.each([
    ["High", "filled-triangle", "HIGH", "text-danger"],
    ["Medium", "filled-circle", "MEDIUM", "text-warn"],
    ["Low", "open-triangle", "LOW", "text-text-2"],
  ])("%s is a %s followed by %s", (severity, shape, word, colour) => {
    const { container } = render(<SeverityMarker severity={severity} />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-shape", shape);
    expect(svg).toHaveClass(colour);
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg?.nextElementSibling).toHaveTextContent(new RegExp(`^${word}$`));
  });

  it("can read as HIGH risk", () => {
    const { container } = render(<SeverityMarker severity="High" withRisk />);
    expect(container).toHaveTextContent("HIGH risk");
  });

  it("shows an unexpected value as UNKNOWN, not as a known level", () => {
    const { container } = render(<SeverityMarker severity="Critical" />);
    expect(container.querySelector("svg")).toHaveAttribute("data-shape", "open-circle");
    expect(container).toHaveTextContent("UNKNOWN");
    expect(container).not.toHaveTextContent(/HIGH|MEDIUM|LOW/);
  });
});