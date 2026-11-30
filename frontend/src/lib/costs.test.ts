import { describe, expect, it } from "vitest";
import { costFixture, auditFixture, GOLDEN } from "../test/fixtures";
import type { CostResult, CostSummary, LineCost } from "../api/types";
import {
  buildCostView,
  costLineView,
  FREE_ALLOWANCE_CAPTION,
  lineStatusText,
  partialEstimateNotice,
  pricingItemName,
  SUMMARY_LABEL_COMPLETE,
  SUMMARY_LABEL_PARTIAL,
  summaryLabel,
} from "./costs";

const LINE: LineCost = {
  service_name: "Cloud Run",
  pricing_key: "cloud_run_requests.cpu_vcpu_seconds",
  item_label: "vCPU-second",
  usage_unit: "vCPU-seconds",
  quantity_monthly: 1_234_567.4,
  free_allowance_monthly: 180_000,
  paid_quantity_monthly: 1_054_567.4,
  gross_cost_usd: 29.63,
  net_cost_usd: 25.31,
  status: "paid",
};

function summary(overrides: Partial<CostSummary>): CostSummary {
  return { ...costFixture("costs-campus-carpool-fyp-100").summary, ...overrides };
}

describe("lineStatusText (Requirement 4.7, export.net_display)", () => {
  it.each<[LineCost["status"], number | null, string]>([
    ["paid", 25.31, "$25.31"],
    ["paid", 0.004, "$0.0040"],
    ["within_free_allowance", 0, "$0.00 (within verified free allowance)"],
    ["unknown_price", null, "unknown (billable usage, price not verified)"],
    ["unknown_allowance", null, "unknown (free allowance cannot be applied)"],
  ])("%s → %s", (status, net, expected) => {
    expect(lineStatusText({ ...LINE, status, net_cost_usd: net })).toBe(expected);
  });

  it("never shows 0 for a paid line with a null cost", () => {
    expect(lineStatusText({ ...LINE, net_cost_usd: null })).toBe("unknown");
  });

  it.each(GOLDEN)("$name: every line equals Python's net display", ({ summary: s, lineDisplay }) => {
    expect(s.lines.map(lineStatusText)).toEqual(lineDisplay.map((d) => d.net));
  });
});

describe("summaryLabel (app.py hero_text)", () => {
  it("complete and paid: no caption", () => {
    expect(summaryLabel(summary({ has_unknown: false, net_known_usd: 3.1, net_known_pkr: 862 }), [])).toEqual({
      label: SUMMARY_LABEL_COMPLETE,
      captions: [],
    });
  });

  it("complete at $0: the free-allowance caption", () => {
    expect(summaryLabel(summary({ has_unknown: false, net_known_usd: 0, net_known_pkr: 0 }), [])).toEqual({
      label: "Estimated monthly bill",
      captions: [FREE_ALLOWANCE_CAPTION],
    });
  });

  it("partial with one unknown service", () => {
    expect(summaryLabel(summary({ has_unknown: true, net_known_pkr: 258.54 }), ["Cloud Firestore"])).toEqual({
      label: "Known monthly cost (priced services only)",
      captions: ["Known cost only. The real total may be higher: 1 service has an unverified price."],
    });
  });

  it("partial with several unknown services", () => {
    expect(summaryLabel(summary({ has_unknown: true, net_known_pkr: 1895.96 }), ["A", "B", "C"]).captions).toEqual([
      "Known cost only. The real total may be higher: 3 services have unverified prices.",
    ]);
  });

  it.each([0, 0.49])("partial below Rs. 0.5 (%d): the Rs. 0 caption", (pkr) => {
    expect(summaryLabel(summary({ has_unknown: true, net_known_pkr: pkr }), ["Cloud Firestore"])).toEqual({
      label: SUMMARY_LABEL_PARTIAL,
      captions: [
        "Rs. 0 is the known part only. This does not mean the deployment is free: " +
          "1 service has an unverified price, so the real total may be higher.",
      ],
    });
  });

  it("at exactly Rs. 0.5 the normal partial caption is used (same < 0.5 test as Python)", () => {
    expect(summaryLabel(summary({ has_unknown: true, net_known_pkr: 0.5 }), ["A", "B"]).captions[0]).toMatch(
      /^Known cost only\./,
    );
  });
});

describe("partialEstimateNotice", () => {
  it("is null when every service is priced", () => {
    expect(partialEstimateNotice([])).toBeNull();
  });

  it("names one service", () => {
    expect(partialEstimateNotice(["Cloud Firestore"])).toBe(
      "Partial estimate: Cloud Firestore has no verified price, so it is not in this total.",
    );
  });

  it("names several services in API order", () => {
    expect(partialEstimateNotice(["Cloud Firestore", "Secret Manager"])).toBe(
      "Partial estimate: Cloud Firestore, Secret Manager have no verified price, so they are not in this total.",
    );
  });
});

