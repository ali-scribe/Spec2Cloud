/**
 * Server health (design.md, Hooks): one GET /api/health per app load, aborted
 * on unmount, no retry loop. The state only ever reflects a real response or
 * a real failure; while the request runs it is "loading".
 *
 * AppShell calls useHealth() once and shares the result through
 * HealthContext, so the header, footer and later the planner read the same
 * response instead of requesting it again.
 */
import { createContext, useContext, useEffect, useState } from "react";

import { getHealth, isApiError, type ApiError, type HealthResponse } from "../api";
import { clientError } from "../api/errors";

export type HealthState =
  | { status: "loading" }
  | { status: "ready"; health: HealthResponse }
  | { status: "error"; error: ApiError };

export function useHealth(): HealthState {
  const [state, setState] = useState<HealthState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    getHealth({ signal: controller.signal }).then(
      (health) => {
        if (!controller.signal.aborted) setState({ status: "ready", health });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", error: isApiError(error) ? error : clientError("unexpected") });
      },
    );
    return () => controller.abort();
  }, []);

  return state;
}

export const HealthContext = createContext<HealthState>({ status: "loading" });

/** The health state shared by AppShell. "loading" outside the shell. */
export function useHealthState(): HealthState {
  return useContext(HealthContext);
}
