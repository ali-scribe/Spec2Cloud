import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

import { WORKFLOW_STEPS } from "../data/platformData";

export function WorkflowVisualizer() {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeStep = WORKFLOW_STEPS[activeIndex] ?? WORKFLOW_STEPS[0]!;

  return (
    <div className="surface-card overflow-hidden rounded-2xl">
      <div className="grid lg:grid-cols-12">
        {/* Left: Clean step selector (no 01/02 clutter, no one-sided bar) */}
        <div
          className="flex flex-col gap-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3 lg:col-span-5 lg:border-r lg:border-b-0"
          role="tablist"
          aria-label="Workflow steps"
        >
          {WORKFLOW_STEPS.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveIndex(idx)}
                className={`cursor-pointer rounded-xl border px-4 py-3.5 text-left transition-colors ${
                  isActive
                    ? "border-[var(--accent-emerald-border)] bg-[var(--bg-surface)]"
                    : "border-transparent hover:bg-[var(--bg-surface)]/60"
                }`}
              >
                <p
                  className={`text-sm font-semibold ${
                    isActive ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]"
                  }`}
                >
                  {item.title}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">{item.subtitle}</p>
              </button>
            );
          })}
        </div>

        {/* Right: Step details & real contract snippet */}
        <div className="flex flex-col justify-between bg-[var(--bg-surface)] p-6 sm:p-8 lg:col-span-7">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeStep.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="flex h-full flex-col justify-between gap-6"
            >
              <div>
                <h3 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                  {activeStep.title}
                </h3>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-[15px]">
                  {activeStep.detail}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-[var(--text-primary)]">
                  <code>{activeStep.code}</code>
                </pre>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
