import { ArrowRight, BookOpen, Calculator, Code2, ShieldAlert } from "lucide-react";
import { Link } from "react-router";

import { PRICING_COVERAGE_TABLE, QUICKSTART_TABS } from "../data/platformData";
import { Badge } from "../ui/Badge";
import { CopyButton } from "../ui/CopyButton";

const DOC_SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "pricing", label: "Pricing Coverage" },
  { id: "api", label: "API Reference" },
  { id: "limits", label: "Honest Limitations" },
  { id: "quickstart", label: "Local Setup" },
];

const API_ENDPOINTS = [
  {
    method: "GET",
    path: "/api/health",
    summary: "Liveness check, whether a Gemini key is configured (boolean only), and pricing.json check date.",
  },
  {
    method: "GET",
    path: "/api/presets",
    summary: "Returns the three offline presets in fixed order and the sample label.",
  },
  {
    method: "POST",
    path: "/api/audits",
    summary: "Full architecture plan from exactly one of preset or description, plus users (100–100,000).",
  },
  {
    method: "POST",
    path: "/api/costs",
    summary: "Reprices a UsageItem array for a new user count deterministically. Never calls Gemini.",
  },
];

export function DocsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Sticky Sidebar Navigation */}
        <aside className="lg:col-span-3">
          <div className="sticky top-24 space-y-6">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <BookOpen className="h-4 w-4 text-[var(--accent-emerald)]" />
                <span>Documentation</span>
              </div>
              <nav className="mt-4 flex flex-col gap-1 border-l border-[var(--border-subtle)] pl-3">
                {DOC_SECTIONS.map((sec) => (
                  <a
                    key={sec.id}
                    href={`#${sec.id}`}
                    className="rounded-md px-2.5 py-1.5 text-sm text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  >
                    {sec.label}
                  </a>
                ))}
              </nav>
            </div>

            <div className="surface-card rounded-xl p-4">
              <p className="text-xs font-medium text-[var(--text-primary)]">Ready to test?</p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Try the offline presets without configuring any API key.
              </p>
              <Link
                to="/plan"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-emerald)] hover:opacity-80"
              >
                Open Planner <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <div className="space-y-14 lg:col-span-9">
          <section id="overview" className="scroll-mt-24">
            <h1 className="text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-4xl">
              How Spec2Cloud works
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              Spec2Cloud is a planning assistant for Pakistani CS students, final-year project
              teams, and hackathon builders. It turns a short app description into a Google Cloud
              architecture, a deterministic monthly cost estimate in PKR, a free-tier path, and
              the top three cost and security traps. It never creates, modifies, or bills cloud
              resources.
            </p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="surface-card rounded-xl p-5">
                <Code2 className="h-4 w-4 text-[var(--accent-sky)]" />
                <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                  Gemini (quantities only)
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Calls <code className="text-[var(--text-primary)]">google-genai</code> with
                  structured Pydantic output for 5,000 monthly users. Any prices written by the
                  model are ignored.
                </p>
              </div>
              <div className="surface-card rounded-xl p-5">
                <Calculator className="h-4 w-4 text-[var(--accent-emerald)]" />
                <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                  Python pricing engine
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Scales usage linearly, applies free allowances once per line, and converts USD to
                  PKR via live FX rate (or fallback 278.00 PKR/USD).
                </p>
              </div>
            </div>
          </section>

          <section id="pricing" className="scroll-mt-24">
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Pricing Coverage (<code>pricing.json</code>)
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Unknown paid rates are stored as <code>null</code> and displayed as{" "}
              <span className="font-mono text-[var(--accent-amber)]">unknown</span> — never zero.
            </p>
            <div className="surface-card mt-5 overflow-hidden rounded-2xl">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-medium text-[var(--text-muted)]">
                      <th className="px-4 py-3">Service</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Free Allowance</th>
                      <th className="px-4 py-3">Paid Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {PRICING_COVERAGE_TABLE.map((row) => (
                      <tr key={row.keyPrefix}>
                        <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                          {row.service}
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={row.status === "verified" ? "emerald" : "amber"}>
                            {row.status === "verified" ? "Verified" : "Free Only"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">
                          {row.freeAllowanceSummary}
                        </td>
                        <td className="px-4 py-3 text-[var(--text-muted)]">{row.paidRateNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section id="api" className="scroll-mt-24">
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              FastAPI Endpoints
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              The React frontend talks exclusively to these four same-origin JSON endpoints.
              Interactive OpenAPI documentation is available at <code>/docs</code> on the backend.
            </p>
            <div className="mt-5 space-y-3">
              {API_ENDPOINTS.map((ep) => (
                <div
                  key={ep.path}
                  className="surface-card flex flex-col gap-2 rounded-xl p-4 sm:flex-row sm:items-center sm:gap-4"
                >
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone={ep.method === "GET" ? "emerald" : "sky"}>{ep.method}</Badge>
                    <code className="font-mono text-sm font-medium text-[var(--text-primary)]">
                      {ep.path}
                    </code>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {ep.summary}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section id="limits" className="scroll-mt-24">
            <div className="rounded-2xl border border-[var(--accent-amber-border)] bg-[var(--accent-amber-soft)] p-6">
              <div className="flex items-center gap-2 text-[var(--accent-amber)]">
                <ShieldAlert className="h-5 w-5" />
                <h2 className="text-lg font-semibold">Honest Limitations</h2>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-[var(--text-primary)]">
                <li>
                  <strong>Estimates only, not a quote.</strong> Free tier rules can change and are
                  not guaranteed zero-cost hosting.
                </li>
                <li>
                  <strong>Partial pricing coverage.</strong> Only Cloud Run request-based paid
                  rates (Tier 1 / <code>us-central1</code>) are verified today.
                </li>
                <li>
                  <strong>Linear scaling assumption.</strong> Scaling from 5,000 users ignores
                  caching, traffic spikes, and real query behaviour.
                </li>
                <li>
                  <strong>Per-line free allowances.</strong> Allowances are applied per usage line,
                  not pooled across a billing account.
                </li>
              </ul>
            </div>
          </section>

          <section id="quickstart" className="scroll-mt-24">
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Local Setup Commands
            </h2>
            <div className="mt-5 space-y-4">
              {QUICKSTART_TABS.map((tab) => (
                <div key={tab.id} className="surface-card overflow-hidden rounded-xl">
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {tab.label}
                    </span>
                    <CopyButton text={tab.command} />
                  </div>
                  <pre className="overflow-x-auto bg-[var(--bg-canvas)] p-4 font-mono text-xs leading-6 text-[var(--text-primary)]">
                    <code>{tab.command}</code>
                  </pre>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
