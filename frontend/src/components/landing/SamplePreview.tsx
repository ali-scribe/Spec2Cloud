/**
 * Sample_Preview on the landing page (Requirements 2.2, 2.4, 2.6-2.12, 5.6;
 * design.md "Landing page").
 *
 * A working miniature of the results for one offline preset. It loads only
 * when it first scrolls into view or receives focus (useSamplePreview), with
 * three preset tabs (the server's preset names, labelled with its
 * `sample_label`) and three view tabs:
 * - Architecture: `audit.components` (ComponentList) and `diagram.text`
 *   (ConnectionList). No diagram renderer, so Mermaid is never loaded here.
 * - Cost: the summary label, the PKR figure and USD caption from
 *   buildAuditView, and the CompositionBar.
 * - Risks: SheetRisks in its "preview" variant.
 * The TitleBlock carries the "Illustrative sample, not Gemini output"
 * attribution. Every value comes from the API response; selections here are
 * local and never touch the URL. While loading, a skeleton holds the final
 * size; on any failure the hero illustration, the server sentence and
 * "Start planning" replace it, with no monetary value.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import type { AuditResponse } from "../../api";
import { revealChildren } from "../../lib/animate";
import { useHealthState } from "../../hooks/useHealth";
import type { SamplePreviewApi } from "../../hooks/useSamplePreview";
import { buildAuditView } from "../../lib/audit";
import { ConnectionList } from "../architecture/ConnectionList";
import { ComponentList } from "../results/ComponentList";
import { CompositionBar } from "../results/CompositionBar";
import { SheetRisks } from "../results/SheetRisks";
import { TitleBlock } from "../results/TitleBlock";
import { Button } from "../ui/Button";
import { Skeleton } from "../ui/Skeleton";
import { Tabs } from "../ui/Tabs";
import { HeroIllustration } from "./HeroIllustration";
import { PlannerLink } from "./PlannerLink";

export const PREVIEW_HEADING = "Try an offline sample";
export const PREVIEW_NOTE = "These figures belong to a sample project, not to your app.";
export const OPEN_IN_PLANNER = "Open this sample in the planner";
export const SAMPLES_UNAVAILABLE = "Offline samples are unavailable right now.";
export const SERVER_SENTENCE = "The live sample needs the Spec2Cloud server. Start it, or open the planner.";
export const START_PLANNING = "Start planning";
export const PREVIEW_ID = "sample-preview";
export const SHOW_SAMPLE = "Show the sample";

type View = "architecture" | "cost" | "risks";
const VIEW_LABELS: Readonly<Record<View, string>> = { architecture: "Architecture", cost: "Cost", risks: "Risks" };

/** Height shared by the skeleton and the loaded preview body, so nothing shifts. */
const BODY_HEIGHT = "min-h-[36rem]";

export function plannerPathFor(preset: string): string {
  return `/plan?preset=${encodeURIComponent(preset)}`;
}

function CostView({ result }: { result: AuditResponse }) {
  const view = useMemo(() => buildAuditView(result), [result]);
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <div data-preview-cost="">
      <p className="text-sm font-semibold">{view.costs.label}</p>
      <p className="mt-1 font-mono text-figure tabular-nums" data-preview-pkr="">
        {view.costs.pkr}
      </p>
      <p className="mt-1 font-mono text-sm tabular-nums text-text-2">{view.costs.usdCaption}</p>
      {view.costs.captions.map((caption) => (
        <p key={caption} className="mt-2 max-w-prose text-sm text-text">
          {caption}
        </p>
      ))}
      {view.costs.partialNotice && (
        <p className="mt-3 max-w-prose border-l-2 border-warn pl-3 text-sm text-text">{view.costs.partialNotice}</p>
      )}
      <CompositionBar costs={result.costs} selectedKey={selected} onSelect={setSelected} />
    </div>
  );
}

function ArchitectureView({ result }: { result: AuditResponse }) {
  const listId = useId();
  return (
    <div className="grid gap-6 md:grid-cols-2" data-preview-architecture="">
      <ComponentList components={result.audit.components} lines={result.costs.summary.lines} steps={result.audit.free_tier_path} />
      <div className="min-w-0">
        <ConnectionList text={result.diagram.text} id={listId} />
      </div>
    </div>
  );
}

