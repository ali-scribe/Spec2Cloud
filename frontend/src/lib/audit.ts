/**
 * AuditResponse → display model for the result sections. Every item from the
 * API is kept, in API order; nothing is added or recommended here. Diagram
 * rendering belongs to DiagramView (Task 9), so only its text is passed on.
 * All strings are untrusted API text: components render them as text.
 */
import type {
  AuditResponse,
  CloudAuditResponse,
  Component,
  ComponentCategory,
  FreeTierStep,
  Period,
  Risk,
  UsageItem,
} from "../api/types";
import { buildCostView, type CostLineView, type CostView } from "./costs";
import { formatDecimal } from "./format";
import { attribution, type Attribution } from "./model";
import { describeSeverity, type SeverityInfo } from "./severity";

export const FREE_PATH_NOTE =
  "Free allowances are not guaranteed zero-cost hosting. Usage beyond them is billed.";
export const RISKS_HEADING = "Top 3 cost and security traps";

const PERIOD_TEXT: Readonly<Record<Period, string>> = { day: "per day", month: "per month" };

export interface ComponentView {
  name: string;
  cloudService: string;
  purpose: string;
  category: ComponentCategory;
}

export interface UsageView {
  service: string;
  pricingKey: string;
  /** Baseline quantity for 5,000 users: "1,500.5". */
  quantity: string;
  unit: string;
  period: Period;
  periodText: string;
  assumption: string;
}

export interface FreeTierStepView {
  service: string;
  alternative: string;
  eligibility: string;
  region: string;
  limits: string;
}

export interface RiskView {
  severity: SeverityInfo;
  title: string;
  explanation: string;
  mitigation: string;
  /** "Fix: …", as Streamlit shows it. */
  fix: string;
}

export const componentView = (c: Component): ComponentView => ({
  name: c.name,
  cloudService: c.cloud_service,
  purpose: c.purpose,
  category: c.category,
});

export const usageView = (u: UsageItem): UsageView => ({
  service: u.service_name,
  pricingKey: u.pricing_key,
  quantity: formatDecimal(u.baseline_quantity, 2),
  unit: u.usage_unit,
  period: u.period,
  periodText: PERIOD_TEXT[u.period],
  assumption: u.assumption,
});

export const freeTierStepView = (s: FreeTierStep): FreeTierStepView => ({
  service: s.service_name,
  alternative: s.alternative,
  eligibility: s.eligibility_notes,
  region: s.region_notes,
  limits: s.limits_and_overage,
});

export const riskView = (r: Risk): RiskView => ({
  severity: describeSeverity(r.severity),
  title: r.title,
  explanation: r.explanation,
  mitigation: r.mitigation,
  fix: `Fix: ${r.mitigation}`,
});

export interface AuditSectionsView {
  projectName: string;
  projectSummary: string;
  components: ComponentView[];
  usage: UsageView[];
  freeTierPath: FreeTierStepView[];
  freeTierNote: string;
  /** In API order (Streamlit does not reorder them). */
  risks: RiskView[];
  assumptions: string[];
}

export function auditSections(audit: CloudAuditResponse): AuditSectionsView {
  return {
    projectName: audit.project_name,
    projectSummary: audit.project_summary,
    components: audit.components.map(componentView),
    usage: audit.usage.map(usageView),
    freeTierPath: audit.free_tier_path.map(freeTierStepView),
    freeTierNote: FREE_PATH_NOTE,
    risks: audit.risks.map(riskView),
    assumptions: [...audit.assumptions],
  };
}

export interface HiddenCostTraps {
  unknownLines: CostLineView[];
  droppedKeys: string[];
  notes: string[];
  assumptions: string[];
  /** Set when the exchange rate is the labelled fallback, e.g. "278.00 PKR/USD (fallback, not live)". */
  fallbackRate: string | null;
  isEmpty: boolean;
}

/** Requirement 4.11, from API data only. */
export function hiddenCostTraps(audit: CloudAuditResponse, costs: CostView): HiddenCostTraps {
  const fallbackRate = costs.rate.live ? null : `${costs.rate.text} (${costs.rate.label})`;
  const traps = {
    unknownLines: [...costs.unknownLines],
    droppedKeys: [...costs.droppedKeys],
    notes: [...costs.notes],
    assumptions: [...audit.assumptions],
    fallbackRate,
  };
  const isEmpty =
    traps.unknownLines.length === 0 &&
    traps.droppedKeys.length === 0 &&
    traps.notes.length === 0 &&
    traps.assumptions.length === 0 &&
    fallbackRate === null;
  return { ...traps, isEmpty };
}

export interface AuditView extends AuditSectionsView {
  attribution: Attribution;
  highestSeverity: SeverityInfo;
  costs: CostView;
  traps: HiddenCostTraps;
  diagram: { text: string[]; valid: boolean };
}

/** One call for the whole results page. `costs` may be a newer reprice result. */
export function buildAuditView(result: AuditResponse, costs = result.costs): AuditView {
  const costView = buildCostView(costs);
  return {
    ...auditSections(result.audit),
    attribution: attribution(result),
    highestSeverity: describeSeverity(result.highest_severity),
    costs: costView,
    traps: hiddenCostTraps(result.audit, costView),
    diagram: { text: [...result.diagram.text], valid: result.diagram.valid },
  };
}
