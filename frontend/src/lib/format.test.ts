import { describe, expect, it } from "vitest";
import { GOLDEN } from "../test/fixtures";
import {
  exactRound,
  formatCompact,
  formatDecimal,
  formatPercent,
  formatPkr,
  formatQuantity,
  formatRate,
  formatUsd,
  formatUsers,
  roundHalfEven,
  UNKNOWN,
} from "./format";

describe("exactRound rounds the exact binary value half-even, like Python", () => {
  it.each<[number, number, string]>([
    [2.675, 2, "2.67"], // the double is 2.67499999…
    [1.005, 2, "1.00"], // 1.00499999…
    [0.125, 2, "0.12"], // exact tie → even
    [0.375, 2, "0.38"], // exact tie → even
    [0.5, 0, "0"],
    [1.5, 0, "2"],
    [2.5, 0, "2"],
    [9.995, 2, "9.99"], // 9.99499999…
    [9.999, 2, "10.00"],
    [99.5, 0, "100"],
    [0.00125, 4, "0.0013"], // 0.00125000000000000002…
    [-1.5, 2, "-1.50"],
    [-0.004, 2, "0.00"],
    [1234567.891, 2, "1234567.89"],
  ])("%d to %i digits → %s", (value, digits, expected) => {
    expect(exactRound(value, digits)).toBe(expected);
  });
});

describe("roundHalfEven matches Python round()", () => {
  it.each([
    [0.5, 0],
    [1.5, 2],
    [2.5, 2],
    [3.5, 4],
    [-0.5, 0],
    [-1.5, -2],
    [-2.5, -2],
    [2.4999, 2],
    [2.5001, 3],
    [1895.96, 1896],
    [0.1 + 0.2, 0],
  ])("round(%d) = %d", (value, expected) => {
    expect(roundHalfEven(value)).toBe(expected);
  });

  it("never returns -0", () => {
    expect(Object.is(roundHalfEven(-0.4), 0)).toBe(true);
  });
});

describe("formatPkr (app.py rs: f'Rs. {v:,.0f}')", () => {
  it.each([
    [0, "Rs. 0"],
    [0.49, "Rs. 0"],
    [0.5, "Rs. 0"],
    [1.5, "Rs. 2"],
    [2.5, "Rs. 2"],
    [1234.5, "Rs. 1,234"],
    [1235.5, "Rs. 1,236"],
    [16174.040000000003, "Rs. 16,174"],
    [12_345_678.9, "Rs. 12,345,679"],
    [-5, "Rs. -5"],
  ])("%d → %s", (value, expected) => {
    expect(formatPkr(value)).toBe(expected);
  });

  it("does not print a negative zero", () => {
    expect(formatPkr(-0.4)).toBe("Rs. 0");
  });

  it.each([null, undefined, Number.NaN, Number.POSITIVE_INFINITY])("%s → unknown", (value) => {
    expect(formatPkr(value)).toBe(UNKNOWN);
  });
});

describe("formatUsd (export.fmt_usd)", () => {
  it.each([
    [0, "$0.00"],
    [0.0042, "$0.0042"],
    [0.00999, "$0.0100"],
    [0.01, "$0.01"],
    [0.125, "$0.12"],
    [0.375, "$0.38"],
    [2.675, "$2.67"],
    [2.2199999999999998, "$2.22"],
    [58.18000000000001, "$58.18"],
    [1234.5, "$1,234.50"],
    [1_000_000, "$1,000,000.00"],
    [-1.5, "$-1.50"],
  ])("%d → %s", (value, expected) => {
    expect(formatUsd(value)).toBe(expected);
  });

  it.each([null, undefined, Number.NaN])("%s → unknown, never $0.00", (value) => {
    expect(formatUsd(value)).toBe("unknown");
  });
});

describe("Python golden outputs", () => {
  it("covers all 12 golden cases", () => {
    expect(GOLDEN).toHaveLength(12);
  });

  it.each(GOLDEN)("$name: line USD texts equal Python's gross display", ({ summary, lineDisplay }) => {
    expect(summary.lines.map((l) => formatUsd(l.gross_cost_usd))).toEqual(lineDisplay.map((d) => d.gross));
  });

  it.each(GOLDEN)("$name: the cloud-audit.md total line matches", ({ summary, totalLine }) => {
    const prefix = summary.has_unknown ? "at least " : "";
    const expected =
      `**Total after free tier: ${prefix}${formatUsd(summary.net_known_usd)} ` +
      `(about ${formatPkr(summary.net_known_pkr)} at ${formatQuantity(summary.rate_pkr)} PKR/USD)**`;
    expect(totalLine).toBe(expected);
  });
});

describe("formatQuantity and formatUsers", () => {
  it.each([
    [0, "0"],
    [999, "999"],
    [1000, "1,000"],
    [30_000_000, "30,000,000"],
    [1500.5, "1,500"],
    [1501.5, "1,502"],
  ])("%d → %s", (value, expected) => {
    expect(formatQuantity(value)).toBe(expected);
  });

  it("formats exact user counts with grouping, never compacted", () => {
    expect([formatUsers(100), formatUsers(5000), formatUsers(100_000)]).toEqual(["100", "5,000", "100,000"]);
    expect(formatUsers(null)).toBe(UNKNOWN);
  });
});

describe("formatDecimal", () => {
  it.each<[number, number, string]>([
    [0.1 + 0.2, 2, "0.3"],
    [1500.5, 2, "1,500.5"],
    [2.675, 2, "2.67"],
    [1.005, 2, "1"],
    [12.3456, 3, "12.346"],
    [0, 2, "0"],
    [-0.001, 2, "0"],
  ])("%d with %i digits → %s", (value, digits, expected) => {
    expect(formatDecimal(value, digits)).toBe(expected);
  });
});

describe("formatPercent", () => {
  it.each<[number, boolean, string]>([
    [12.5, false, "12.5%"],
    [12.5, true, "+12.5%"],
    [-3.25, true, "\u22123.2%"],
    [-3.35, false, "\u22123.4%"],
    [0, true, "0.0%"],
    [0.04, true, "0.0%"],
    [-0.04, true, "0.0%"],
    [1250, false, "1,250.0%"],
  ])("%d (signed %s) → %s", (value, signed, expected) => {
    expect(formatPercent(value, 1, signed)).toBe(expected);
  });

  it("returns unknown for a missing value", () => {
    expect(formatPercent(null)).toBe(UNKNOWN);
  });
});

describe("formatCompact", () => {
  it.each([
    [999, "999"],
    [1000, "1K"],
    [1500, "1.5K"],
    [10_000, "10K"],
    [1_000_000, "1M"],
    [2_250_000, "2.2M"],
  ])("%d → %s", (value, expected) => {
    expect(formatCompact(value)).toBe(expected);
  });
});

describe("formatRate", () => {
  it("uses two decimals like f'{rate:,.2f} PKR/USD'", () => {
    expect(formatRate(278)).toBe("278.00 PKR/USD");
    expect(formatRate(276.488833)).toBe("276.49 PKR/USD");
    expect(formatRate(null)).toBe(UNKNOWN);
  });
});

describe("locale stability", () => {
  it("does not depend on the default locale", () => {
    // en-US grouping and decimal marks are fixed in the formatters.
    expect(formatUsd(1234567.891)).toBe("$1,234,567.89");
    expect(formatPkr(1234567.891)).toBe("Rs. 1,234,568");
  });
});
