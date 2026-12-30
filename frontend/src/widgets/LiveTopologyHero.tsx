import { motion } from "motion/react";
import { ArrowRight, Database, HardDrive, Lock, Server, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";

import { AnimatedNumber } from "../ui/AnimatedNumber";

/**
 * Baseline quantities match spec2cloud/presets.py for 5,000 monthly users.
 * Free allowances match pricing.json. Only Cloud Run has verified paid rates.
 */
const HERO_PRESETS = [
  {
    name: "Campus Carpool FYP",
    short: "Carpool",
    cloudRunReqBase: 1_500_000,
    firestoreReadsBase: 40_000,
    storageGbBase: 0,
    secretsBase: 3,
    hasStorage: false,
  },
  {
    name: "Lahore Food Rescue",
    short: "Food Rescue",
    cloudRunReqBase: 800_000,
    firestoreReadsBase: 60_000,
    storageGbBase: 4,
    secretsBase: 2,
    hasStorage: true,
  },
  {
    name: "E-Commerce MVP",
    short: "E-Commerce",
    cloudRunReqBase: 3_000_000,
    firestoreReadsBase: 120_000,
    storageGbBase: 8,
    secretsBase: 4,
    hasStorage: true,
  },
] as const;

const FREE_CLOUD_RUN_REQ = 2_000_000;
const FREE_FIRESTORE_READS = 50_000;
const FREE_STORAGE_GB = 5;
const FREE_SECRETS = 6;

const formatShort = (n: number) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n % 1_000 === 0 ? 0 : 1)}K`;
  return String(Math.round(n));
};

type NodeTone = "emerald" | "sky" | "amber";

function toneColors(tone: NodeTone) {
  if (tone === "emerald") {
    return {
      border: "border-[var(--accent-emerald-border)]",
      bg: "bg-[var(--accent-emerald-soft)]",
      text: "text-[var(--accent-emerald)]",
      bar: "bg-[var(--accent-emerald)]",
      stroke: "var(--accent-emerald)",
    };
  }
  if (tone === "sky") {
    return {
      border: "border-[var(--accent-sky-border)]",
      bg: "bg-[var(--accent-sky-soft)]",
      text: "text-[var(--accent-sky)]",
      bar: "bg-[var(--accent-sky)]",
      stroke: "var(--accent-sky)",
    };
  }
  return {
    border: "border-[var(--accent-amber-border)]",
    bg: "bg-[var(--accent-amber-soft)]",
    text: "text-[var(--accent-amber)]",
    bar: "bg-[var(--accent-amber)]",
    stroke: "var(--accent-amber)",
  };
}

export function LiveTopologyHero() {
  const [presetIdx, setPresetIdx] = useState(0);
  const [users, setUsers] = useState(5000);

  const preset = HERO_PRESETS[presetIdx] ?? HERO_PRESETS[0];

  const metrics = useMemo(() => {
    const scale = users / 5000;
    const req = Math.round(preset.cloudRunReqBase * scale);
    const reads = Math.round(preset.firestoreReadsBase * scale);
    const storage = Number((preset.storageGbBase * scale).toFixed(1));
    const secrets = preset.secretsBase;

    const reqPct = Math.min(100, (req / FREE_CLOUD_RUN_REQ) * 100);
    const readsPct = Math.min(100, (reads / FREE_FIRESTORE_READS) * 100);
    const storagePct = preset.hasStorage ? Math.min(100, (storage / FREE_STORAGE_GB) * 100) : 0;

    const reqTone: NodeTone = req > FREE_CLOUD_RUN_REQ ? "sky" : "emerald";
    const readsTone: NodeTone = reads > FREE_FIRESTORE_READS ? "amber" : "emerald";
    const storageTone: NodeTone = storage > FREE_STORAGE_GB ? "amber" : "emerald";
    const secretTone: NodeTone = secrets > FREE_SECRETS ? "amber" : "emerald";

    const hasUnknownOver = readsTone === "amber" || (preset.hasStorage && storageTone === "amber");
    const cloudRunBillable = Math.max(0, req - FREE_CLOUD_RUN_REQ);
    // Exact pricing.json rate for Cloud Run requests only ($0.40 per 1M requests above 2M)
    const cloudRunReqUsd = (cloudRunBillable / 1_000_000) * 0.4;

    return {
      req,
      reads,
      storage,
      secrets,
      reqPct,
      readsPct,
      storagePct,
      reqTone,
      readsTone,
      storageTone,
      secretTone,
      hasUnknownOver,
      cloudRunReqUsd,
    };
  }, [preset, users]);

  const runColors = toneColors(metrics.reqTone);
  const dbColors = toneColors(metrics.readsTone);
  const stColors = toneColors(metrics.storageTone);
  const secColors = toneColors(metrics.secretTone);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="surface-card overflow-hidden rounded-2xl"
    >
      {/* Top Bar: Switch between real presets */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3">
        <div
          className="flex flex-wrap items-center gap-1"
          role="tablist"
          aria-label="Preview sample app"
        >
          {HERO_PRESETS.map((item, idx) => (
            <button
              key={item.name}
              type="button"
              role="tab"
              aria-selected={idx === presetIdx}
              onClick={() => setPresetIdx(idx)}
              className={`relative cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                idx === presetIdx
                  ? "text-[var(--text-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
              }`}
            >
              {idx === presetIdx && (
                <motion.span
                  layoutId="hero-preset-tab"
                  className="absolute inset-0 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)]"
                  transition={{ type: "spring", stiffness: 460, damping: 34 }}
                />
              )}
              <span className="relative z-10">{item.short}</span>
            </button>
          ))}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
            metrics.hasUnknownOver
              ? "border-[var(--accent-amber-border)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
              : "border-[var(--accent-emerald-border)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              metrics.hasUnknownOver ? "bg-[var(--accent-amber)]" : "bg-[var(--accent-emerald)]"
            }`}
          />
          {metrics.hasUnknownOver ? "Partial estimate" : "Within free tier"}
        </span>
      </div>

      {/* Live Topology Graph Canvas */}
      <div className="diagram-canvas relative px-4 py-6 sm:px-6">
        <div className="relative mx-auto max-w-lg">
          {/* Animated SVG Conduits */}
          <svg
            viewBox="0 0 460 156"
            className="pointer-events-none h-auto w-full"
            aria-hidden="true"
          >
            {/* Browser -> Cloud Run */}
            <path
              d="M 96 78 C 138 78, 138 78, 174 78"
              fill="none"
              stroke={runColors.stroke}
              strokeWidth="2"
              className="flow-path"
              opacity="0.85"
            />
            {/* Cloud Run -> Firestore */}
            <path
              d="M 278 64 C 316 64, 316 32, 352 32"
              fill="none"
              stroke={dbColors.stroke}
              strokeWidth="2"
              className="flow-path"
              opacity="0.85"
            />
            {/* Cloud Run -> Storage (when used) */}
            <path
              d="M 278 78 C 316 78, 316 78, 352 78"
              fill="none"
              stroke={preset.hasStorage ? stColors.stroke : "var(--border-default)"}
              strokeWidth={preset.hasStorage ? "2" : "1.25"}
              className={preset.hasStorage ? "flow-path" : ""}
              opacity={preset.hasStorage ? "0.85" : "0.45"}
            />
            {/* Cloud Run -> Secrets */}
            <path
              d="M 278 92 C 316 92, 316 124, 352 124"
              fill="none"
              stroke={secColors.stroke}
              strokeWidth="1.75"
              className="flow-path-slow"
              opacity="0.75"
            />

            {/* Client node */}
            <g transform="translate(8, 56)">
              <rect
                width="88"
                height="44"
                rx="10"
                fill="var(--bg-surface)"
                stroke="var(--border-default)"
                strokeWidth="1.25"
              />
              <text
                x="44"
                y="20"
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="11"
                fontWeight="600"
              >
                Users
              </text>
              <text
                x="44"
                y="34"
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {formatShort(users)}/mo
              </text>
            </g>

            {/* Cloud Run node */}
            <g transform="translate(174, 48)">
              <rect
                width="104"
                height="60"
                rx="12"
                fill="var(--bg-surface)"
                stroke={runColors.stroke}
                strokeWidth="1.75"
              />
              <text
                x="52"
                y="23"
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="11.5"
                fontWeight="600"
              >
                Cloud Run
              </text>
              <text
                x="52"
                y="38"
                textAnchor="middle"
                fill={runColors.stroke}
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {formatShort(metrics.req)} req
              </text>
              <text
                x="52"
                y="50"
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="8.5"
              >
                {metrics.req > FREE_CLOUD_RUN_REQ ? "verified rate" : "free tier"}
              </text>
            </g>

            {/* Firestore node */}
            <g transform="translate(352, 12)">
              <rect
                width="100"
                height="40"
                rx="10"
                fill="var(--bg-surface)"
                stroke={dbColors.stroke}
                strokeWidth="1.5"
              />
              <text
                x="50"
                y="19"
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="10.5"
                fontWeight="600"
              >
                Firestore
              </text>
              <text
                x="50"
                y="32"
                textAnchor="middle"
                fill={dbColors.stroke}
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
              >
                {formatShort(metrics.reads)}/d
              </text>
            </g>

            {/* Storage node */}
            <g transform="translate(352, 58)" opacity={preset.hasStorage ? 1 : 0.45}>
              <rect
                width="100"
                height="40"
                rx="10"
                fill="var(--bg-surface)"
                stroke={preset.hasStorage ? stColors.stroke : "var(--border-default)"}
                strokeWidth={preset.hasStorage ? "1.5" : "1"}
                strokeDasharray={preset.hasStorage ? undefined : "3 3"}
              />
              <text
                x="50"
                y="19"
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="10.5"
                fontWeight="600"
              >
                Storage
              </text>
              <text
                x="50"
                y="32"
                textAnchor="middle"
                fill={preset.hasStorage ? stColors.stroke : "var(--text-muted)"}
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
              >
                {preset.hasStorage ? `${metrics.storage} GB` : "unused"}
              </text>
            </g>

            {/* Secret Manager node */}
            <g transform="translate(352, 104)">
              <rect
                width="100"
                height="40"
                rx="10"
                fill="var(--bg-surface)"
                stroke={secColors.stroke}
                strokeWidth="1.5"
              />
              <text
                x="50"
                y="19"
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="10.5"
                fontWeight="600"
              >
                Secrets
              </text>
              <text
                x="50"
                y="32"
                textAnchor="middle"
                fill={secColors.stroke}
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
              >
                {metrics.secrets} versions
              </text>
            </g>
          </svg>
        </div>
      </div>

      {/* Live Interactive Scale Slider & Animated Quota Bars */}
      <div className="space-y-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4">
        <div>
          <div className="flex items-center justify-between text-xs">
            <label
              htmlFor="hero-users-slider"
              className="flex items-center gap-1.5 font-medium text-[var(--text-secondary)]"
            >
              <Users className="h-3.5 w-3.5 text-[var(--accent-sky)]" />
              <span>Monthly active users</span>
            </label>
            <span className="font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
              <AnimatedNumber value={users} />
            </span>
          </div>
          <input
            id="hero-users-slider"
            type="range"
            min={1000}
            max={100000}
            step={1000}
            value={users}
            onChange={(e) => setUsers(Number(e.target.value))}
            className="s2c-slider mt-2.5"
          />
        </div>

        {/* Mini animated free-tier utilization bars */}
        <div className="grid gap-3 pt-1 sm:grid-cols-3">
          <div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)]">
                <Server className="h-3 w-3" /> Cloud Run
              </span>
              <span className={`font-mono tabular-nums ${runColors.text}`}>
                {Math.round((metrics.req / FREE_CLOUD_RUN_REQ) * 100)}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
              <motion.div
                animate={{ width: `${metrics.reqPct}%` }}
                transition={{ type: "spring", stiffness: 260, damping: 28 }}
                className={`h-full rounded-full ${runColors.bar}`}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)]">
                <Database className="h-3 w-3" /> Firestore
              </span>
              <span className={`font-mono tabular-nums ${dbColors.text}`}>
                {Math.round((metrics.reads / FREE_FIRESTORE_READS) * 100)}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
              <motion.div
                animate={{ width: `${metrics.readsPct}%` }}
                transition={{ type: "spring", stiffness: 260, damping: 28 }}
                className={`h-full rounded-full ${dbColors.bar}`}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)]">
                {preset.hasStorage ? <HardDrive className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                {preset.hasStorage ? "Storage" : "Secrets"}
              </span>
              <span
                className={`font-mono tabular-nums ${
                  preset.hasStorage ? stColors.text : secColors.text
                }`}
              >
                {preset.hasStorage
                  ? `${Math.round((metrics.storage / FREE_STORAGE_GB) * 100)}%`
                  : `${Math.round((metrics.secrets / FREE_SECRETS) * 100)}%`}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
              <motion.div
                animate={{
                  width: `${
                    preset.hasStorage
                      ? metrics.storagePct
                      : (metrics.secrets / FREE_SECRETS) * 100
                  }%`,
                }}
                transition={{ type: "spring", stiffness: 260, damping: 28 }}
                className={`h-full rounded-full ${preset.hasStorage ? stColors.bar : secColors.bar}`}
              />
            </div>
          </div>
        </div>

        {/* Bottom Summary + Direct Launch */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
          <div className="text-xs text-[var(--text-secondary)]">
            Cloud Run requests only:{" "}
            <strong className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
              $<AnimatedNumber value={metrics.cloudRunReqUsd} format={(v) => v.toFixed(2)} />/mo
            </strong>
            <span className="ml-1 text-[var(--text-muted)]">
              {metrics.hasUnknownOver ? "(other services unknown)" : "(sample preview)"}
            </span>
          </div>
          <Link
            to={`/plan?preset=${encodeURIComponent(preset.name)}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-emerald)] hover:underline"
          >
            <span>Open full audit</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </motion.div>
  );
}
