/**
 * API contracts for the Spec2Cloud FastAPI backend (Phase 2).
 *
 * Source of truth: backend/schemas.py and spec2cloud/schemas.py, as exported in
 * src/api/openapi.snapshot.json. Type and field names match the backend
 * exactly. contract.test.ts fails if these drift from the snapshot.
 *
 * Every price, total and exchange rate here is computed by the backend.
 * The browser only displays them.
 */

// ------------------------------------------------------------- shared ----
export type Severity = "High" | "Medium" | "Low";
export type ComponentCategory =
  | "compute"
  | "database"
  | "storage"
  | "networking"
  | "security"
  | "other";
export type Period = "day" | "month";
export type LineStatus = "paid" | "within_free_allowance" | "unknown_price" | "unknown_allowance";
export type AuditSource = "sample" | "gemini";

// ------------------------------------------------------ GET /api/health ----
export interface HealthResponse {
  status: "ok";
  /** True when the server has a Gemini key. The key itself is never sent. */
  gemini_configured: boolean;
  pricing_last_verified: string | null;
}

// ----------------------------------------------------- GET /api/presets ----
export interface PresetInfo {
  name: string;
  description: string;
}

export interface PresetsResponse {
  presets: PresetInfo[];
  sample_label: string;
}

// --------------------------------------------------- core audit models ----
export interface Component {
  name: string;
  purpose: string;
  cloud_service: string;
  category: ComponentCategory;
}

export interface UsageItem {
  service_name: string;
  pricing_key: string;
  /** Usage for 5,000 monthly users in the given period (an assumption, not a price). */
  baseline_quantity: number;
  period: Period;
  usage_unit: string;
  assumption: string;
}

export interface FreeTierStep {
  service_name: string;
  alternative: string;
  eligibility_notes: string;
  region_notes: string;
  limits_and_overage: string;
}

export interface Risk {
  severity: Severity;
  title: string;
  explanation: string;
  mitigation: string;
}

export interface CloudAuditResponse {
  project_name: string;
  project_summary: string;
  /** Already sanitised by the core. Render diagram.mermaid, not this field. */
  mermaid_diagram: string;
  components: Component[];
  usage: UsageItem[];
  free_tier_path: FreeTierStep[];
  /** Exactly 3. */
  risks: Risk[];
  assumptions: string[];
}

// --------------------------------------------------------- cost models ----
export interface LineCost {
  service_name: string;
  pricing_key: string;
  item_label: string;
  usage_unit: string;
  quantity_monthly: number;
  free_allowance_monthly: number | null;
  paid_quantity_monthly: number | null;
  /** Before free allowance. null means unknown, never 0. */
  gross_cost_usd: number | null;
  /** After free allowance. null means unknown, never 0. */
  net_cost_usd: number | null;
  status: LineStatus;
}

export interface CostSummary {
  users: number;
  rate_pkr: number;
  lines: LineCost[];
  /** Pricing keys the core did not recognise. Untrusted text. */
  dropped_keys: string[];
  gross_known_usd: number;
  net_known_usd: number;
  unknown_line_count: number;
  net_known_pkr: number;
  gross_known_pkr: number;
  has_unknown: boolean;
  /** Untrusted text (may include dropped keys). */
  notes: string[];
}

export interface RateInfo {
  rate: number;
  live: boolean;
  label: string;
}

export interface Coverage {
  priced_services: number;
  total_services: number;
  unknown_services: string[];
}

export interface CostResult {
  summary: CostSummary;
  rate: RateInfo;
  coverage: Coverage;
}

// ----------------------------------------------------- POST /api/audits ----
export interface Diagram {
  /** Safe Mermaid source rebuilt by the core. The only diagram the app may render. */
  mermaid: string;
  valid: boolean;
  /** Plain-text alternative, one line per edge. */
  text: string[];
}

export interface AuditResponse {
  source: AuditSource;
  sample_label: string | null;
  model_used: string | null;
  used_fallback: boolean;
  notices: string[];
  audit: CloudAuditResponse;
  diagram: Diagram;
  highest_severity: Severity;
  costs: CostResult;
}

/**
 * Exactly one of `preset` or `description`. `users` defaults to 5,000 on the
 * server and must be a whole number from 100 to 100,000. The server rejects
 * any other field (model, key, price, rate or total) with 422.
 */
export type AuditRequest =
  | { preset: string; description?: never; users?: number }
  | { description: string; preset?: never; users?: number };

// ------------------------------------------------------ POST /api/costs ----
/** 1 to 15 usage items, sent exactly as received in AuditResponse.audit.usage. */
export interface CostRequest {
  usage: UsageItem[];
  users: number;
}

// -------------------------------------------------------------- errors ----
export interface ErrorDetail {
  loc: (string | number)[];
  msg: string;
}

export interface ErrorInfo {
  kind: string;
  message: string;
  details: ErrorDetail[];
}

export interface ErrorBody {
  error: ErrorInfo;
}
