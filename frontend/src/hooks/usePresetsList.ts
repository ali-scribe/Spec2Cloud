import { useEffect, useState } from "react";

import { getPresets, type PresetInfo } from "../api";

export interface PresetsState {
  loading: boolean;
  presets: PresetInfo[];
  sampleLabel: string;
  error: string | null;
}

export function usePresetsList(): PresetsState {
  const [state, setState] = useState<PresetsState>({
    loading: true,
    presets: [],
    sampleLabel: "Illustrative sample, not Gemini output",
    error: null,
  });

  useEffect(() => {
    const controller = new AbortController();
    getPresets({ signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          setState({
            loading: false,
            presets: res.presets,
            sampleLabel: res.sample_label,
            error: null,
          });
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          const message = err instanceof Error ? err.message : "Could not load offline presets.";
          setState({
            loading: false,
            presets: [],
            sampleLabel: "Illustrative sample, not Gemini output",
            error: message,
          });
        }
      });
    return () => controller.abort();
  }, []);

  return state;
}
