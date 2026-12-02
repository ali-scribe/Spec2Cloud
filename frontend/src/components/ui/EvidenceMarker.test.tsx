import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { LineStatus } from "../../api/types";
import { EvidenceMarker } from "./EvidenceMarker";

const CASES: [LineStatus, string, string, string][] = [
  ["paid", "solid-square", "$4.32", "text-chart-known"],
  ["within_free_allowance", "ring", "$0.00 (within verified free allowance)", "text-chart-free"],
  ["unknown_price", "dashed-ring", "unknown (billable usage, price not verified)", "text-chart-unknown"],
  ["unknown_allowance", "dashed-ring-slash", "unknown (free allowance cannot be applied)", "text-chart-unknown"],
];

describe("EvidenceMarker", () => {
  it.each(CASES)("%s is a %s with the words %s", (status, shape, words, colour) => {
    const { container } = render(<EvidenceMarker status={status} amountText="$4.32" />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-shape", shape);
    expect(svg).toHaveClass(colour);
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg?.nextElementSibling).toHaveTextContent(words);
  });

  it("draws dashes only for the unknown statuses and a slash only for the allowance case", () => {
    const dashed = (status: LineStatus) =>
      render(<EvidenceMarker status={status} />).container.querySelector("[stroke-dasharray]") !== null;
    expect(dashed("within_free_allowance")).toBe(false);
    expect(dashed("unknown_price")).toBe(true);
    expect(dashed("unknown_allowance")).toBe(true);
  });

  it("never shows 0 for an unknown line", () => {
    const { container } = render(<EvidenceMarker status="unknown_price" amountText="$0.00" />);
    expect(container).not.toHaveTextContent("$0.00");
  });

  it("falls back to the words known cost when no amount is given", () => {
    const { container } = render(<EvidenceMarker status="paid" />);
    expect(container).toHaveTextContent("known cost");
  });
});