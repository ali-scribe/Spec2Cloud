import { act, renderHook } from "@testing-library/react";
import { StrictMode, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const announce = vi.hoisted(() => vi.fn());
vi.mock("../components/layout/LiveRegion", () => ({ useAnnounce: () => announce }));

import type { AuditResponse, CostResult } from "../api/types";
import { parseSafeDiagram } from "../lib/diagramGrammar";
import type { SelectionContext } from "../lib/selection";
import { auditFixture, costFixture } from "../test/fixtures";
import { useSelection, type UseSelectionOptions } from "./useSelection";

function contextOf(result: AuditResponse, costs: CostResult = result.costs): SelectionContext {
  const parsed = parseSafeDiagram(result.diagram.mermaid);
  return {
    lines: costs.summary.lines,
    components: result.audit.components,
    nodes: new Map(parsed.ok ? parsed.diagram.nodes.map((n) => [n.id, n.label]) : []),
  };
}

const CARPOOL = auditFixture("audit-preset-campus-carpool-fyp");
const FOOD = auditFixture("audit-preset-lahore-food-rescue");
const READS = "firestore.reads";

function setHash(hash: string) {
  window.history.replaceState(null, "", `/plan?preset=x${hash}`);
}

function renderSelection(initial: Partial<UseSelectionOptions> = {}, strict = false) {
  const props: UseSelectionOptions = { resultKey: CARPOOL, context: contextOf(CARPOOL), restoreFromHash: false, ...initial };
  const wrapper = strict ? ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode> : undefined;
  return renderHook((p: UseSelectionOptions) => useSelection(p), { initialProps: props, wrapper });
}

let push: ReturnType<typeof vi.spyOn>;
let replace: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  setHash("");
  announce.mockClear();
  push = vi.spyOn(window.history, "pushState");
  replace = vi.spyOn(window.history, "replaceState");
});
afterEach(() => {
  push.mockRestore();
  replace.mockRestore();
});

describe("useSelection and the URL hash", () => {
  it("mirrors a line with replaceState only, keeping the path and query", () => {
    const { result } = renderSelection();
    act(() => result.current.select({ kind: "line", key: READS }));
    expect(window.location.hash).toBe(`#select=line:${READS}`);
    expect(window.location.search).toBe("?preset=x");
    expect(replace).toHaveBeenCalled();
    act(() => result.current.select({ kind: "component", key: "1" }));
    expect(window.location.hash).toBe("#select=component:1");
    expect(push).not.toHaveBeenCalled();
  });

  it("a service works in the interface but removes the selection hash", () => {
    const { result } = renderSelection();
    act(() => result.current.select({ kind: "line", key: READS }));
    act(() => result.current.select({ kind: "service", key: "Cloud Run" }));
    expect(result.current.selection).toEqual({ kind: "service", key: "Cloud Run" });
    expect(window.location.hash).toBe("");
    expect(push).not.toHaveBeenCalled();
  });

  it("restores a valid hash for the first result", () => {
    setHash(`#select=line:${READS}`);
    const { result } = renderSelection({ restoreFromHash: true });
    expect(result.current.selection).toEqual({ kind: "line", key: READS });
    expect(window.location.hash).toBe(`#select=line:${READS}`);
  });

  it.each([
    "#select=service:Cloud%20Run",
    "#select=line:made_up.key",
    "#select=line:<script>",
    "#select=component:99",
    "#select=node:ZZ",
    "#select=nonsense",
  ])("ignores %s, selects nothing and removes it", (hash) => {
    setHash(hash);
    const { result } = renderSelection({ restoreFromHash: true });
    expect(result.current.selection).toBeNull();
    expect(window.location.hash).toBe("");
    expect(announce).not.toHaveBeenCalled();
  });

  it("does not read the hash unless asked, and leaves a non-selection hash alone", () => {
    setHash(`#select=line:${READS}`);
    const first = renderSelection({ restoreFromHash: false });
    expect(first.result.current.selection).toBeNull();
    first.unmount();
    setHash("#main");
    const second = renderSelection({ restoreFromHash: false });
    expect(window.location.hash).toBe("#main");
    second.unmount();
  });

  it("the restore opportunity is used once: a later hash is not read by the same instance", () => {
    const { result, rerender } = renderSelection({ restoreFromHash: true });
    setHash(`#select=line:${READS}`);
    rerender({ resultKey: CARPOOL, context: contextOf(CARPOOL), restoreFromHash: true });
    expect(result.current.selection).toBeNull();
  });

  it("removes the hash when the results unmount", () => {
    const { result, unmount } = renderSelection();
    act(() => result.current.select({ kind: "line", key: READS }));
    unmount();
    expect(window.location.hash).toBe("");
  });
});

