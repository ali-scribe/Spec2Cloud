/**
 * Component list for S-03 (Requirements 4.12, 8.7, 17.8, 17.12): one row per
 * `audit.components` item with its category word and marker shape, name,
 * cloud service and purpose. A row is a button: hover or focus shows a
 * tooltip with the name and category; click or Enter selects it. The selected
 * row gets the selected surface and a 2 px rule. Below 768 px the detail
 * opens in a Drawer (kept mounted, showing the last component while it
 * animates out); from 768 px it sits below the list. With `onSelect`
 * the open row comes from the shared Selection (`selectedIndex`), and rows in
 * `highlighted` (exact `cloud_service` matches of a selected line or service)
 * get the selected surface without opening; without it the list keeps its
 * own local selection.
 */
import { useEffect, useState } from "react";

import type { Component, FreeTierStep, LineCost } from "../../api";
import { CATEGORY_WORD, CategoryMarker } from "../ui/CategoryMarker";
import { Drawer } from "../ui/Drawer";
import { Tooltip } from "../ui/Tooltip";
import { FOCUS_RING, MIN_TARGET, cx } from "../ui/styles";
import { ComponentDetailPanel } from "./ComponentDetailPanel";

export const SMALL_SCREEN_QUERY = "(max-width: 47.99rem)";

function useSmallScreen(): boolean {
  const query = () => (typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(SMALL_SCREEN_QUERY) : null);
  const [small, setSmall] = useState(() => query()?.matches ?? false);
  useEffect(() => {
    const q = query();
    if (!q) return;
    const onChange = () => setSmall(q.matches);
    q.addEventListener("change", onChange);
    return () => q.removeEventListener("change", onChange);
  }, []);
  return small;
}

export interface ComponentListProps {
  components: readonly Component[];
  lines: readonly LineCost[];
  steps: readonly FreeTierStep[];
  onShowCost?: (cloudService: string) => void;
  /** Controlled: the component whose detail is open. */
  selectedIndex?: number | null;
  /** Controlled: components linked to the Selection without being open. */
  highlighted?: ReadonlySet<number>;
  onSelect?: (index: number | null) => void;
  /** False keeps the small-screen Drawer closed (a service selection moves focus to S-02). */
  openInDrawer?: boolean;
}

export function ComponentList({
  components,
  lines,
  steps,
  onShowCost,
  selectedIndex,
  highlighted,
  onSelect,
  openInDrawer = true,
}: ComponentListProps) {
  const [local, setLocal] = useState<number | null>(null);
  const controlled = onSelect !== undefined;
  const selected = controlled ? (selectedIndex ?? null) : local;
  const setSelected = controlled ? onSelect : setLocal;
  const small = useSmallScreen();
  const current = selected !== null ? components[selected] : undefined;
  // The Drawer keeps showing the last component while it animates out after the selection clears.
  const [drawerItem, setDrawerItem] = useState<Component | undefined>(current);
  if (current && current !== drawerItem) setDrawerItem(current);

  if (components.length === 0) return <p className="text-sm text-text-2">No components were sent with this result.</p>;

  return (
    <div className="flex flex-col gap-3" data-component-list="">
      <h3 className="text-sm font-semibold">Components</h3>
      <ul className="flex flex-col gap-1">
        {components.map((component, index) => {
          const isSelected = index === selected;
          const isLinked = !isSelected && (highlighted?.has(index) ?? false);
          return (
            <li key={`${component.name}-${index}`}>
              <Tooltip content={`${component.name} \u00b7 ${CATEGORY_WORD[component.category]}`} className="w-full">
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelected(isSelected ? null : index)}
                  className={cx(
                    "flex w-full flex-col items-start gap-0.5 rounded-control border-l-2 px-3 py-2 text-left hover:bg-hover",
                    isSelected || isLinked ? "border-ink bg-selected" : "border-transparent",
                    MIN_TARGET,
                    FOCUS_RING,
                  )}
                  data-component={index}
                  data-linked={isLinked || undefined}
                >
                  <CategoryMarker category={component.category} className="text-xs text-text-2" />
                  <span className="font-semibold">{component.name}</span>
                  <span className="text-sm text-text-2">{component.cloud_service}</span>
                  <span className="text-sm text-text">{component.purpose}</span>
                  {isLinked && <span className="sr-only">, uses the selected service</span>}
                </button>
              </Tooltip>
            </li>
          );
        })}
      </ul>
      {current && !small && (
        <section aria-label={`Details for ${current.name}`} className="rounded-panel border border-rule bg-surface-2 p-3">
          <ComponentDetailPanel component={current} lines={lines} steps={steps} onShowCost={onShowCost} />
        </section>
      )}
      {small && (
        // Always mounted below 768 px, so opening plays its entrance and closing its exit.
        <Drawer open={Boolean(current) && openInDrawer} onClose={() => setSelected(null)} title={drawerItem?.name ?? ""}>
          {drawerItem && (
            <ComponentDetailPanel component={drawerItem} lines={lines} steps={steps} onShowCost={onShowCost} withHeading={false} />
          )}
        </Drawer>
      )}
    </div>
  );
}