function PresetPanel({ preview, priceListDate }: { preview: SamplePreviewApi; priceListDate: string | null }) {
  const [view, setView] = useState<View>("architecture");
  const { result, status, selectedPreset } = preview;
  // Ready content replaces the skeleton: rows fade 0.6 to 1, staggered 40 ms (instant under reduced motion).
  const ready = useRef<HTMLDivElement>(null);
  const shown = status === "ready" ? result : null;
  useLayoutEffect(() => (shown ? revealChildren(ready.current) : undefined), [shown]);
  if (status !== "ready" || !result || !selectedPreset) {
    return <Skeleton width="100%" height="34rem" className={BODY_HEIGHT} />;
  }
  const items = (Object.keys(VIEW_LABELS) as View[]).map((value) => ({
    value,
    label: VIEW_LABELS[value],
    content:
      value === "architecture" ? (
        <ArchitectureView result={result} />
      ) : value === "cost" ? (
        <CostView result={result} />
      ) : (
        <SheetRisks risks={result.audit.risks} variant="preview" />
      ),
  }));
  return (
    <div ref={ready} className={`flex flex-col gap-4 ${BODY_HEIGHT}`} data-preview-ready="">
      <TitleBlock variant="result" result={result} priceListDate={priceListDate} />
      <Tabs label="Sample view" value={view} items={items} onChange={setView} />
      <div>
        <PlannerLink to={plannerPathFor(selectedPreset)} variant="secondary">
          {OPEN_IN_PLANNER}
        </PlannerLink>
      </div>
    </div>
  );
}

function Failure() {
  return (
    <div className={`flex flex-col gap-4 ${BODY_HEIGHT}`} data-preview-failure="">
      <p className="text-sm font-semibold text-text">{SAMPLES_UNAVAILABLE}</p>
      <p className="max-w-prose text-sm text-text">{SERVER_SENTENCE}</p>
      <div>
        <PlannerLink to="/plan">{START_PLANNING}</PlannerLink>
      </div>
      <HeroIllustration animate={false} className="w-full max-w-xl" />
    </div>
  );
}

export interface SamplePreviewProps {
  preview: SamplePreviewApi;
  /** Increases each time "Explore a sample" asks for focus on the first preset tab. */
  focusRequest?: number;
}

export function SamplePreview({ preview, focusRequest = 0 }: SamplePreviewProps) {
  const health = useHealthState();
  const priceListDate = health.status === "ready" ? health.health.pricing_last_verified : null;
  const headingId = useId();
  const section = useRef<HTMLElement | null>(null);
  const { presets, status, selectedPreset } = preview;

  // "Explore a sample": focus the selected preset tab once it exists, else the section.
  // Focus on the idle "Show the sample" button also asks for the preset tab, because that
  // button is replaced by the tabs; focus moves only if it is still inside the preview.
  const [ownFocus, setOwnFocus] = useState(0);
  const handled = useRef(0);
  const handledOwn = useRef(0);
  useEffect(() => {
    if (ownFocus === handledOwn.current) return;
    const tab = section.current?.querySelector<HTMLElement>('[data-preset-tabs] [role="tablist"] [role="tab"][aria-selected="true"]');
    if (!tab && status !== "error") return;
    handledOwn.current = ownFocus;
    const active = document.activeElement;
    const focusLost = active === null || active === document.body || (section.current?.contains(active) ?? false);
    if (tab && focusLost) tab.focus();
  }, [ownFocus, presets, status]);
  useEffect(() => {
    if (focusRequest === handled.current) return;
    // The first tablist inside the wrapper is the preset one (view tabs sit inside its panel).
    const tab = section.current?.querySelector<HTMLElement>('[data-preset-tabs] [role="tablist"] [role="tab"][aria-selected="true"]');
    if (tab) {
      tab.focus();
      handled.current = focusRequest;
    } else if (status === "error") {
      handled.current = focusRequest;
    }
  }, [focusRequest, presets, status]);
  let body;
  if (status === "error") {
    body = <Failure />;
  } else if (!presets || !selectedPreset) {
    body = (
      <div className="relative">
        <Skeleton width="100%" height="36rem" className={BODY_HEIGHT} />
        {status === "idle" && (
          <div className="absolute inset-x-0 top-0 p-4">
            {/* A Tab stop inside the preview: focusing it starts loading (Requirement 2.6). */}
            <Button variant="secondary" onClick={preview.activate} onFocus={() => setOwnFocus((n) => n + 1)} data-preview-start="">
              {SHOW_SAMPLE}
            </Button>
          </div>
        )}
      </div>
    );
  } else {
    body = (
      <div data-preset-tabs-wrap="">
        <p className="mb-2 text-sm text-text-2" data-sample-label="">
          {presets.sample_label}
        </p>
        <div data-preset-tabs="">
          <Tabs
            label="Sample project"
            value={selectedPreset}
            onChange={preview.selectPreset}
            items={presets.presets.map((p) => ({
              value: p.name,
              label: p.name,
              content: <PresetPanel preview={preview} priceListDate={priceListDate} />,
            }))}
          />
        </div>
      </div>
    );
  }

  return (
    <section
      id={PREVIEW_ID}
      ref={(element) => {
        section.current = element;
        preview.rootRef(element);
      }}
      aria-labelledby={headingId}
      aria-busy={status === "loading" || undefined}
      tabIndex={-1}
      onFocus={preview.activate}
      className="scroll-mt-4 rounded-panel border border-rule bg-surface p-4 focus:outline-none sm:p-6"
      data-sample-preview=""
    >
      <h2 id={headingId} className="text-lg font-semibold">
        {PREVIEW_HEADING}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-text-2">{PREVIEW_NOTE}</p>
      <div className="mt-4">{body}</div>
    </section>
  );
}