describe("useSelection lifecycle", () => {
  it("a new Audit_Result clears the Selection and its hash", () => {
    const { result, rerender } = renderSelection();
    act(() => result.current.select({ kind: "line", key: READS }));
    rerender({ resultKey: FOOD, context: contextOf(FOOD), restoreFromHash: false });
    expect(result.current.selection).toBeNull();
    expect(window.location.hash).toBe("");
  });

  it("a new result object clears even when the same line exists in it", () => {
    const again = auditFixture("audit-preset-campus-carpool-fyp");
    const { result, rerender } = renderSelection();
    act(() => result.current.select({ kind: "line", key: READS }));
    rerender({ resultKey: again, context: contextOf(again), restoreFromHash: false });
    expect(result.current.selection).toBeNull();
  });

  it("repricing keeps a Selection whose item still exists", () => {
    const repriced = costFixture("costs-campus-carpool-fyp-100000");
    const { result, rerender } = renderSelection();
    act(() => result.current.select({ kind: "line", key: READS }));
    announce.mockClear();
    rerender({ resultKey: CARPOOL, context: contextOf(CARPOOL, repriced), restoreFromHash: false });
    expect(result.current.selection).toEqual({ kind: "line", key: READS });
    expect(announce).not.toHaveBeenCalled();
  });

  it("repricing clears a Selection whose item is gone", () => {
    const { result, rerender } = renderSelection();
    act(() => result.current.select({ kind: "line", key: READS }));
    const fewer = { ...contextOf(CARPOOL), lines: CARPOOL.costs.summary.lines.filter((l) => l.pricing_key !== READS) };
    rerender({ resultKey: CARPOOL, context: fewer, restoreFromHash: false });
    expect(result.current.selection).toBeNull();
    expect(window.location.hash).toBe("");
    // It does not come back when the line returns.
    rerender({ resultKey: CARPOOL, context: contextOf(CARPOOL), restoreFromHash: false });
    expect(result.current.selection).toBeNull();
  });
});

describe("useSelection keyboard and announcements", () => {
  it("Esc clears the Selection and removes the hash", () => {
    const { result } = renderSelection();
    act(() => result.current.select({ kind: "line", key: READS }));
    act(() => {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(result.current.selection).toBeNull();
    expect(window.location.hash).toBe("");
  });

  it("Esc already handled by an inner layer, or typed in a text field, keeps it", () => {
    const { result } = renderSelection();
    act(() => result.current.select({ kind: "line", key: READS }));
    act(() => {
      const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      event.preventDefault();
      document.body.dispatchEvent(event);
    });
    const input = document.createElement("input");
    document.body.append(input);
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    input.remove();
    expect(result.current.selection).toEqual({ kind: "line", key: READS });
  });

  it("announces each new item once, with its line count, and never scrolls", () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const { result } = renderSelection({}, true);
    const runLines = CARPOOL.costs.summary.lines.filter((l) => l.service_name === "Cloud Run").length;
    act(() => result.current.select({ kind: "service", key: "Cloud Run" }));
    act(() => result.current.select({ kind: "service", key: "Cloud Run" }));
    expect(announce.mock.calls).toEqual([[`Selected Cloud Run, ${runLines} lines`]]);
    act(() => result.current.select(null));
    expect(announce).toHaveBeenCalledTimes(1);
    expect(scroll).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
    scrollTo.mockRestore();
  });

  it("with onRestored, a restored Selection goes to it once (StrictMode), not to the live region; later ones announce", () => {
    setHash("#select=component:0");
    const onRestored = vi.fn();
    const { result } = renderSelection({ restoreFromHash: true, onRestored }, true);
    expect(onRestored).toHaveBeenCalledTimes(1);
    expect(String(onRestored.mock.calls[0]?.[0]).startsWith(`Selected ${CARPOOL.audit.components[0]?.name}, `)).toBe(true);
    expect(announce).not.toHaveBeenCalled();
    act(() => result.current.select({ kind: "line", key: READS }));
    expect(announce).toHaveBeenCalledTimes(1);
    expect(onRestored).toHaveBeenCalledTimes(1);
  });

  it.each(["#select=line:made_up.key", "#select=service:Cloud%20Run", "#select=line:%3Cscript%3E"])(
    "an ignored hash %s calls neither onRestored nor the live region",
    (hash) => {
      setHash(hash);
      const onRestored = vi.fn();
      renderSelection({ restoreFromHash: true, onRestored }, true);
      expect(onRestored).not.toHaveBeenCalled();
      expect(announce).not.toHaveBeenCalled();
    },
  );

  it("a restored Selection is announced once under StrictMode", () => {
    setHash("#select=component:0");
    renderSelection({ restoreFromHash: true }, true);
    expect(announce).toHaveBeenCalledTimes(1);
    expect(String(announce.mock.calls[0]?.[0]).startsWith(`Selected ${CARPOOL.audit.components[0]?.name}, `)).toBe(true);
  });
});
