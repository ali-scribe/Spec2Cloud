import { describe, expect, it } from "vitest";
import { auditFixture, costFixture } from "../test/fixtures";
import type { AuditResponse } from "../api/types";
import { auditSections, buildAuditView, FREE_PATH_NOTE, hiddenCostTraps } from "./audit";
import { buildCostView } from "./costs";

describe("buildAuditView with a captured preset audit", () => {
  const result = auditFixture("audit-preset-lahore-food-rescue");
  const view = buildAuditView(result);

  it("keeps every component, usage item, free-tier step, risk and assumption in API order", () => {
    expect(view.projectName).toBe(result.audit.project_name);
    expect(view.components.map((c) => c.name)).toEqual(result.audit.components.map((c) => c.name));
    expect(view.usage.map((u) => u.pricingKey)).toEqual(result.audit.usage.map((u) => u.pricing_key));
    expect(view.freeTierPath.map((s) => s.service)).toEqual(result.audit.free_tier_path.map((s) => s.service_name));
    expect(view.risks.map((r) => r.title)).toEqual(result.audit.risks.map((r) => r.title));
    expect(view.risks).toHaveLength(3);
    expect(view.assumptions).toEqual(result.audit.assumptions);
  });

  it("maps fields one to one", () => {
    const c = result.audit.components[0];
    const s = result.audit.free_tier_path[0];
    const r = result.audit.risks[0];
    if (!c || !s || !r) throw new Error("fixture has empty sections");
    expect(view.components[0]).toEqual({ name: c.name, cloudService: c.cloud_service, purpose: c.purpose, category: c.category });
    expect(view.freeTierPath[0]).toEqual({
      service: s.service_name,
      alternative: s.alternative,
      eligibility: s.eligibility_notes,
      region: s.region_notes,
      limits: s.limits_and_overage,
    });
    expect(view.risks[0]).toMatchObject({ title: r.title, explanation: r.explanation, mitigation: r.mitigation, fix: `Fix: ${r.mitigation}` });
    expect(view.risks[0]?.severity.value).toBe(r.severity);
    expect(view.freeTierNote).toBe(FREE_PATH_NOTE);
  });

  it("formats usage quantities and periods", () => {
    const u = result.audit.usage[0];
    if (!u) throw new Error("fixture has no usage");
    expect(view.usage[0]).toMatchObject({ unit: u.usage_unit, period: u.period, assumption: u.assumption });
    expect(view.usage[0]?.periodText).toBe(u.period === "day" ? "per day" : "per month");
  });

  it("includes the attribution, highest severity, costs and the diagram text only", () => {
    expect(view.attribution.kind).toBe("sample");
    expect(view.highestSeverity).toMatchObject({ value: "High", word: "HIGH" });
    expect(view.costs.pkr).toBe("Rs. 0");
    expect(view.diagram).toEqual({ text: result.diagram.text, valid: result.diagram.valid });
    expect(JSON.stringify(view)).not.toContain(result.diagram.mermaid);
  });

  it("does not mutate the API response", () => {
    const fresh = auditFixture("audit-preset-e-commerce-mvp");
    const before = structuredClone(fresh);
    const v = buildAuditView(fresh);
    v.assumptions.push("x");
    v.diagram.text.push("x");
    v.attribution.notices.push("x");
    expect(fresh).toEqual(before);
  });
});

describe("buildAuditView with a newer reprice result", () => {
  it("uses the passed CostResult instead of the audit's own", () => {
    const view = buildAuditView(auditFixture("audit-preset-campus-carpool-fyp"), costFixture("costs-campus-carpool-fyp-100000"));
    expect(view.costs.users).toBe(100_000);
    expect(view.costs.pkr).toBe("Rs. 16,174");
  });
});

describe("hidden cost traps (Requirement 4.11)", () => {
  it("collects unknown lines, notes, assumptions and the fallback rate", () => {
    const result = auditFixture("audit-preset-e-commerce-mvp-20000");
    const traps = hiddenCostTraps(result.audit, buildCostView(result.costs));
    expect(traps.unknownLines).toHaveLength(9);
    expect(traps.notes).toEqual(result.costs.summary.notes);
    expect(traps.assumptions).toEqual(result.audit.assumptions);
    expect(traps.fallbackRate).toBe("278.00 PKR/USD (fallback rate 278, not live)");
    expect(traps.isEmpty).toBe(false);
  });

  it("has no rate warning for a live rate and can be empty", () => {
    const result = auditFixture("audit-preset-campus-carpool-fyp");
    const costs = { ...result.costs, rate: { rate: 276.49, live: true, label: "live" } };
    const audit = { ...result.audit, assumptions: [] };
    const traps = hiddenCostTraps(audit, buildCostView({ ...costs, summary: { ...costs.summary, notes: [] } }));
    expect(traps).toEqual({ unknownLines: [], droppedKeys: [], notes: [], assumptions: [], fallbackRate: null, isEmpty: true });
  });
});

describe("empty collections", () => {
  it("returns empty lists, not missing fields", () => {
    const result: AuditResponse = auditFixture("audit-gemini-success");
    const empty = {
      ...result.audit,
      components: [],
      usage: [],
      free_tier_path: [],
      risks: [],
      assumptions: [],
    };
    expect(auditSections(empty)).toMatchObject({ components: [], usage: [], freeTierPath: [], risks: [], assumptions: [] });
  });
});
