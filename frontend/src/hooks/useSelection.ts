/**
 * useSelection (Requirements 18.1, 18.4-18.7, 18.9; design.md State).
 *
 * - One Selection per shown result. A new result (`resultKey` changes)
 *   clears it; a reprice keeps it only while its item still exists.
 * - The hash is read once, at mount, and only when `restoreFromHash` is set
 *   (the first result of the visit). A hash that is malformed, names a
 *   service, or names an absent item selects nothing.
 * - The Selection is mirrored with `history.replaceState` only, never
 *   `pushState`. A service, or no Selection, removes any `#select=` hash;
 *   other hashes are left alone. The app never listens for `hashchange`.
 * - Esc clears it unless an inner layer (drawer, popover, tooltip, dialog,
 *   explorer) handled the key first, or the key was typed in a text field.
 * - Each change to a new item is announced once; nothing scrolls here. A
 *   Selection restored from the hash goes to `onRestored` when given, so the
 *   page can announce it after "Plan ready" in the same message.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { useAnnounce } from "../components/layout/LiveRegion";
import {
  HASH_PREFIX,
  describeSelection,
  encodeSelectionHash,
  parseSelectionHash,
  resolveSelection,
  type Selection,
  type SelectionContext,
} from "../lib/selection";

export interface UseSelectionOptions {
  /** Changes only when a new Audit_Result is shown. */
  resultKey: unknown;
  context: SelectionContext;
  /** Apply `location.hash` at mount (the first result shown on this visit). */
  restoreFromHash: boolean;
  /**
   * Receives the announcement for a Selection restored from the hash instead
   * of the live region, so the owner can say it after its own "Plan ready"
   * message (child effects run before the parent's in the same commit).
   * Called at most once per mount, and never for an ignored hash.
   */
  onRestored?: (message: string) => void;
}

export interface SelectionApi {
  selection: Selection | null;
  select: (next: Selection | null) => void;
}

function currentHash(): string {
  return typeof window === "undefined" ? "" : window.location.hash;
}

/** Writes `hash`, or removes a `#select=` hash when `hash` is null. Never pushes a history entry. */
export function writeSelectionHash(hash: string | null): void {
  if (typeof window === "undefined") return;
  const { pathname, search, hash: current } = window.location;
  if (hash !== null) {
    if (current !== hash) window.history.replaceState(window.history.state, "", `${pathname}${search}${hash}`);
  } else if (current.startsWith(HASH_PREFIX)) {
    window.history.replaceState(window.history.state, "", `${pathname}${search}`);
  }
}

function isTextField(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"));
}

export function useSelection({ resultKey, context, restoreFromHash, onRestored }: UseSelectionOptions): SelectionApi {
  const [state, setState] = useState<{ resultKey: unknown; selection: Selection | null }>(() => ({
    resultKey,
    selection: restoreFromHash ? resolveSelection(parseSelectionHash(currentHash()), context) : null,
  }));

  // A new result clears; a stale item (after a reprice) clears.
  const kept = state.resultKey === resultKey ? state.selection : null;
  const selection = resolveSelection(kept, context);
  if (state.resultKey !== resultKey || state.selection !== selection) {
    setState({ resultKey, selection });
  }

  const select = useCallback((next: Selection | null) => {
    setState((s) => ({ resultKey: s.resultKey, selection: next }));
  }, []);

  // Leaving the results removes the Selection's hash.
  useEffect(() => () => writeSelectionHash(null), []);

  const hash = encodeSelectionHash(selection);
  useEffect(() => {
    writeSelectionHash(hash);
  }, [hash]);

  const announce = useAnnounce();
  const id = selection ? `${selection.kind}:${selection.key}` : null;
  const message = describeSelection(selection, context);
  const announced = useRef<string | null>(null);
  // The id restored at mount, until its one announcement is made.
  const restored = useRef<string | null>(state.selection ? `${state.selection.kind}:${state.selection.key}` : null);
  useEffect(() => {
    if (id === announced.current) return;
    announced.current = id;
    const wasRestored = id !== null && id === restored.current;
    restored.current = null;
    if (id === null || !message) return;
    if (wasRestored && onRestored) onRestored(message);
    else announce(message);
  }, [id, message, announce, onRestored]);

  const active = selection !== null;
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || isTextField(event.target)) return;
      select(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [active, select]);

  return { selection, select };
}
