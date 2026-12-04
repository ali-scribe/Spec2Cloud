import { describe, expect, it } from "vitest";

import { SIGNATURE_GEMINI, SIGNATURE_SAMPLE, priceCheckedText, revisionText, signatureText } from "./revision";

describe("revisionText", () => {
  it.each([
    [5_000, 1, "At 5,000 users (baseline)"],
    [5_000, 4, "At 5,000 users (baseline)"],
    [20_000, 1, "At 20,000 users \u00b7 Revision 1"],
    [20_000, 3, "At 20,000 users \u00b7 Revision 3"],
    [100, 2, "At 100 users \u00b7 Revision 2"],
    [100_000, 12, "At 100,000 users \u00b7 Revision 12"],
  ])("%i users, revision %i -> %s", (users, revision, text) => {
    expect(revisionText(users, revision)).toBe(text);
  });
});

describe("signatureText", () => {
  it("names Gemini for a Gemini result and the sample label for a sample", () => {
    expect(signatureText("gemini")).toBe("Gemini proposed the architecture. Python priced it.");
    expect(signatureText("sample")).toBe("Illustrative sample, not Gemini output. Python priced it.");
    expect(SIGNATURE_GEMINI).not.toBe(SIGNATURE_SAMPLE);
  });
});

describe("priceCheckedText", () => {
  it("uses the server's date as sent", () => {
    expect(priceCheckedText("2026-11-29")).toBe("price checked 2026-11-29");
  });

  it.each([null, undefined, "", "   "])("returns null for %j instead of inventing a date", (value) => {
    expect(priceCheckedText(value)).toBeNull();
  });
});
