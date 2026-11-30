/**
 * The four Spec2Cloud endpoints. These functions are the only way the rest of
 * the app talks to the backend.
 *
 * Request bodies are built field by field, so nothing beyond the documented
 * fields can be sent (no model, key, price, rate or total). Pricing, exchange
 * rates and Gemini model selection stay on the server.
 */
import { requestJson, type RequestOptions } from "./client";
import { isAuditResponse, isCostResult, isHealthResponse, isPresetsResponse } from "./guards";
import type {
  AuditRequest,
  AuditResponse,
  CostRequest,
  CostResult,
  HealthResponse,
  PresetsResponse,
  UsageItem,
} from "./types";

export function getHealth(options?: RequestOptions): Promise<HealthResponse> {
  return requestJson("GET", "/api/health", isHealthResponse, undefined, options);
}

export function getPresets(options?: RequestOptions): Promise<PresetsResponse> {
  return requestJson("GET", "/api/presets", isPresetsResponse, undefined, options);
}

/** A preset audit never calls Gemini; a description audit uses the server's Gemini setup. */
export function createAudit(request: AuditRequest, options?: RequestOptions): Promise<AuditResponse> {
  const body: Record<string, unknown> =
    "preset" in request && request.preset !== undefined
      ? { preset: request.preset }
      : { description: request.description };
  if (request.users !== undefined) body.users = request.users;
  return requestJson("POST", "/api/audits", isAuditResponse, body, options);
}

/** The six UsageItem fields, in the backend's order, so items are sent exactly as received. */
function usageBody(item: UsageItem): UsageItem {
  return {
    service_name: item.service_name,
    pricing_key: item.pricing_key,
    baseline_quantity: item.baseline_quantity,
    period: item.period,
    usage_unit: item.usage_unit,
    assumption: item.assumption,
  };
}

/** Reprice usage for a user count on the server. Never calls Gemini. */
export function calculateCosts(request: CostRequest, options?: RequestOptions): Promise<CostResult> {
  const body = { usage: request.usage.map(usageBody), users: request.users };
  return requestJson("POST", "/api/costs", isCostResult, body, options);
}
