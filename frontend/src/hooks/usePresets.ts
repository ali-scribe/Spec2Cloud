/**
 * The offline presets (design.md, State): one GET /api/presets per mount,
 * aborted on unmount, no retry loop. Only names and descriptions the server
 * sent are ever shown.
 */
import { useEffect, useState } from "react";

import { getPresets, isApiError, type ApiError, type PresetsResponse } from "../api";
import { clientError } from "../api/errors";

export type PresetsState =
  | { status: "loading" }
  | { status: "ready"; presets: PresetsResponse }
  | { status: "error"; error: ApiError };

export function usePresets(): PresetsState {
  const [state, setState] = useState<PresetsState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    getPresets({ signal: controller.signal }).then(
      (presets) => {
        if (!controller.signal.aborted) setState({ status: "ready", presets });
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
