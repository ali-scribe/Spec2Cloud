import { motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

const SCALE_POINTS = [
  {
    users: "5,000",
    label: "5K users",
    cloudRunReq: "1,500,000 / mo",
    cloudRunAllowance: "2,000,000 free",
    cloudRunStatus: "Within free allowance",
    firestoreReads: "40,000 / day",
    firestoreAllowance: "50,000 free / day",
    firestoreStatus: "Within free allowance",
    secretVersions: "3 active",
    secretAllowance: "6 free",
    secretStatus: "Within free allowance",
    summary: "At the 5,000-user sample baseline, all listed services sit inside free allowances.",
    partial: false,
  },
  {
    users: "20,000",
    label: "20K users",
    cloudRunReq: "6,000,000 / mo",
    cloudRunAllowance: "2,000,000 free",
    cloudRunStatus: "4M billable (verified rate)",
    firestoreReads: "160,000 / day",
    firestoreAllowance: "50,000 free / day",
    firestoreStatus: "Over limit (price unknown)",
    secretVersions: "12 active",
    secretAllowance: "6 free",
    secretStatus: "Over limit (price unknown)",
    summary: "Linear 4× scale. Cloud Run is priced from pricing.json; Firestore and Secret Manager show unknown.",
    partial: true,
  },
  {
    users: "50,000",
    label: "50K users",
    cloudRunReq: "15,000,000 / mo",
    cloudRunAllowance: "2,000,000 free",
    cloudRunStatus: "13M billable (verified rate)",
    firestoreReads: "400,000 / day",
    firestoreAllowance: "50,000 free / day",
    firestoreStatus: "Over limit (price unknown)",
    secretVersions: "30 active",
    secretAllowance: "6 free",
    secretStatus: "Over limit (price unknown)",
    summary: "Linear 10× scale. Known cost reflects Cloud Run only, never a complete bill.",
    partial: true,
  },
];

export function HeroWorkbenchPreview() {
  const [scaleIndex, setScaleIndex] = useState(0);
  const current = SCALE_POINTS[scaleIndex] ?? SCALE_POINTS[0]!;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="surface-card overflow-hidden rounded-2xl"
    >
      {/* Header row with actual control */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-3.5">
        <div>
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Campus Carpool FYP
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Illustrative sample, not Gemini output
          </p>
        </div>

        <div
          className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
          role="group"
          aria-label="Preview monthly users"
        >
          {SCALE_POINTS.map((point, idx) => (
            <button
              key={point.label}
              type="button"
              onClick={() => setScaleIndex(idx)}
              className={`relative cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                idx === scaleIndex
                  ? "text-[var(--text-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
              }`}
            >
              {idx === scaleIndex && (
                <motion.span
                  layoutId="preview-scale-active"
                  className="absolute inset-0 rounded-md bg-[var(--bg-elevated)]"
                  transition={{ type: "spring", stiffness: 450, damping: 34 }}
                />
              )}
              <span className="relative z-10 tabular-nums">{point.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Ledger table preview — crisp horizontal dividers, no nested card soup */}
      <div className="divide-y divide-[var(--border-subtle)] px-5">
        <div className="flex items-center justify-between gap-4 py-4">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">Cloud Run requests</p>
            <p className="text-xs text-[var(--text-muted)]">{current.cloudRunAllowance}</p>
          </div>
          <div className="text-right">
            <p className="font-mono text-sm font-medium text-[var(--text-primary)] tabular-nums">
              {current.cloudRunReq}
            </p>
            <p
              className={`text-xs ${
                current.partial ? "text-[var(--accent-sky)]" : "text-[var(--accent-emerald)]"
              }`}
            >
              {current.cloudRunStatus}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 py-4">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">Firestore reads</p>
            <p className="text-xs text-[var(--text-muted)]">{current.firestoreAllowance}</p>
          </div>
          <div className="text-right">
            <p className="font-mono text-sm font-medium text-[var(--text-primary)] tabular-nums">
              {current.firestoreReads}
            </p>
            <p
              className={`text-xs ${
                current.partial ? "text-[var(--accent-amber)]" : "text-[var(--accent-emerald)]"
              }`}
            >
              {current.firestoreStatus}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 py-4">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">Secret Manager</p>
            <p className="text-xs text-[var(--text-muted)]">{current.secretAllowance}</p>
          </div>
          <div className="text-right">
            <p className="font-mono text-sm font-medium text-[var(--text-primary)] tabular-nums">
              {current.secretVersions}
            </p>
            <p
              className={`text-xs ${
                current.partial ? "text-[var(--accent-amber)]" : "text-[var(--accent-emerald)]"
              }`}
            >
              {current.secretStatus}
            </p>
          </div>
        </div>
      </div>

      {/* Footer note with clear action */}
      <div className="flex flex-col justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-5 py-3.5 sm:flex-row sm:items-center">
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{current.summary}</p>
        <Link
          to="/plan?preset=Campus%20Carpool%20FYP"
          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--accent-emerald)] hover:underline"
        >
          <span>Open full sample</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </motion.div>
  );
}
