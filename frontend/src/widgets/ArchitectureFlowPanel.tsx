import { ArrowRight, Code2, Cpu, Database, Globe, HardDrive, Layers, Shield } from "lucide-react";
import { useMemo, useState } from "react";

import type { Component, ComponentCategory, Diagram } from "../api";
import { Badge } from "../ui/Badge";
import { CopyButton } from "../ui/CopyButton";

const CATEGORY_META: Record<
  ComponentCategory,
  { icon: typeof Cpu; tone: "emerald" | "sky" | "amber" | "rose" | "neutral"; label: string }
> = {
  compute: { icon: Cpu, tone: "emerald", label: "Compute" },
  database: { icon: Database, tone: "amber", label: "Database" },
  storage: { icon: HardDrive, tone: "sky", label: "Storage" },
  networking: { icon: Globe, tone: "sky", label: "Networking" },
  security: { icon: Shield, tone: "rose", label: "Security" },
  other: { icon: Layers, tone: "neutral", label: "Other" },
};

interface ArchitectureFlowPanelProps {
  components: Component[];
  diagram: Diagram;
}

export function ArchitectureFlowPanel({ components, diagram }: ArchitectureFlowPanelProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [showMermaidSource, setShowMermaidSource] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>(components.map((c) => c.category));
    return ["all", ...Array.from(set)];
  }, [components]);

  const filteredComponents = useMemo(() => {
    if (selectedCategory === "all") return components;
    return components.filter((c) => c.category === selectedCategory);
  }, [components, selectedCategory]);

  return (
    <div className="space-y-6">
      {/* Connections Flow Graph (XSS-safe pure React edges from diagram.text) */}
      <div className="surface-card overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              System Connections Flow
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Rebuilt from sanitised backend edges ({diagram.text.length} connections)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={diagram.valid ? "emerald" : "amber"}>
              {diagram.valid ? "Validated Graph" : "Fallback Graph"}
            </Badge>
            <button
              type="button"
              onClick={() => setShowMermaidSource((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>{showMermaidSource ? "Hide Mermaid" : "Mermaid Source"}</span>
            </button>
          </div>
        </div>

        <div className="diagram-canvas p-5 sm:p-6">
          {diagram.text.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2">
              {diagram.text.map((edge, idx) => {
                const arrowSplit = edge.split(/\s*(?:-->|->|—>|–>)\s*/);
                const fromPart = arrowSplit[0] ?? edge;
                const toPart = arrowSplit.slice(1).join(" → ");
                return (
                  <div
                    key={`${edge}-${idx}`}
                    className="flex items-center gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3 text-xs shadow-sm"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--bg-elevated)] font-mono text-[10px] text-[var(--text-muted)]">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    {toPart ? (
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                        <span className="font-medium text-[var(--text-primary)]">{fromPart}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-emerald)]" />
                        <span className="font-medium text-[var(--accent-sky)]">{toPart}</span>
                      </div>
                    ) : (
                      <span className="font-mono text-[var(--text-primary)]">{edge}</span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-[var(--text-muted)]">No connections returned for this diagram.</p>
          )}
        </div>

        {showMermaidSource && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                diagram.mermaid (sanitised by backend)
              </span>
              <CopyButton text={diagram.mermaid} label="Copy Mermaid" />
            </div>
            <pre className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
              <code>{diagram.mermaid}</code>
            </pre>
          </div>
        )}
      </div>

      {/* Components Inventory with Category Filter */}
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            Cloud Components ({filteredComponents.length})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                  selectedCategory === cat
                    ? "border-[var(--accent-emerald-border)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-default)]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredComponents.map((comp, idx) => {
            const meta = CATEGORY_META[comp.category] ?? CATEGORY_META.other;
            const Icon = meta.icon;
            return (
              <div
                key={`${comp.name}-${idx}`}
                className="surface-card flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-primary)]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </div>
                  <h4 className="mt-4 text-sm font-semibold text-[var(--text-primary)]">
                    {comp.name}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {comp.purpose}
                  </p>
                </div>
                <div className="mt-4 border-t border-[var(--border-subtle)] pt-3 font-mono text-[11px] text-[var(--text-muted)]">
                  {comp.cloud_service}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
