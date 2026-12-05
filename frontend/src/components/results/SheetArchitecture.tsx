/**
 * S-03 Architecture (Requirements 4.12, 5.1-5.9, 8.6, 17.1-17.16;
 * DESIGN-SYSTEM.md 7.4).
 *
 * The drawing is chosen per diagram, always from `diagram.mermaid`:
 * - parseSafeDiagram accepts it: the strict-grammar explorer (tier B1);
 * - it is rejected (any line outside the grammar, more than 15 nodes or 30
 *   edges): Mermaid in strict mode (tier A), loaded only then;
 * - the explorer fails to render: the "could not be drawn" notice.
 * The connection list (`diagram.text`) is always shown, open by default, and
 * describes the drawing. "Diagram simplified for safety." shows above it when
 * `diagram.valid` is false or when the API notices include the core's
 * diagram-replacement notice (see lib/diagramNotices.ts: for Gemini results
 * the backend re-validates the already-safe diagram, so `valid` stays true).
 *
 * Layout: from 1024 px the diagram (two thirds) and the component list (one
 * third) sit side by side; below 768 px the component list comes first.
 */
import { useId, useMemo } from "react";

import type { Component, Diagram, FreeTierStep, LineCost } from "../../api";
import { parseSafeDiagram } from "../../lib/diagramGrammar";
import { diagramWasReplaced } from "../../lib/diagramNotices";
import { ConnectionList } from "../architecture/ConnectionList";
import { DiagramBoundary } from "../architecture/DiagramBoundary";
import { DiagramExplorer } from "../architecture/DiagramExplorer";
import { ComponentList } from "./ComponentList";
import { DiagramView, RENDER_FAILED_TEXT } from "./DiagramView";
import { Sheet } from "./Sheet";

export const DIAGRAM_SIMPLIFIED = "Diagram simplified for safety.";
export const DIAGRAM_LABEL = "Architecture diagram";

export interface SheetArchitectureProps {
  summary: string;
  components: readonly Component[];
  /** The API's diagram: `mermaid` is the only source that is ever drawn. */
  diagram: Diagram;
  /** The API's `notices`, read only for the diagram-replacement notice. */
  notices: readonly string[];
  lines: readonly LineCost[];
  steps: readonly FreeTierStep[];
  /** "Show cost in Line items" (wired in task 14.2). */
  onShowCost?: (cloudService: string) => void;
}

export function SheetArchitecture({ summary, components, diagram, notices, lines, steps, onShowCost }: SheetArchitectureProps) {
  const listId = useId();
  const parsed = useMemo(() => parseSafeDiagram(diagram.mermaid), [diagram.mermaid]);
  const simplified = !diagram.valid || diagramWasReplaced(notices);
  const failed = (
    <p className="border-l-2 border-warn pl-3 text-sm text-text" data-diagram="failed">
      {RENDER_FAILED_TEXT}
    </p>
  );
  return (
    <Sheet id="S-03">
      {summary && <p className="max-w-prose text-base text-text">{summary}</p>}
      <div className="mt-4 flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex min-w-0 flex-col gap-3" data-diagram-column="">
          {simplified && (
            <p className="border-l-2 border-warn pl-3 text-sm text-text" data-diagram-simplified="">
              {DIAGRAM_SIMPLIFIED}
            </p>
          )}
          {parsed.ok ? (
            <DiagramBoundary fallback={failed}>
              <DiagramExplorer diagram={parsed.diagram} label={DIAGRAM_LABEL} describedBy={listId} />
            </DiagramBoundary>
          ) : (
            <div data-tier="mermaid">
              <DiagramView mermaid={diagram.mermaid} describedBy={listId} label={DIAGRAM_LABEL} />
            </div>
          )}
          <ConnectionList text={diagram.text} id={listId} />
        </div>
        <div className="min-w-0 max-md:order-first" data-component-column="">
          <ComponentList components={components} lines={lines} steps={steps} onShowCost={onShowCost} />
        </div>
      </div>
    </Sheet>
  );
}
