/**
 * Title block wording (Requirement 15.2, 15.6). Words only: no money and no
 * arithmetic beyond formatting the users value and the Revision the planner
 * already holds.
 */
import type { AuditSource } from "../api/types";
import { BASELINE_USERS } from "./limits";
import { formatUsers } from "./format";

export const SIGNATURE_GEMINI = "Gemini proposed the architecture. Python priced it.";
export const SIGNATURE_SAMPLE = "Illustrative sample, not Gemini output. Python priced it.";

/** "At 5,000 users (baseline)" or "At 20,000 users · Revision 3". */
export function revisionText(users: number, revision: number): string {
  if (users === BASELINE_USERS) return `At ${formatUsers(users)} users (baseline)`;
  return `At ${formatUsers(users)} users \u00b7 Revision ${formatUsers(revision)}`;
}

/** The signature line: who proposed the architecture, and that Python priced it. */
export function signatureText(source: AuditSource): string {
  return source === "sample" ? SIGNATURE_SAMPLE : SIGNATURE_GEMINI;
}

/** "price checked 2026-11-29", or null when the server sent no date (never invented). */
export function priceCheckedText(date: string | null | undefined): string | null {
  const value = date?.trim();
  return value ? `price checked ${value}` : null;
}
