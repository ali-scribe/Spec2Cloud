/**
 * S-03 Architecture, list form (Requirement 4.12; design.md tier A2):
 * the components from audit.components (name, category word and marker,
 * cloud service, purpose) and the connections from diagram.text, which is
 * also the diagram's text alternative. When diagram.valid is false the core
 * replaced Gemini's diagram, which is said in words. The rendered diagram and
 * the explorer are added in task 13.
 */
import type { ComponentView } from "../../lib/audit";
import { CategoryMarker } from "../ui/CategoryMarker";
import { Sheet } from "./Sheet";

export const DIAGRAM_SIMPLIFIED = "Diagram simplified for safety.";

export interface SheetArchitectureProps {
  summary: string;
  components: ComponentView[];
  diagram: { text: string[]; valid: boolean };
}

export function SheetArchitecture({ summary, components, diagram }: SheetArchitectureProps) {
  return (
    <Sheet id="S-03">
      {summary && <p className="max-w-prose text-base text-text">{summary}</p>}
      <div className="mt-4 grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold">Components</h3>
          <ul className="mt-2 divide-y divide-rule">
            {components.map((c, index) => (
              <li key={`${c.name}-${index}`} className="py-2">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-semibold">{c.name}</span>
                  <span className="text-sm text-text-2">{c.cloudService}</span>
                </p>
                <CategoryMarker category={c.category} className="mt-1 text-xs text-text-2" />
                <p className="mt-1 text-sm text-text">{c.purpose}</p>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Connections</h3>
          {!diagram.valid && (
            <p className="mt-2 border-l-2 border-warn pl-3 text-sm text-text" data-diagram-simplified="">
              {DIAGRAM_SIMPLIFIED}
            </p>
          )}
          {diagram.text.length > 0 ? (
            <ol className="mt-2 list-decimal space-y-1 pl-6 font-mono text-sm">
              {diagram.text.map((line, index) => (
                <li key={`${line}-${index}`}>{line}</li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-sm text-text-2">No connections were sent with this result.</p>
          )}
        </div>
      </div>
    </Sheet>
  );
}