describe("costLineView", () => {
  it("formats a paid line", () => {
    expect(costLineView(LINE)).toEqual({
      pricingKey: "cloud_run_requests.cpu_vcpu_seconds",
      service: "Cloud Run",
      item: "cpu vcpu seconds",
      pricingUnit: "vCPU-second",
      monthlyUsage: "1,234,567 vCPU-seconds",
      freeAllowance: "180,000 vCPU-seconds",
      beforeFreeTier: "$29.63",
      afterFreeTier: "$25.31",
      status: "paid",
      tone: "paid",
      isUnknown: false,
    });
  });

  it("keeps a known zero distinct from an unknown price", () => {
    const free = costLineView({ ...LINE, status: "within_free_allowance", gross_cost_usd: 0, net_cost_usd: 0 });
    const unknown = costLineView({
      ...LINE,
      status: "unknown_price",
      free_allowance_monthly: null,
      gross_cost_usd: null,
      net_cost_usd: null,
    });
    expect([free.tone, free.beforeFreeTier, free.isUnknown]).toEqual(["free", "$0.00", false]);
    expect([unknown.tone, unknown.beforeFreeTier, unknown.isUnknown]).toEqual(["unknown", "unknown", true]);
    expect(unknown.freeAllowance).toBeNull();
  });

  it("marks an allowance that cannot be applied as unknown, not as none", () => {
    const line = costLineView({ ...LINE, status: "unknown_allowance", free_allowance_monthly: null, net_cost_usd: null });
    expect(line.freeAllowance).toBe("unknown");
    expect(line.afterFreeTier).toBe("unknown (free allowance cannot be applied)");
  });

  it("handles a pricing key without an item part", () => {
    expect(pricingItemName("plain_key")).toBe("plain key");
    expect(pricingItemName("svc.a_b_c")).toBe("a b c");
  });
});

describe("buildCostView with captured fixtures", () => {
  it("complete estimate at Rs. 0 (Campus Carpool, 5,000 users)", () => {
    const view = buildCostView(auditFixture("audit-preset-campus-carpool-fyp").costs);
    expect(view).toMatchObject({
      users: 5000,
      usersText: "5,000",
      label: "Estimated monthly bill",
      captions: [FREE_ALLOWANCE_CAPTION],
      isComplete: true,
      pkr: "Rs. 0",
      usd: "$0.00",
      usdCaption: "≈ $0.00 USD at 278.00 PKR/USD (fallback rate 278, not live).",
      rate: { text: "278.00 PKR/USD", label: "fallback rate 278, not live", live: false },
      coverage: { priced: 4, total: 4, text: "4 of 4", unknownServices: [] },
      partialNotice: null,
      unknownLineCount: 0,
      unknownLines: [],
      droppedKeysText: null,
    });
    expect(view.lines.every((l) => l.tone === "free")).toBe(true);
  });

  it("partial estimate at Rs. 0 is never called a bill (Lahore Food Rescue, 5,000 users)", () => {
    const view = buildCostView(auditFixture("audit-preset-lahore-food-rescue").costs);
    expect(view.label).toBe(SUMMARY_LABEL_PARTIAL);
    expect(view.isComplete).toBe(false);
    expect(view.pkr).toBe("Rs. 0");
    expect(view.captions[0]).toMatch(/^Rs\. 0 is the known part only\. This does not mean the deployment is free/);
    expect(view.coverage.text).toBe("3 of 4");
    expect(view.partialNotice).toBe(
      "Partial estimate: Cloud Firestore has no verified price, so it is not in this total.",
    );
    expect(view.unknownLines).toHaveLength(1);
    expect(view.unknownLines[0]?.afterFreeTier).toBe("unknown (billable usage, price not verified)");
  });

  it("partial estimate with a known part (Campus Carpool, 20,000 users)", () => {
    const view = buildCostView(auditFixture("audit-preset-campus-carpool-fyp-20000").costs);
    expect(view).toMatchObject({
      pkr: "Rs. 1,896",
      usd: "$6.82",
      label: SUMMARY_LABEL_PARTIAL,
      captions: ["Known cost only. The real total may be higher: 3 services have unverified prices."],
      coverage: { text: "1 of 4" },
      unknownLineCount: 6,
    });
    expect(view.unknownLines).toHaveLength(6);
    expect(view.notes).toHaveLength(4);
  });

  it("shows USD lines only: no per-line PKR is produced", () => {
    const view = buildCostView(costFixture("costs-campus-carpool-fyp-100000"));
    for (const line of view.lines) {
      expect(`${line.beforeFreeTier} ${line.afterFreeTier}`).not.toContain("Rs.");
    }
  });

  it("lists dropped keys and notes as given", () => {
    const result = costFixture("costs-campus-carpool-fyp-100");
    const withDropped: CostResult = {
      ...result,
      summary: { ...result.summary, dropped_keys: ["made_up.key", "other.key"], notes: ["n1", "n2"] },
    };
    const view = buildCostView(withDropped);
    expect(view.droppedKeys).toEqual(["made_up.key", "other.key"]);
    expect(view.droppedKeysText).toBe("Ignored unknown pricing keys: made_up.key, other.key");
    expect(view.notes).toEqual(["n1", "n2"]);
  });

  it("handles an empty line list", () => {
    const result = costFixture("costs-campus-carpool-fyp-100");
    const empty: CostResult = {
      ...result,
      summary: { ...result.summary, lines: [], net_known_usd: 0, net_known_pkr: 0, has_unknown: false },
      coverage: { priced_services: 0, total_services: 0, unknown_services: [] },
    };
    const view = buildCostView(empty);
    expect(view.lines).toEqual([]);
    expect(view.unknownLines).toEqual([]);
    expect(view.coverage.text).toBe("0 of 0");
  });

  it("uses a live rate label as sent", () => {
    const result = costFixture("costs-campus-carpool-fyp-100");
    const live: CostResult = { ...result, rate: { rate: 276.488833, live: true, label: "live rate" } };
    expect(buildCostView(live).usdCaption).toBe("≈ $0.00 USD at 276.49 PKR/USD (live rate).");
  });

  it("does not mutate the API object", () => {
    const result = auditFixture("audit-preset-e-commerce-mvp-20000").costs;
    const before = structuredClone(result);
    const view = buildCostView(result);
    view.coverage.unknownServices.push("x");
    view.notes.push("x");
    view.droppedKeys.push("x");
    expect(result).toEqual(before);
  });
});
