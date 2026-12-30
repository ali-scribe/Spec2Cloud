import { useEffect, useState } from "react";

import { getHealth, type HealthResponse } from "../api";

export interface HealthState {
  status: "loading" | "online" | "offline";
  data: HealthResponse | null;
}

export function useBackendHealth(): HealthState {
  const [state, setState] = useState<HealthState>({ status: "loading", data: null });

  useEffect(() => {
    const controller = new AbortController();
    getHealth({ signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ status: "online", data });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({ status: "offline", data: null });
        }
      });
    return () => controller.abort();
  }, []);

  return state;
}
