/**
 * Runtime shape checks for successful API responses.
 *
 * Each shape lists every field of its TypeScript type (the mapped type makes a
 * missing or extra field a compile error), so types and checks cannot drift.
 * Unknown extra fields from the server are tolerated at runtime; the contract
 * tests compare these shapes with the backend's OpenAPI snapshot exactly.
 */
import type {
  AuditResponse,
  CloudAuditResponse,
  Component,
  CostResult,
  CostSummary,
  Coverage,
  Diagram,
  FreeTierStep,
  HealthResponse,
  LineCost,
  PresetInfo,
  PresetsResponse,
  RateInfo,
  Risk,
  UsageItem,
} from "./types";

export type Check<T> = (value: unknown) => value is T;

export interface ArrayCheck<T> extends Check<T[]> {
  readonly item: Check<T>;
}

export interface ShapeCheck<T> extends Check<T> {
  readonly fields: { readonly [K in keyof T]-?: Check<T[K]> };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export const isString: Check<string> = (v): v is string => typeof v === "string";
export const isBoolean: Check<boolean> = (v): v is boolean => typeof v === "boolean";
export const isNumber: Check<number> = (v): v is number =>
  typeof v === "number" && Number.isFinite(v);
export const isInteger: Check<number> = (v): v is number =>
  typeof v === "number" && Number.isSafeInteger(v);

export function oneOf<const T extends readonly string[]>(...values: T): Check<T[number]> {
  return (v): v is T[number] => typeof v === "string" && values.includes(v);
}

export function nullable<T>(check: Check<T>): Check<T | null> {
  return (v): v is T | null => v === null || check(v);
}

export function arrayOf<T>(item: Check<T>): ArrayCheck<T> {
  const check = (v: unknown): v is T[] => Array.isArray(v) && v.every((x) => item(x));
  return Object.assign(check, { item });
}

export function shape<T>(fields: { [K in keyof T]-?: Check<T[K]> }): ShapeCheck<T> {
  const entries = Object.entries(fields) as [string, Check<unknown>][];
  const check = (v: unknown): v is T =>
    isRecord(v) && entries.every(([key, field]) => key in v && field(v[key]));
  return Object.assign(check, { fields });
}

// --------------------------------------------------------------- shapes ----
export const isHealthResponse = shape<HealthResponse>({
  status: oneOf("ok"),
  gemini_configured: isBoolean,
  pricing_last_verified: nullable(isString),
});

export const isPresetInfo = shape<PresetInfo>({ name: isString, description: isString });

export const isPresetsResponse = shape<PresetsResponse>({
  presets: arrayOf(isPresetInfo),
  sample_label: isString,
});

export const isComponent = shape<Component>({
  name: isString,
  purpose: isString,
  cloud_service: isString,
  category: oneOf("compute", "database", "storage", "networking", "security", "other"),
});

export const isUsageItem = shape<UsageItem>({
  service_name: isString,
  pricing_key: isString,
  baseline_quantity: isNumber,
  period: oneOf("day", "month"),
  usage_unit: isString,
  assumption: isString,
});

export const isFreeTierStep = shape<FreeTierStep>({
  service_name: isString,
  alternative: isString,
  eligibility_notes: isString,
  region_notes: isString,
  limits_and_overage: isString,
});

export const isRisk = shape<Risk>({
  severity: oneOf("High", "Medium", "Low"),
  title: isString,
  explanation: isString,
  mitigation: isString,
});

export const isCloudAuditResponse = shape<CloudAuditResponse>({
  project_name: isString,
  project_summary: isString,
  mermaid_diagram: isString,
  components: arrayOf(isComponent),
  usage: arrayOf(isUsageItem),
  free_tier_path: arrayOf(isFreeTierStep),
  risks: arrayOf(isRisk),
  assumptions: arrayOf(isString),
});

export const isLineCost = shape<LineCost>({
  service_name: isString,
  pricing_key: isString,
  item_label: isString,
  usage_unit: isString,
  quantity_monthly: isNumber,
  free_allowance_monthly: nullable(isNumber),
  paid_quantity_monthly: nullable(isNumber),
  gross_cost_usd: nullable(isNumber),
  net_cost_usd: nullable(isNumber),
  status: oneOf("paid", "within_free_allowance", "unknown_price", "unknown_allowance"),
});

export const isCostSummary = shape<CostSummary>({
  users: isInteger,
  rate_pkr: isNumber,
  lines: arrayOf(isLineCost),
  dropped_keys: arrayOf(isString),
  gross_known_usd: isNumber,
  net_known_usd: isNumber,
  unknown_line_count: isInteger,
  net_known_pkr: isNumber,
  gross_known_pkr: isNumber,
  has_unknown: isBoolean,
  notes: arrayOf(isString),
});

export const isRateInfo = shape<RateInfo>({ rate: isNumber, live: isBoolean, label: isString });

export const isCoverage = shape<Coverage>({
  priced_services: isInteger,
  total_services: isInteger,
  unknown_services: arrayOf(isString),
});

export const isCostResult = shape<CostResult>({
  summary: isCostSummary,
  rate: isRateInfo,
  coverage: isCoverage,
});

export const isDiagram = shape<Diagram>({
  mermaid: isString,
  valid: isBoolean,
  text: arrayOf(isString),
});

export const isAuditResponse = shape<AuditResponse>({
  source: oneOf("sample", "gemini"),
  sample_label: nullable(isString),
  model_used: nullable(isString),
  used_fallback: isBoolean,
  notices: arrayOf(isString),
  audit: isCloudAuditResponse,
  diagram: isDiagram,
  highest_severity: oneOf("High", "Medium", "Low"),
  costs: isCostResult,
});

/** OpenAPI component name → the shape that mirrors it (used by the contract tests). */
export const SHAPES_BY_COMPONENT = {
  HealthResponse: isHealthResponse,
  PresetInfo: isPresetInfo,
  PresetsResponse: isPresetsResponse,
  Component: isComponent,
  UsageItem: isUsageItem,
  FreeTierStep: isFreeTierStep,
  Risk: isRisk,
  CloudAuditResponse: isCloudAuditResponse,
  LineCost: isLineCost,
  CostSummary: isCostSummary,
  RateInfo: isRateInfo,
  Coverage: isCoverage,
  CostResult: isCostResult,
  Diagram: isDiagram,
  AuditResponse: isAuditResponse,
} as const;
