import { describe, expect, it } from "vitest";

import type { LineCost } from "../api/types";
import { auditFixture } from "../test/fixtures";
import { freeStepForComponent, linesForComponent } from "./componentCosts";

const BASE_LINE = auditFixture("audit-preset-campus-carpool-fyp").costs.summary.lines[0] as LineCost;
const line = (service: string, key = `k.${service}`): LineCost => ({ ...BASE_LINE, service_name: service, pricing_key: key });

const SERVICES = ["Cloud Run", "Firestore", "Cloud Storage", "Secret Manager", "Artifact Registry", "Compute Engine e2-micro VM", "Firebase Hosting"];

/** Variants that look alike to a human but are not the same string. */
function lookalikes(service: string): string[] {
  return [
    service.toLowerCase(),
    service.toUpperCase(),
    ` ${service}`,
    `${service} `,
    `${service}  `,
    service.replace(" ", "  "),
    service.slice(0, -1),
    `${service}s`,
    `${service} (request-based billing)`,
    service.split(" ")[0] ?? service,
    service.replace(/ /g, ""),
    `Google ${service}`,
    service.replace(/o/g, "0"),
  ];
}

const PAIRS: [string, string, boolean][] = [];
for (const service of SERVICES) {
  PAIRS.push([service, service, true]);
  for (const other of lookalikes(service)) if (other !== service) PAIRS.push([service, other, false]);
  for (const different of SERVICES) if (different !== service) PAIRS.push([service, different, false]);
}

describe("linesForComponent (exact match only)", () => {
  it("covers at least 100 pairs", () => {
    expect(PAIRS.length).toBeGreaterThanOrEqual(100);
  });

  it.each(PAIRS)("component %j vs line %j -> match %s", (cloudService, serviceName, expected) => {
    const result = linesForComponent({ cloud_service: cloudService }, [line(serviceName)]);
    expect(result.length === 1).toBe(expected);
  });

  it("keeps every exact line in API order and nothing else", () => {
    const lines = [line("Cloud Run", "a"), line("cloud run", "b"), line("Cloud Run", "c"), line("Cloud Run ", "d")];
    expect(linesForComponent({ cloud_service: "Cloud Run" }, lines).map((l) => l.pricing_key)).toEqual(["a", "c"]);
  });

  it("the Campus Carpool fixture: Firebase Hosting has no lines, Cloud Run has its three", () => {
    const audit = auditFixture("audit-preset-campus-carpool-fyp");
    const lines = audit.costs.summary.lines;
    const byService = (name: string) => audit.audit.components.find((c) => c.cloud_service === name);
    const hosting = audit.audit.components.find((c) => c.cloud_service.startsWith("Firebase Hosting"));
    expect(hosting).toBeDefined();
    expect(linesForComponent(hosting as { cloud_service: string }, lines)).toEqual([]);
    const run = byService("Cloud Run");
    expect(run).toBeDefined();
    expect(linesForComponent(run as { cloud_service: string }, lines).map((l) => l.pricing_key)).toEqual(
      lines.filter((l) => l.service_name === "Cloud Run").map((l) => l.pricing_key),
    );
  });
});

describe("freeStepForComponent", () => {
  it("matches the free-path step by the same exact rule", () => {
    const audit = auditFixture("audit-preset-campus-carpool-fyp");
    const steps = audit.audit.free_tier_path;
    const first = steps[0];
    expect(first).toBeDefined();
    expect(freeStepForComponent({ cloud_service: first?.service_name ?? "" }, steps)).toBe(first);
    expect(freeStepForComponent({ cloud_service: (first?.service_name ?? "").toLowerCase() + "x" }, steps)).toBeNull();
  });
});
