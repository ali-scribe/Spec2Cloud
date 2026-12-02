/**
 * Title block (DESIGN-SYSTEM.md section 11; Requirement 3.9, 15.1).
 *
 * Task 10 builds the empty frame, the generating state and the first cells of
 * a result (project, source, users); task 11.1 adds the rate, price-list
 * date, revision wording and signature. The empty frame shows field names and
 * dashes only, never a number.
 */
import type { AuditResponse } from "../../api";
import { formatUsers } from "../../lib/format";
import { attribution } from "../../lib/model";
import { cx } from "../ui/styles";

export const EMPTY_VALUE = "\u2014";
export const EMPTY_FIELDS = ["Project", "Source", "Users", "Exchange rate", "Price list", "Revision"] as const;
export const EMPTY_SENTENCE = "Pick an offline sample or describe your app, then Generate.";
export const GENERATING_TEXT = "Generating your plan";
export const STALE_TEXT = "Previous result: the latest request failed";

export type TitleBlockProps =
  | { variant: "empty"; loading?: boolean }
  | { variant: "result"; result: AuditResponse; stale?: boolean; loading?: boolean };

function Cell({ name, value, mono = false }: { name: string; value: string; mono?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 border-rule px-3 py-2">
      <dt className="text-xs text-text-2">{name}</dt>
      <dd className={cx("truncate text-sm text-text", mono && "font-mono tabular-nums")}>{value}</dd>
    </div>
  );
}

function Progress() {
  // Indeterminate: no value, so no invented percentage. It stops when the request ends.
  return (
    <div
      role="progressbar"
      aria-label={GENERATING_TEXT}
      className="h-1 w-full overflow-hidden bg-surface"
      data-progress="indeterminate"
    >
      <div className="h-full w-1/3 bg-ink motion-safe:animate-pulse" />
    </div>
  );
}

export function TitleBlock(props: TitleBlockProps) {
  const cells =
    props.variant === "empty"
      ? EMPTY_FIELDS.map((name) => <Cell key={name} name={name} value={EMPTY_VALUE} />)
      : [
          <Cell key="project" name="Project" value={props.result.audit.project_name} />,
          <Cell key="source" name="Source" value={attribution(props.result).label} />,
          <Cell key="users" name="Users" value={formatUsers(props.result.costs.summary.users)} mono />,
        ];
  const stale = props.variant === "result" && props.stale;
  return (
    <div className="rounded-panel border-2 border-control bg-surface-2" data-title-block={props.variant}>
      {props.loading && <Progress />}
      {stale && (
        <p className="border-b border-rule px-3 py-2 text-sm font-semibold text-warn" data-stale="">
          {STALE_TEXT}
        </p>
      )}
      <dl className="grid grid-cols-1 divide-y divide-rule sm:grid-cols-3 sm:divide-y-0">{cells}</dl>
    </div>
  );
}
