import { motion } from "motion/react";
import { ArrowRight, ArrowUpRight, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";

import {
  PRESET_TAGS,
  PRICING_COVERAGE_TABLE,
  QUICKSTART_TABS,
} from "../data/platformData";
import { usePresetsList } from "../hooks/usePresetsList";
import { AnimatedBackdrop } from "../ui/AnimatedBackdrop";
import { Badge } from "../ui/Badge";
import { CopyButton } from "../ui/CopyButton";
import { SpotlightCard } from "../ui/SpotlightCard";
import { LiveTopologyHero } from "../widgets/LiveTopologyHero";
import { PresetMiniGraph } from "../widgets/PresetMiniGraph";
import { RegionArcVisualizer } from "../widgets/RegionArcVisualizer";
import { WorkflowVisualizer } from "../widgets/WorkflowVisualizer";

const DESIGN_PRINCIPLES = [
  {
    title: "Gemini suggests usage only",
    body: "Structured output via google-genai and Pydantic proposes services, a sanitised Mermaid graph, and baseline usage for 5,000 monthly users. Any prices written by the model are dropped.",
  },
  {
    title: "Python calculates every rupee",
    body: "All arithmetic reads from pricing.json. Usage scales linearly, daily quotas stay daily over a 30-day month, free allowances apply once per line, and USD converts via live FX rate or 278.00 PKR/USD fallback.",
  },
  {
    title: "Unknown prices stay unknown",
    body: "Unverified paid rates are stored as null. They are excluded from the known total and flagged with a partial-estimate notice instead of ever being counted as zero.",
  },
  {
    title: "Three traps before you deploy",
    body: "Every audit ranks three concrete cost or security risks (High, Medium, Low) with actionable fixes — like paginating Firestore reads or keeping Cloud Run minimum instances at 0.",
  },
];

export function HomePage() {
  const { presets, sampleLabel, loading: presetsLoading } = usePresetsList();
  const [templateQuery, setTemplateQuery] = useState("");
  const [quickstartId, setQuickstartId] = useState<string>(QUICKSTART_TABS[0].id);

  const activeQuickstart =
    QUICKSTART_TABS.find((t) => t.id === quickstartId) ?? QUICKSTART_TABS[0];

  const filteredPresets = useMemo(() => {
    const q = templateQuery.trim().toLowerCase();
    if (!q) return presets;
    return presets.filter((preset) => {
      const tags = (PRESET_TAGS[preset.name] ?? []).join(" ").toLowerCase();
      return (
        preset.name.toLowerCase().includes(q) ||
        preset.description.toLowerCase().includes(q) ||
        tags.includes(q)
      );
    });
  }, [presets, templateQuery]);

  return (
    <div>
      {/* 1. ATMOSPHERIC OPENING WITH LIVE INTERACTIVE TOPOLOGY */}
      <section className="hero-atmosphere relative overflow-hidden border-b border-[var(--border-subtle)]">
        <AnimatedBackdrop intensity="soft" />
        <div className="relative z-10 mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5"
            >
              <h1 className="text-4xl font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-5xl sm:leading-[1.06]">
                Turn your app spec into a real PKR cloud bill.
              </h1>

              <p className="mt-5 max-w-[48ch] text-base leading-relaxed text-[var(--text-secondary)]">
                Describe what you are building or open a sample. See the Google Cloud architecture,
                free-tier limits, unverified rates, and three traps before you deploy.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/plan"
                  className="btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium"
                >
                  Open planner
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/templates"
                  className="btn-secondary inline-flex items-center rounded-lg px-5 py-2.5 text-sm font-medium"
                >
                  Browse samples
                </Link>
              </div>
            </motion.div>

            <div className="lg:col-span-7">
              <LiveTopologyHero />
            </div>
          </div>
        </div>
      </section>

      {/* 2. INTERACTIVE PIPELINE STUDIO */}
      <section className="stage-band border-b border-[var(--border-subtle)] py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-xl">
              <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-4xl">
                How a description becomes a plan
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                Select any stage to inspect the exact boundary between Gemini output and
                deterministic Python pricing.
              </p>
            </div>
            <Link
              to="/docs"
              className="inline-flex items-center gap-1 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
            >
              Read technical docs
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          <WorkflowVisualizer />
        </div>
      </section>

      {/* 3. SAMPLE ARCHITECTURE GALLERY WITH ANIMATED MINI GRAPHS */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-4xl">
              Explore real sample architectures
            </h2>
            <p className="mt-2.5 text-sm text-[var(--text-secondary)]">
              Loaded live from <code>GET /api/presets</code> with no API key required. Each is
              labelled &ldquo;{sampleLabel}&rdquo;.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={templateQuery}
              onChange={(e) => setTemplateQuery(e.target.value)}
              placeholder="Filter samples..."
              className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] py-2 pr-3 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-emerald)] focus:outline-none"
              aria-label="Filter offline samples"
            />
          </div>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {presetsLoading &&
            Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="surface-card h-80 animate-pulse rounded-2xl p-5" />
            ))}

          {!presetsLoading &&
            filteredPresets.map((preset) => {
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
                      <div className="mt-5 flex items-start justify-between gap-2">
                        <h3 className="text-lg font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-emerald)]">
                          {preset.name}
                        </h3>
                        <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent-emerald)]" />
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                        {preset.description}
                      </p>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-4">
                      {tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </Link>
                </SpotlightCard>
              );
            })}

          {!presetsLoading && filteredPresets.length === 0 && (
            <div className="surface-card col-span-full rounded-2xl p-10 text-center text-sm text-[var(--text-secondary)]">
              {presets.length === 0
                ? "Start the FastAPI backend on port 8000 to load offline samples."
                : `No samples matched "${templateQuery}".`}
            </div>
          )}
        </div>
      </section>

      {/* 4. REGION ARC VISUALIZATION & HONEST PRINCIPLES */}
      <section className="stage-band border-y border-[var(--border-subtle)] py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-4xl">
                Free-tier US regions add distance from Pakistan
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                Cloud Storage and Compute Engine <code>e2-micro</code> free allowances apply only
                in <code>us-central1</code>, <code>us-east1</code>, and <code>us-west1</code>.
                Cloud Run applies free tier as a spend discount at Tier 1 rates.
              </p>

              <div className="mt-8 divide-y divide-[var(--border-subtle)] border-t border-b border-[var(--border-subtle)]">
                {DESIGN_PRINCIPLES.map((item) => (
                  <div key={item.title} className="py-4">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {item.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <RegionArcVisualizer />
            </div>
          </div>
        </div>
      </section>

      {/* 5. PRICING COVERAGE LEDGER */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
              What <code>pricing.json</code> verifies today
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Paid rates are verified only for Cloud Run (request-based, Tier 1). Other services
              record free allowances with paid rates stored as <code>null</code>.
            </p>
          </div>
          <span className="text-xs text-[var(--text-muted)] tabular-nums">
            Last checked 2026-11-29
          </span>
        </div>

        <div className="surface-card mt-8 overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-secondary)]">
                  <th className="px-5 py-3.5">Service</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Free region scope</th>
                  <th className="px-4 py-3.5">Free allowance</th>
                  <th className="px-5 py-3.5">Paid rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {PRICING_COVERAGE_TABLE.map((row) => (
                  <tr
                    key={row.keyPrefix}
                    className="transition-colors hover:bg-[var(--bg-elevated)]/40"
                  >
                    <td className="px-5 py-4 font-medium text-[var(--text-primary)]">
                      {row.service}
                    </td>
                    <td className="px-4 py-4">
                      {row.status === "verified" ? (
                        <Badge tone="emerald">Verified</Badge>
                      ) : (
                        <Badge tone="amber">Free tier only</Badge>
                      )}
                    </td>
                    <td className="px-4 py-4 text-xs text-[var(--text-secondary)]">
                      {row.regionScope}
                    </td>
                    <td className="px-4 py-4 text-xs text-[var(--text-secondary)]">
                      {row.freeAllowanceSummary}
                    </td>
                    <td className="px-5 py-4 text-xs text-[var(--text-muted)]">
                      {row.paidRateNote}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 6. LOCAL SETUP STUDIO */}
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
              Run it locally
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              Offline samples work with no API key. To generate custom plans, add{" "}
              <code>GEMINI_API_KEY</code> to <code>.env</code> on the backend. The browser never
              receives the key.
            </p>
          </div>

          <div className="surface-card overflow-hidden rounded-2xl lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5">
              <div className="flex items-center gap-1" role="tablist" aria-label="Setup commands">
                {QUICKSTART_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={tab.id === quickstartId}
                    onClick={() => setQuickstartId(tab.id)}
                    className={`relative cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      tab.id === quickstartId
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {tab.id === quickstartId && (
                      <motion.span
                        layoutId="quickstart-tab-pill"
                        className="absolute inset-0 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)]"
                        transition={{ type: "spring", stiffness: 450, damping: 34 }}
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                ))}
              </div>
              <CopyButton text={activeQuickstart.command} />
            </div>

            <div className="bg-[var(--bg-canvas)] p-5">
              <pre className="overflow-x-auto font-mono text-xs leading-6 text-[var(--text-primary)]">
                <code>{activeQuickstart.command}</code>
              </pre>
              <p className="mt-4 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)]">
                {activeQuickstart.note}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. ATMOSPHERIC CLOSING STAGE */}
      <section className="hero-atmosphere relative overflow-hidden border-t border-[var(--border-subtle)]">
        <AnimatedBackdrop intensity="subtle" />
        <div className="relative z-10 mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-16 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)] sm:text-3xl">
              Test a complete audit without an API key
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Slide users from 100 to 100,000 and download the Markdown report.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/plan?preset=Lahore%20Food%20Rescue"
              className="btn-primary inline-flex shrink-0 items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium"
            >
              Try Lahore Food Rescue
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/plan"
              className="btn-secondary inline-flex shrink-0 items-center rounded-lg px-5 py-2.5 text-sm font-medium"
            >
              Open planner
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
