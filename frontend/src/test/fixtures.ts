// Test helper: captured API fixtures and the Python golden outputs (read-only).
import { isAuditResponse, isCostResult, isHealthResponse } from "../api/guards";
import type { AuditResponse, CostResult, HealthResponse } from "../api/types";

interface Fixture {
  response: { status: number; body: unknown };
}

const captured = import.meta.glob<Fixture>("../../tests/e2e/fixtures/deterministic/*.json", {
  eager: true,
  import: "default",
});

function body(name: string): unknown {
  const fixture = captured[`../../tests/e2e/fixtures/deterministic/${name}.json`];
  if (!fixture) throw new Error(`missing fixture ${name}`);
  return structuredClone(fixture.response.body);
}

/** A fresh copy of a captured AuditResponse (safe to mutate in a test). */
export function auditFixture(name: string): AuditResponse {
  const value = body(name);
  if (!isAuditResponse(value)) throw new Error(`${name} is not an AuditResponse`);
  return value;
}

/** A fresh copy of a captured CostResult. */
export function costFixture(name: string): CostResult {
  const value = body(name);
  if (!isCostResult(value)) throw new Error(`${name} is not a CostResult`);
  return value;
}

/** A fresh copy of a captured HealthResponse (`health` or `health-configured`). */
export function healthFixture(name: string): HealthResponse {
  const value = body(name);
  if (!isHealthResponse(value)) throw new Error(`${name} is not a HealthResponse`);
  return value;
}

/** Python outputs from tests/golden (Phase 0): summaries and formatted strings. */
export interface GoldenCase {
  name: string;
  summary: CostResult["summary"];
  lineDisplay: { pricing_key: string; gross: string; net: string }[];
  /** The "Total after free tier" line of cloud-audit.md, written by Python. */
  totalLine: string;
}

const goldenJson = import.meta.glob<{
  summary: CostResult["summary"];
  line_display: GoldenCase["lineDisplay"];
}>("../../../tests/golden/*.json", { eager: true, import: "default" });
const goldenMd = import.meta.glob<string>("../../../tests/golden/*.md", {
  eager: true,
  query: "?raw",
  import: "default",
});

export const GOLDEN: GoldenCase[] = Object.entries(goldenJson).map(([path, data]) => {
  const md = goldenMd[path.replace(/\.json$/, ".md")] ?? "";
  const totalLine = md.split("\n").find((l) => l.includes("Total after free tier")) ?? "";
  return {
    name: path.replace("../../../tests/golden/", "").replace(".json", ""),
    summary: data.summary,
    lineDisplay: data.line_display,
    totalLine: totalLine.trim(),
  };
});

/** A captured response (any status) as a fetch-mock reply, with its kept headers. */
export function capturedReply(name: string): { status: number; body: unknown; headers: Record<string, string> } {
  const fixture = captured[`../../tests/e2e/fixtures/deterministic/${name}.json`] as
    | (Fixture & { response: { headers?: Record<string, string> } })
    | undefined;
  if (!fixture) throw new Error(`missing fixture ${name}`);
  return {
    status: fixture.response.status,
    body: structuredClone(fixture.response.body),
    headers: { ...(fixture.response.headers ?? {}) },
  };
}
