import { describe, expect, it } from "vitest";
import { BASELINE_USERS, descriptionStatus, isValidUsers, MAX_USERS, MIN_USERS, USERS_STEP } from "./limits";

describe("limits mirror the backend", () => {
  it("has the core's values", () => {
    expect([MIN_USERS, MAX_USERS, USERS_STEP, BASELINE_USERS]).toEqual([100, 100_000, 100, 5_000]);
  });

  it.each([
    [100, true],
    [5000, true],
    [100_000, true],
    [99, false],
    [100_100, false],
    [150, false],
    [500.5, false],
    [Number.NaN, false],
  ])("isValidUsers(%d) = %s", (value, ok) => {
    expect(isValidUsers(value)).toBe(ok);
  });

  it.each([
    ["  short  ", "too_short", 5],
    ["x".repeat(15), "ok", 15],
    [` ${"x".repeat(4000)} `, "ok", 4000],
    ["x".repeat(4001), "too_long", 4001],
  ])("descriptionStatus trims before counting", (text, status, length) => {
    expect(descriptionStatus(text)).toEqual({ status, length });
  });
});
