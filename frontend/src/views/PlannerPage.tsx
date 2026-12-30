import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  Layers,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";

import {
  calculateCosts,
  createAudit,
  isApiError,
  type AuditResponse,
} from "../api";
import { useBackendHealth } from "../hooks/useBackendHealth";
import { usePresetsList } from "../hooks/usePresetsList";
import { AnimatedNumber } from "../ui/AnimatedNumber";
import { Badge } from "../ui/Badge";
import { buildCloudAuditMarkdown, downloadMarkdownFile } from "../utils/exportMarkdown";
import {
  formatCompactUsers,
  formatPkr,
  formatRate,
  formatUsd,
  formatUsers,
  severityRank,
} from "../utils/formatters";
import { ArchitectureFlowPanel } from "../widgets/ArchitectureFlowPanel";
import { CostBreakdownTable } from "../widgets/CostBreakdownTable";

const USER_PRESETS = [1000, 5000, 20000, 50000, 100000];
const DEFAULT_USERS = 5000;

type ResultTab = "architecture" | "costs" | "free-tier" | "risks" | "assumptions";

export function PlannerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const health = useBackendHealth();
  const { presets, loading: presetsLoading } = usePresetsList();

  const [description, setDescription] = useState("");
  const [users, setUsers] = useState(DEFAULT_USERS);
  const [auditData, setAuditData] = useState<AuditResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [repricing, setRepricing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ResultTab>("architecture");

  const repriceAbortRef = useRef<AbortController | null>(null);
  const autoLoadedPresetRef = useRef<string | null>(null);

  const runPresetAudit = useCallback(
    async (presetName: string, userCount = DEFAULT_USERS) => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const res = await createAudit({ preset: presetName, users: userCount });
        setAuditData(res);
        setUsers(res.costs.summary.users);
        setActiveTab("architecture");
        setSearchParams({ preset: presetName }, { replace: true });
      } catch (err) {
        setErrorMessage(
          isApiError(err) ? err.message : "Could not load preset audit. Check that the backend is running.",
        );
      } finally {
        setLoading(false);
      }
    },
    [setSearchParams],
  );

  const runDescriptionAudit = useCallback(async () => {
    const trimmed = description.trim();
    if (trimmed.length < 10) {
      setErrorMessage("Please describe your app in at least 10 characters, or click an offline preset.");
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await createAudit({ description: trimmed, users });
      setAuditData(res);
      setUsers(res.costs.summary.users);
      setActiveTab("architecture");
      setSearchParams({}, { replace: true });
    } catch (err) {
      setErrorMessage(
        isApiError(err) ? err.message : "Failed to generate plan. Try an offline preset instead.",
      );
    } finally {
      setLoading(false);
    }
  }, [description, users, setSearchParams]);

  // Auto-load ?preset=... from URL if present
  useEffect(() => {
    const presetFromUrl = searchParams.get("preset");
    if (presetFromUrl && presetFromUrl !== autoLoadedPresetRef.current) {
      autoLoadedPresetRef.current = presetFromUrl;
      void runPresetAudit(presetFromUrl, DEFAULT_USERS);
    }
  }, [searchParams, runPresetAudit]);

  // Reprice via POST /api/costs when slider moves
  const handleUsersChange = useCallback(
    (nextUsers: number) => {
      setUsers(nextUsers);
      if (!auditData) return;

      repriceAbortRef.current?.abort();
      const controller = new AbortController();
      repriceAbortRef.current = controller;

      setRepricing(true);
      window.setTimeout(() => {
        if (controller.signal.aborted) return;
        calculateCosts({ usage: auditData.audit.usage, users: nextUsers }, { signal: controller.signal })
          .then((newCosts) => {
            if (!controller.signal.aborted) {
              setAuditData((prev) => (prev ? { ...prev, costs: newCosts } : prev));
            }
          })
          .catch((err) => {
            if (!controller.signal.aborted) {
              setErrorMessage(isApiError(err) ? err.message : "Failed to reprice usage.");
            }
          })
          .finally(() => {
            if (!controller.signal.aborted) setRepricing(false);
          });
      }, 140);
    },
    [auditData],
  );

  const handleDownloadMarkdown = useCallback(() => {
    if (!auditData) return;
    const md = buildCloudAuditMarkdown(auditData);
    const slug = auditData.audit.project_name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    downloadMarkdownFile(`${slug || "cloud-audit"}.md`, md);
  }, [auditData]);

  const sortedRisks = useMemo(() => {
    if (!auditData) return [];
    return [...auditData.audit.risks].sort((a, b) => severityRank(a.severity) - severityRank(b.severity));
  }, [auditData]);

  const coveragePct = useMemo(() => {
    if (!auditData || auditData.costs.coverage.total_services === 0) return 0;
    return Math.round(
      (auditData.costs.coverage.priced_services / auditData.costs.coverage.total_services) * 100,
    );
  }, [auditData]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Cloud architecture and cost planner
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Describe your app or load an offline sample. Pricing runs deterministically in Python.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            tone={
              health.status === "online"
                ? health.data?.gemini_configured
                  ? "emerald"
                  : "amber"
                : "rose"
            }
          >
            {health.status === "online"
              ? health.data?.gemini_configured
                ? "Gemini Ready"
                : "No Gemini Key · Presets Active"
              : health.status === "loading"
                ? "Checking Backend..."
                : "Backend Offline (:8000)"}
          </Badge>
        </div>
      </div>

      {/* Input Card */}
      <section className="surface-card mt-6 rounded-2xl p-5 sm:p-6">
        <label
          htmlFor="app-description"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          App Description
        </label>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Include your frontend, backend, database, uploads, or expected features. Python handles all pricing.
        </p>

        <textarea
          id="app-description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Example: A university carpool app in Lahore with React frontend, FastAPI backend, Firestore trips database, and student notifications..."
          className="mt-3 w-full resize-y rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-emerald)] focus:outline-none"
        />

        <div className="mt-4 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          {/* Preset Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[var(--text-muted)]">Offline presets:</span>
            {presetsLoading ? (
              <span className="text-xs text-[var(--text-muted)]">Loading...</span>
            ) : (
              presets.map((preset) => {
                const isSelected = auditData?.audit.project_name === preset.name && auditData.source === "sample";
                return (
                  <button
                    key={preset.name}
                    type="button"
                    disabled={loading}
                    onClick={() => void runPresetAudit(preset.name, users)}
                    className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                      isSelected
                        ? "border-[var(--accent-emerald-border)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]"
                        : "border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {preset.name}
                  </button>
                );
              })
            )}
          </div>

          {/* Primary Action */}
          <button
            type="button"
            disabled={loading}
            onClick={() => void runDescriptionAudit()}
            className="btn-primary inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Planning...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Generate Plan</span>
              </>
            )}
          </button>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent-rose-border)] bg-[var(--accent-rose-soft)] px-4 py-3 text-xs text-[var(--accent-rose)]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            {presets.length > 0 && (
              <button
                type="button"
                onClick={() => void runPresetAudit(presets[0]!.name, DEFAULT_USERS)}
                className="cursor-pointer rounded-md border border-[var(--accent-rose-border)] bg-[var(--bg-surface)] px-2.5 py-1 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                Load offline sample
              </button>
            )}
          </div>
        )}
      </section>

      {/* Empty State before first audit — direct one-click preset launch */}
      {!auditData && !loading && (
        <div className="surface-card mt-8 rounded-2xl border-dashed px-6 py-12 text-center sm:px-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--accent-emerald)]">
            <Layers className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">
            Ready to inspect a cloud architecture
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-secondary)]">
            Describe your app above or pick a sample below to inspect costs, free-tier limits,
            and top three cost &amp; security traps instantly.
          </p>
          {presets.length > 0 && (
            <div className="mx-auto mt-6 grid max-w-3xl gap-3 text-left sm:grid-cols-3">
              {presets.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => void runPresetAudit(preset.name, DEFAULT_USERS)}
                  className="group cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 transition-all hover:-translate-y-0.5 hover:border-[var(--accent-emerald-border)] hover:bg-[var(--bg-elevated)]"
                >
                  <p className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-emerald)]">
                    {preset.name}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                    {preset.description}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Results Dashboard */}
      {auditData && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="mt-8 space-y-6"
        >
          {/* Result Header Banner */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={auditData.source === "sample" ? "neutral" : "sky"}>
                  {auditData.source === "sample"
                    ? auditData.sample_label ?? "Illustrative sample, not Gemini output"
                    : `Gemini · ${auditData.model_used ?? "unknown model"}`}
                </Badge>
                {auditData.used_fallback && <Badge tone="amber">Fallback Model Used</Badge>}
                <Badge
                  tone={
                    auditData.highest_severity === "High"
                      ? "rose"
                      : auditData.highest_severity === "Medium"
                        ? "amber"
                        : "emerald"
                  }
                >
                  Highest risk: {auditData.highest_severity.toUpperCase()}
                </Badge>
              </div>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                {auditData.audit.project_name}
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
                {auditData.audit.project_summary}
              </p>
            </div>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="btn-secondary inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
              <span>Download report</span>
            </button>
          </div>

          {/* Partial Estimate Amber Notice */}
          {auditData.costs.summary.has_unknown && (
            <div className="flex items-start gap-3 rounded-2xl border border-[var(--accent-amber-border)] bg-[var(--accent-amber-soft)] px-5 py-4 text-sm text-[var(--accent-amber)]">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">Partial estimate — unverified prices excluded</p>
                <p className="mt-1 text-xs leading-relaxed opacity-95">
                  The total below covers priced services only (
                  {auditData.costs.coverage.priced_services} of{" "}
                  {auditData.costs.coverage.total_services}). Services with{" "}
                  <code className="font-mono">null</code> rates in pricing.json are never treated
                  as zero: {auditData.costs.coverage.unknown_services.join(", ") || "see cost table"}.
                </p>
              </div>
            </div>
          )}

          {/* KPI Strip + Interactive User Slider */}
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Hero PKR Total */}
            <div className="surface-card rounded-2xl p-6 lg:col-span-5">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                {auditData.costs.summary.has_unknown
                  ? "Known monthly cost (priced services only)"
                  : "Estimated monthly cost"}
              </p>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="font-mono text-3xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums sm:text-4xl">
                  <AnimatedNumber
                    value={auditData.costs.summary.net_known_pkr}
                    format={(v) => formatPkr(v)}
                  />
                </span>
                {repricing && (
                  <RefreshCw className="h-4 w-4 animate-spin text-[var(--accent-emerald)]" />
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                <span>{formatUsd(auditData.costs.summary.net_known_usd)} / mo</span>
                <span className="text-[var(--text-muted)]">
                  Gross: {formatPkr(auditData.costs.summary.gross_known_pkr)} (
                  {formatUsd(auditData.costs.summary.gross_known_usd)})
                </span>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-muted)]">
                <span className="font-mono">{formatRate(auditData.costs.rate.rate)}</span>
                <span>·</span>
                <span className={auditData.costs.rate.live ? "text-[var(--accent-emerald)]" : "text-[var(--accent-amber)]"}>
                  {auditData.costs.rate.label}
                </span>
              </div>
            </div>

            {/* Interactive Users Slider */}
            <div className="surface-card flex flex-col justify-between rounded-2xl p-6 lg:col-span-4">
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="users-slider"
                    className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]"
                  >
                    <Users className="h-3.5 w-3.5 text-[var(--accent-sky)]" />
                    <span>Monthly Users</span>
                  </label>
                  <span className="font-mono text-lg font-semibold text-[var(--text-primary)] tabular-nums">
                    <AnimatedNumber value={users} format={(v) => formatUsers(v)} />
                  </span>
                </div>
                <input
                  id="users-slider"
                  type="range"
                  min={100}
                  max={100000}
                  step={100}
                  value={users}
                  onChange={(e) => handleUsersChange(Number(e.target.value))}
                  className="s2c-slider mt-4"
                />
                <div className="mt-1.5 flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
                  <span>100</span>
                  <span>5,000 baseline</span>
                  <span>100,000</span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {USER_PRESETS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleUsersChange(val)}
                    className={`cursor-pointer rounded-md border px-2 py-1 font-mono text-[11px] transition-colors ${
                      users === val
                        ? "border-[var(--accent-sky-border)] bg-[var(--accent-sky-soft)] text-[var(--accent-sky)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {formatCompactUsers(val)}
                  </button>
                ))}
              </div>
            </div>

            {/* Price Coverage Card */}
            <div className="surface-card flex flex-col justify-between rounded-2xl p-6 lg:col-span-3">
              <div>
                <p className="text-xs font-medium text-[var(--text-muted)]">Pricing Coverage</p>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-mono text-3xl font-bold text-[var(--text-primary)] tabular-nums">
                    {coveragePct}%
                  </span>
                  <span className="font-mono text-xs text-[var(--text-muted)]">
                    ({auditData.costs.coverage.priced_services}/
                    {auditData.costs.coverage.total_services})
                  </span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent-emerald)] transition-all duration-300"
                    style={{ width: `${coveragePct}%` }}
                  />
                </div>
              </div>
              <p className="mt-4 text-[11px] leading-relaxed text-[var(--text-muted)]">
                Repriced instantly via <code className="font-mono">POST /api/costs</code> without
                calling Gemini.
              </p>
            </div>
          </div>

          {/* Results Tabs */}
          <div className="border-b border-[var(--border-subtle)]">
            <div className="flex gap-1 overflow-x-auto" role="tablist" aria-label="Audit sections">
              {(
                [
                  { id: "architecture", label: `Architecture (${auditData.audit.components.length})` },
                  { id: "costs", label: `Cost Breakdown (${auditData.costs.summary.lines.length})` },
                  { id: "free-tier", label: `Free-Tier Path (${auditData.audit.free_tier_path.length})` },
                  { id: "risks", label: `Top 3 Traps` },
                  { id: "assumptions", label: `Assumptions & JSON` },
                ] as const
              ).map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative cursor-pointer px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
                    }`}
                  >
                    {tab.label}
                    {isActive && (
                      <motion.span
                        layoutId="planner-tab-underline"
                        className="absolute right-0 bottom-0 left-0 h-0.5 bg-[var(--accent-emerald)]"
                        transition={{ type: "spring", stiffness: 450, damping: 35 }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tab Panels */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              {activeTab === "architecture" && (
                <ArchitectureFlowPanel
                  components={auditData.audit.components}
                  diagram={auditData.diagram}
                />
              )}

              {activeTab === "costs" && (
                <CostBreakdownTable lines={auditData.costs.summary.lines} />
              )}

              {activeTab === "free-tier" && (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {auditData.audit.free_tier_path.map((step, idx) => (
                    <div
                      key={`${step.service_name}-${idx}`}
                      className="surface-card flex flex-col gap-4 rounded-2xl p-6"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-semibold text-[var(--text-primary)]">
                          {step.service_name}
                        </h3>
                        <Badge tone="emerald">Free Path</Badge>
                      </div>
                      <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                        {step.alternative}
                      </p>
                      <dl className="space-y-3 border-t border-[var(--border-subtle)] pt-4 text-xs">
                        <div>
                          <dt className="text-xs font-medium text-[var(--text-muted)]">
                            Eligibility
                          </dt>
                          <dd className="mt-1 text-[var(--text-secondary)]">{step.eligibility_notes}</dd>
                        </div>
                        <div>
                          <dt className="text-xs font-medium text-[var(--text-muted)]">
                            Regions
                          </dt>
                          <dd className="mt-1 text-[var(--text-secondary)]">{step.region_notes}</dd>
                        </div>
                        <div>
                          <dt className="text-xs font-medium text-[var(--text-muted)]">
                            Limits and overage
                          </dt>
                          <dd className="mt-1 text-[var(--accent-amber)]">{step.limits_and_overage}</dd>
                        </div>
                      </dl>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === "risks" && (
                <div className="grid gap-4 lg:grid-cols-3">
                  {sortedRisks.map((risk, idx) => (
                    <div
                      key={`${risk.title}-${idx}`}
                      className="surface-card flex flex-col justify-between rounded-2xl p-6"
                    >
                      <div>
                        <Badge
                          tone={
                            risk.severity === "High"
                              ? "rose"
                              : risk.severity === "Medium"
                                ? "amber"
                                : "sky"
                          }
                        >
                          {risk.severity.toUpperCase()}
                        </Badge>
                        <h3 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">
                          {risk.title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                          {risk.explanation}
                        </p>
                      </div>
                      <div className="mt-5 rounded-xl border border-[var(--accent-emerald-border)] bg-[var(--accent-emerald-soft)] p-4">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-emerald)]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Concrete fix</span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-primary)]">
                          {risk.mitigation}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === "assumptions" && (
                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="surface-card rounded-2xl p-6 lg:col-span-5">
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">
                      Stated Assumptions
                    </h3>
                    <ul className="mt-4 space-y-3 text-sm text-[var(--text-secondary)]">
                      {auditData.audit.assumptions.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-emerald)]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                    {auditData.notices.length > 0 && (
                      <>
                        <h4 className="mt-6 border-t border-[var(--border-subtle)] pt-5 text-sm font-semibold text-[var(--text-primary)]">
                          Backend Notices
                        </h4>
                        <ul className="mt-3 space-y-2 text-xs text-[var(--accent-amber)]">
                          {auditData.notices.map((notice, idx) => (
                            <li key={idx}>{notice}</li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>

                  <div className="surface-card overflow-hidden rounded-2xl lg:col-span-7">
                    <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-3">
                      <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                        <FileJson className="h-4 w-4 text-[var(--accent-sky)]" />
                        <span>Raw API Response</span>
                      </div>
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        POST /api/audits
                      </span>
                    </div>
                    <pre className="max-h-[420px] overflow-auto bg-[var(--bg-canvas)] p-4 font-mono text-[11px] leading-relaxed text-[var(--text-secondary)]">
                      <code>{JSON.stringify(auditData, null, 2)}</code>
                    </pre>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}
