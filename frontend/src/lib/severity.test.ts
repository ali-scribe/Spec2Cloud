import { describe, expect, it } from "vitest";
import { auditFixture } from "../test/fixtures";
import type { Risk } from "../api/types";
import {
  compareSeverity,
  describeSeverity,
  highestSeverity,
  isSeverity,
  SEVERITIES,
  sortRisksBySeverity,
} from "./severity";

const risk = (severity: Risk["severity"], title: string): Risk => ({
  severity,
  title,
  explanation: "e",
  mitigation: "m",
});

describe("describeSeverity", () => {
  it.each([
    ["High", "high", "HIGH", "HIGH risk", 3],
    ["Medium", "medium", "MEDIUM", "MEDIUM risk", 2],
    ["Low", "low", "LOW", "LOW risk", 1],
  ])("%s", (value, level, word, badge, rank) => {
    expect(describeSeverity(value)).toEqual({ value, known: true, level, word, badge, rank });
  });

  it.each(["Critical", "high", "", "HIGH"])("keeps an unexpected value %j as unknown, not a known level", (value) => {
    expect(describeSeverity(value)).toEqual({
      value,
      known: false,
      level: "unknown",
      word: "UNKNOWN",
      badge: "UNKNOWN risk",
      rank: 0,
    });
  });

  it("knows exactly the three contract values", () => {
    expect(SEVERITIES).toEqual(["High", "Medium", "Low"]);
    expect(SEVERITIES.every(isSeverity)).toBe(true);
    expect(isSeverity("Critical")).toBe(false);
  });
});

describe("ordering", () => {
  it("sorts most severe first and keeps API order for ties, without mutating", () => {
    const risks = [risk("Low", "a"), risk("High", "b"), risk("Medium", "c"), risk("High", "d")];
    const before = structuredClone(risks);
    expect(sortRisksBySeverity(risks).map((r) => r.title)).toEqual(["b", "d", "c", "a"]);
    expect(risks).toEqual(before);
  });

  it("puts unknown values last", () => {
    expect(compareSeverity("Critical", "Low")).toBeGreaterThan(0);
    expect(compareSeverity("High", "Low")).toBeLessThan(0);
    expect(compareSeverity("Medium", "Medium")).toBe(0);
  });
});

describe("highestSeverity", () => {
  it("returns the most severe known value", () => {
    expect(highestSeverity([risk("Low", "a"), risk("Medium", "b")])).toBe("Medium");
    expect(highestSeverity([risk("Low", "a")])).toBe("Low");
  });

  it("returns null for no risks", () => {
    expect(highestSeverity([])).toBeNull();
  });

  it("ignores values outside the contract rather than promoting them", () => {
    const odd = { ...risk("Low", "a"), severity: "Critical" } as unknown as Risk;
    expect(highestSeverity([odd, risk("Low", "b")])).toBe("Low");
    expect(highestSeverity([odd])).toBeNull();
  });

  it.each(["audit-preset-campus-carpool-fyp", "audit-preset-lahore-food-rescue", "audit-preset-e-commerce-mvp", "audit-gemini-success"])(
    "%s: agrees with the API's highest_severity",
    (name) => {
      const result = auditFixture(name);
      expect(highestSeverity(result.audit.risks)).toBe(result.highest_severity);
    },
  );
});
