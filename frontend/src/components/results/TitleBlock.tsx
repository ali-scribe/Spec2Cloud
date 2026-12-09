/**
 * Title block (DESIGN-SYSTEM.md sections 2 and 11; Requirements 3.9, 4.1,
 * 15.1-15.3, 15.6, 15.8, 15.9).
 *
 * A ruled 3 x 2 strip: project, source, users, exchange rate, price list and
 * revision, then the signature line. Every value comes from the API: the
 * audit, the shown CostResult and the price-list date from GET /api/health.
 * A value the server did not send is shown as "Not available", never guessed.
 * The empty frame shows field names and dashes only, never a number.
 */
import { useLayoutEffect, useRef } from "react";

import type { AuditResponse, CostResult } from "../../api";
import { play } from "../../lib/animate";
import { EASING, durationMs } from "../../lib/motion";
import { formatRate, formatUsers } from "../../lib/format";
import { attribution } from "../../lib/model";
import { priceCheckedText, revisionText, signatureText } from "../../lib/revision";
import { Badge } from "../ui/Badge";
import { cx } from "../ui/styles";
import { IndeterminateProgress } from "./IndeterminateProgress";

export const EMPTY_VALUE = "\u2014";
export const EMPTY_FIELDS = ["Project", "Source", "Users", "Exchange rate", "Price list", "Revision"] as const;
export const EMPTY_SENTENCE = "Pick an offline sample or describe your app, then Generate.";
export const GENERATING_TEXT = "Generating your plan";
export const STALE_TEXT = "Previous result: the latest request failed";
export const NOT_AVAILABLE = "Not available";

export interface ResultTitleBlockProps {
  variant: "result";
  result: AuditResponse;
  /** The CostResult shown now (a reprice may replace the audit's own costs). */
  costs?: CostResult;
  /** 1 for the audit's own costs; the planner increases it per reprice. */
  revision?: number;
  /** pricing_last_verified from GET /api/health, or null when unknown. */
  priceListDate?: string | null;
  stale?: boolean;
  loading?: boolean;
}

export type TitleBlockProps = { variant: "empty"; loading?: boolean } | ResultTitleBlockProps;

function Cell({ name, value, mono = false }: { name: string; value: string; mono?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 px-3 py-2">
      <dt className="text-xs text-text-2">{name}</dt>
      <dd className={cx("break-words text-sm text-text", mono && "font-mono tabular-nums")}>{value}</dd>
    </div>
  );
}

const GRID =
  "grid grid-cols-1 divide-y divide-rule sm:grid-cols-3 sm:divide-y-0 sm:[&>*:nth-child(n+4)]:border-t sm:[&>*:nth-child(n+4)]:border-rule";

function resultCells(props: ResultTitleBlockProps) {
  const costs = props.costs ?? props.result.costs;
  const { users } = costs.summary;
  const revision = props.revision ?? 1;
  return [
    <Cell key="project" name="Project" value={props.result.audit.project_name} />,
    <Cell key="source" name="Source" value={attribution(props.result).label} />,
    <Cell key="users" name="Users" value={formatUsers(users)} mono />,
    <Cell key="rate" name="Exchange rate" value={`${formatRate(costs.rate.rate)} (${costs.rate.label})`} mono />,
    <Cell key="price" name="Price list" value={priceCheckedText(props.priceListDate) ?? NOT_AVAILABLE} />,
    <Cell key="revision" name="Revision" value={revisionText(users, revision)} />,
  ];
}

export function TitleBlock(props: TitleBlockProps) {
  const isResult = props.variant === "result";
  const costs = isResult ? (props.costs ?? props.result.costs) : null;
  // The 2 px ink rule draws once per new Audit_Result (not per reprice); instant under reduced motion.
  const rule = useRef<HTMLDivElement>(null);
  const resultKey = isResult ? props.result : null;
  useLayoutEffect(() => {
    if (!resultKey) return;
    const animation = play(rule.current, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
      duration: durationMs("draw"),
      easing: EASING.out,
    });
    return () => animation?.cancel();
  }, [resultKey]);
  return (
    <div className="rounded-panel border-2 border-control bg-surface-2" data-title-block={props.variant}>
      {props.loading && <IndeterminateProgress label={GENERATING_TEXT} className="bg-surface" />}
      {isResult && props.stale && (
        <p className="border-b border-rule px-3 py-2 text-sm font-semibold text-warn" data-stale="">
          {STALE_TEXT}
        </p>
      )}
      <dl className={GRID}>
        {isResult
          ? resultCells(props)
          : EMPTY_FIELDS.map((name) => <Cell key={name} name={name} value={EMPTY_VALUE} />)}
      </dl>
      {isResult && <div ref={rule} aria-hidden="true" className="h-0.5 w-full origin-left bg-ink" data-title-rule="" />}
      {isResult && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
          <p className="text-sm text-text-2" data-signature="">
            {signatureText(props.result.source)}
          </p>
          {costs && !costs.rate.live && (
            <span data-fallback-rate="">
              <Badge tone="warn">{costs.rate.label}</Badge>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
