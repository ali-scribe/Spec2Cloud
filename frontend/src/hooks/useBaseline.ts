/**
 * The 5,000-user baseline CostResult for one audit (Requirements 6.6, 19.5;
 * design.md "useBaseline"; D3). It comes only from the API: the audit's own
 * costs when the audit was requested at 5,000 users, otherwise one
 * POST /api/costs at 5,000 users, made at most once per result and aborted
 * when the result changes or the component unmounts. Nothing is priced here.
 */
import { useEffect, useMemo, useState } from "react";

import { calculateCosts, type AuditResponse, type CostResult } from "../api";
import { BASELINE_USERS } from "../lib/limits";

export type BaselineState =
  | { status: "ready"; baseline: CostResult }
  | { status: "loading" }
  | { status: "error" }
  | { status: "none" };

interface Fetched {
  result: AuditResponse;
  state: BaselineState;
}

export function useBaseline(result: AuditResponse | null): BaselineState {
  const own = result !== null && result.costs.summary.users === BASELINE_USERS;
  const [fetched, setFetched] = useState<Fetched | null>(null);

  useEffect(() => {
    if (result === null || own) return;
    const controller = new AbortController();
    calculateCosts({ usage: result.audit.usage, users: BASELINE_USERS }, { signal: controller.signal }).then(
      (baseline) => {
        if (!controller.signal.aborted) setFetched({ result, state: { status: "ready", baseline } });
      },
      () => {
        if (!controller.signal.aborted) setFetched({ result, state: { status: "error" } });
      },
    );
    return () => controller.abort();
  }, [result, own]);

  // One stable object per state, so memoised sheets do not re-render on every keystroke.
  return useMemo<BaselineState>(() => {
    if (result === null) return { status: "none" };
    if (own) return { status: "ready", baseline: result.costs };
    if (fetched && fetched.result === result) return fetched.state;
    return { status: "loading" };
  }, [result, own, fetched]);
}
