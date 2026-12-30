import { useState } from "react";

const US_REGIONS = [
  {
    id: "us-central1",
    label: "us-central1 (Iowa)",
    note: "Tier 1 pricing matches Cloud Run estimates. Free Storage & e2-micro eligible.",
    cy: 74,
    cx: 332,
  },
  {
    id: "us-east1",
    label: "us-east1 (S. Carolina)",
    note: "Free Storage & e2-micro eligible (combined quota with other 2 US regions).",
    cy: 108,
    cx: 374,
  },
  {
    id: "us-west1",
    label: "us-west1 (Oregon)",
    note: "Free Storage & e2-micro eligible. Farthest path from Pakistan.",
    cy: 56,
    cx: 274,
  },
] as const;

export function RegionArcVisualizer() {
  const [selectedId, setSelectedId] = useState<string>(US_REGIONS[0].id);
  const selected = US_REGIONS.find((r) => r.id === selectedId) ?? US_REGIONS[0];

  return (
    <div className="surface-card overflow-hidden rounded-2xl">
      <div className="diagram-canvas relative p-4 sm:p-6">
        <svg viewBox="0 0 460 165" className="h-auto w-full" aria-hidden="true">
          {/* Arcs from Lahore/Karachi to US regions */}
          {US_REGIONS.map((region) => {
            const isActive = region.id === selectedId;
            return (
              <path
                key={region.id}
                d={`M 74 106 Q 210 ${isActive ? 12 : 28}, ${region.cx} ${region.cy}`}
                fill="none"
                stroke={isActive ? "var(--accent-emerald)" : "var(--accent-sky)"}
                strokeWidth={isActive ? "2.25" : "1.25"}
                opacity={isActive ? "0.95" : "0.35"}
                className={isActive ? "flow-path" : ""}
              />
            );
          })}

          {/* Pakistan origin cluster */}
          <circle cx="74" cy="106" r="14" fill="var(--accent-sky-soft)" />
          <circle cx="74" cy="106" r="5" fill="var(--accent-sky)" />
          <text
            x="74"
            y="134"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="11"
            fontWeight="600"
          >
            Pakistan
          </text>
          <text
            x="74"
            y="148"
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="9.5"
          >
            Lahore / Karachi
          </text>

          {/* US Free-tier region nodes */}
          {US_REGIONS.map((region) => {
            const isActive = region.id === selectedId;
            return (
              <g key={region.id}>
                {isActive && <circle cx={region.cx} cy={region.cy} r="13" fill="var(--accent-emerald-soft)" />}
                <circle
                  cx={region.cx}
                  cy={region.cy}
                  r={isActive ? "5.5" : "4"}
                  fill={isActive ? "var(--accent-emerald)" : "var(--text-muted)"}
                />
                <text
                  x={region.cx}
                  y={region.cy + (region.id === "us-east1" ? 21 : -12)}
                  textAnchor="middle"
                  fill={isActive ? "var(--text-primary)" : "var(--text-muted)"}
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight={isActive ? "600" : "400"}
                >
                  {region.id}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select GCP free-tier region">
          {US_REGIONS.map((region) => (
            <button
              key={region.id}
              type="button"
              onClick={() => setSelectedId(region.id)}
              className={`cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                region.id === selectedId
                  ? "border-[var(--accent-emerald-border)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {region.id}
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
          <strong className="font-semibold text-[var(--text-primary)]">{selected.label}:</strong>{" "}
          {selected.note}
        </p>
      </div>
    </div>
  );
}
