/**
 * useSamplePreview (Requirements 2.6, 10.7; design.md "Landing page").
 *
 * Nothing is requested at mount, even when the preview is visible on first
 * paint. The first time the user scrolls with the preview in view, focus
 * enters it, or `activate()` is called ("Explore a sample"), the hook loads
 * `GET /api/presets` if it is not cached yet, then `POST /api/audits
 * {"preset": name}` for the selected preset (the first one by default).
 *
 * Successful responses are cached in memory for the visit (module-level
 * Map, so returning to `/` reuses them); nothing is written to any storage
 * API, and failures are never cached. Requests are aborted on unmount and
 * when another preset is chosen, so only the latest one applies.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { createAudit, getPresets, isApiError, type ApiError, type AuditResponse, type PresetsResponse } from "../api";
import { clientError } from "../api/errors";

export type SamplePreviewStatus = "idle" | "loading" | "ready" | "error";

export interface SamplePreviewState {
  status: SamplePreviewStatus;
  presets: PresetsResponse | null;
  selectedPreset: string | null;
  result: AuditResponse | null;
  error: ApiError | null;
}

export interface SamplePreviewApi extends SamplePreviewState {
  /** Callback ref for the preview's root element (observed until the first load). */
  rootRef: (element: HTMLElement | null) => void;
  /** Starts loading (also called on focus); does nothing once started. */
  activate: () => void;
  /** Shows another preset, loading it unless cached. */
  selectPreset: (name: string) => void;
}

let presetsCache: PresetsResponse | null = null;
const auditCache = new Map<string, AuditResponse>();

/** Test helper: forget what this visit has loaded. */
export function clearSamplePreviewCache(): void {
  presetsCache = null;
  auditCache.clear();
}

const IDLE: SamplePreviewState = { status: "idle", presets: null, selectedPreset: null, result: null, error: null };

function asApiError(error: unknown): ApiError {
  return isApiError(error) ? error : clientError("unexpected");
}

function isAbort(error: unknown): boolean {
  return (error instanceof DOMException || error instanceof Error) && error.name === "AbortError";
}

export function useSamplePreview(): SamplePreviewApi {
  const [state, setState] = useState<SamplePreviewState>(IDLE);
  const [active, setActive] = useState(false);
  const [wanted, setWanted] = useState<string | null>(null);
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [attempt, setAttempt] = useState(0);
  const started = useRef(false);

  const activate = useCallback(() => {
    if (started.current) return;
    started.current = true;
    setActive(true);
  }, []);

  const selectPreset = useCallback((name: string) => {
    started.current = true;
    setActive(true);
    setWanted(name);
    setAttempt((n) => n + 1);
  }, []);

  // A user scroll that leaves the preview in view (Requirement 2.6). The observer only
  // tracks visibility: its first callback at load, or a visible preview on first paint,
  // never starts anything. Loading starts once a scroll that follows real user input
  // (wheel, touch, a key or a pointer press) has happened while the preview is in view.
  // Scroll restoration or a programmatic scroll at load has no input before it, so it
  // does not count.
  useEffect(() => {
    if (!element || active) return;
    let visible = false;
    let userInput = false;
    let userScrolled = false;
    const check = () => {
      if (userScrolled && visible) activate();
    };
    const onInput = () => {
      userInput = true;
    };
    const onScroll = () => {
      if (!userInput) return;
      userScrolled = true;
      if (typeof IntersectionObserver === "undefined") {
        const rect = element.getBoundingClientRect();
        visible = rect.bottom > 0 && rect.top < window.innerHeight;
      }
      check();
    };
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver((entries) => {
            const last = entries.at(-1);
            if (last) visible = last.isIntersecting;
            check();
          });
    observer?.observe(element);
    const inputs = ["wheel", "touchmove", "keydown", "pointerdown"] as const;
    for (const type of inputs) window.addEventListener(type, onInput, { capture: true, passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer?.disconnect();
      for (const type of inputs) window.removeEventListener(type, onInput, { capture: true });
      window.removeEventListener("scroll", onScroll);
    };
  }, [element, active, activate]);

  // Load presets (once per visit), then the wanted preset's audit (once per preset per visit).
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function load() {
      let presets = presetsCache;
      if (!presets) {
        setState((s) => ({ ...s, status: "loading", error: null }));
        presets = await getPresets({ signal });
        presetsCache = presets;
      }
      const names = presets.presets.map((p) => p.name);
      const name = wanted !== null && names.includes(wanted) ? wanted : (names[0] ?? null);
      if (name === null) {
        setState({ status: "error", presets, selectedPreset: null, result: null, error: clientError("unexpected") });
        return;
      }
      const cached = auditCache.get(name);
      if (cached) {
        setState({ status: "ready", presets, selectedPreset: name, result: cached, error: null });
        return;
      }
      setState({ status: "loading", presets, selectedPreset: name, result: null, error: null });
      const result = await createAudit({ preset: name }, { signal });
      auditCache.set(name, result);
      if (!signal.aborted) setState({ status: "ready", presets, selectedPreset: name, result, error: null });
    }

    load().catch((error: unknown) => {
      if (signal.aborted || isAbort(error)) return;
      setState((s) => ({ ...s, status: "error", result: null, error: asApiError(error) }));
    });
    return () => controller.abort();
  }, [active, wanted, attempt]);

  return { ...state, rootRef: setElement, activate, selectPreset };
}
