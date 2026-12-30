import { ArrowUpRight, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";

import { PRESET_TAGS } from "../data/platformData";
import { usePresetsList } from "../hooks/usePresetsList";
import { Badge } from "../ui/Badge";
import { SpotlightCard } from "../ui/SpotlightCard";
import { PresetMiniGraph } from "../widgets/PresetMiniGraph";

const FILTER_CHIPS = ["All", "FYP", "Cloud Storage", "Firestore", "Cloud Run", "Paid Tier"];

export function TemplatesPage() {
  const { presets, sampleLabel, loading, error } = usePresetsList();
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState("All");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return presets.filter((preset) => {
      const tags = PRESET_TAGS[preset.name] ?? [];
      const matchesTag = activeTag === "All" || tags.includes(activeTag);
      const matchesQuery =
        !q ||
        preset.name.toLowerCase().includes(q) ||
        preset.description.toLowerCase().includes(q) ||
        tags.some((t) => t.toLowerCase().includes(q));
      return matchesTag && matchesQuery;
    });
  }, [presets, query, activeTag]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-4xl">
          Offline sample audits
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          Complete local sample audits loaded from{" "}
          <code className="text-[var(--text-primary)]">GET /api/presets</code>. No API key or
          internet needed. Each is labelled &ldquo;{sampleLabel}&rdquo;.
        </p>
      </div>

      {/* Search & Tag Filters */}
      <div className="mt-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-2">
          {FILTER_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => setActiveTag(chip)}
              className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTag === chip
                  ? "border-[var(--accent-emerald-border)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-default)] hover:text-[var(--text-primary)]"
              }`}
            >
              {chip}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, service, or stack..."
            className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] py-2 pr-3 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-emerald)] focus:outline-none"
            aria-label="Search templates"
          />
        </div>
      </div>

      {/* Cards Grid */}
      <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {loading &&
          Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="surface-card h-64 animate-pulse rounded-2xl p-6" />
          ))}

        {!loading && error && (
          <div className="surface-card col-span-full rounded-2xl p-8 text-center">
            <p className="text-sm font-medium text-[var(--accent-rose)]">{error}</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Start the FastAPI backend on port 8000 to fetch the three offline presets.
            </p>
          </div>
        )}

        {!loading &&
          !error &&
          filtered.map((preset) => {
            const tags = PRESET_TAGS[preset.name] ?? [];
            return (
              <SpotlightCard key={preset.name}>
                <Link
                  to={`/plan?preset=${encodeURIComponent(preset.name)}`}
                  className="group flex h-full flex-col justify-between p-5"
                >
                  <div>
                    <div className="transition-transform duration-200 group-hover:-translate-y-0.5">
                      <PresetMiniGraph name={preset.name} />
                    </div>
                    <div className="mt-4 flex items-start justify-between gap-2">
                      <Badge tone="neutral">Offline Sample</Badge>
                      <ArrowUpRight className="h-4 w-4 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent-emerald)]" />
                    </div>
                    <h2 className="mt-3 text-xl font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-emerald)]">
                      {preset.name}
                    </h2>
                    <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {preset.description}
                    </p>
                  </div>

                  <div className="mt-6 space-y-4 border-t border-[var(--border-subtle)] pt-4">
                    <div className="flex flex-wrap gap-1.5">
                      {tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-emerald)]">
                      Open in Planner <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              </SpotlightCard>
            );
          })}

        {!loading && !error && filtered.length === 0 && (
          <div className="surface-card col-span-full rounded-2xl p-10 text-center text-sm text-[var(--text-secondary)]">
            No templates matched your current filter. Try clearing the search box.
          </div>
        )}
      </div>
    </div>
  );
}
