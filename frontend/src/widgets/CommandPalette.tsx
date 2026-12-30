/*
 * Command palette adapted from xevrion by xevrion
 * Licence: MIT
 * Source: https://lab.xevrion.dev
 * Found via Kesai (https://kesai.dev/c/xevrion/command-palette).
 * Keep this notice when you reuse the code.
 */
import { AnimatePresence, motion } from "motion/react";
import {
  BookOpen,
  Compass,
  FileCode2,
  Layers,
  Moon,
  Search,
  Sparkles,
  Sun,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";

import type { PlatformTheme } from "../hooks/usePlatformTheme";
import { usePresetsList } from "../hooks/usePresetsList";

interface PaletteItem {
  id: string;
  label: string;
  group: string;
  description: string;
  icon: typeof Compass;
  onSelect: () => void;
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  theme: PlatformTheme;
  onToggleTheme: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  theme,
  onToggleTheme,
}: CommandPaletteProps) {
  const navigate = useNavigate();
  const { presets } = usePresetsList();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const close = useCallback(() => {
    onOpenChange(false);
    setQuery("");
    setActiveIndex(0);
  }, [onOpenChange]);

  const items = useMemo<PaletteItem[]>(() => {
    const pages: PaletteItem[] = [
      {
        id: "nav-home",
        label: "Overview",
        group: "Pages",
        description: "Landing page and live topology preview",
        icon: Compass,
        onSelect: () => {
          navigate("/");
          close();
        },
      },
      {
        id: "nav-plan",
        label: "Planner",
        group: "Pages",
        description: "Describe an app or audit usage in PKR",
        icon: Sparkles,
        onSelect: () => {
          navigate("/plan");
          close();
        },
      },
      {
        id: "nav-templates",
        label: "Offline samples",
        group: "Pages",
        description: "Browse and filter local sample audits",
        icon: Layers,
        onSelect: () => {
          navigate("/templates");
          close();
        },
      },
      {
        id: "nav-docs",
        label: "Documentation",
        group: "Pages",
        description: "Pricing coverage, API endpoints, limitations",
        icon: BookOpen,
        onSelect: () => {
          navigate("/docs");
          close();
        },
      },
    ];

    const presetItems: PaletteItem[] = presets.map((preset) => ({
      id: `preset-${preset.name}`,
      label: preset.name,
      group: "Offline samples",
      description: preset.description,
      icon: FileCode2,
      onSelect: () => {
        navigate(`/plan?preset=${encodeURIComponent(preset.name)}`);
        close();
      },
    }));

    const actions: PaletteItem[] = [
      {
        id: "action-theme",
        label: `Switch to ${theme === "dark" ? "light" : "dark"} mode`,
        group: "Preferences",
        description: "Toggle between graphite dark and drafting-paper light",
        icon: theme === "dark" ? Sun : Moon,
        onSelect: () => {
          onToggleTheme();
          close();
        },
      },
    ];

    return [...pages, ...presetItems, ...actions];
  }, [presets, navigate, close, theme, onToggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [items, query]);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "Escape" && open) {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange, close]);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (filtered.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filtered.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filtered[activeIndex] ?? filtered[0];
      target?.onSelect();
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Command menu"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={close}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -4 }}
            transition={{ duration: 0.15, ease: EASE_OUT }}
            className="surface-card relative z-10 w-full max-w-lg overflow-hidden rounded-2xl"
          >
            <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={handleInputKeyDown}
                placeholder="Jump to page, sample, or action..."
                className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                aria-label="Search commands"
              />
              <kbd className="rounded border border-[var(--border-default)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                Esc
              </kbd>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length > 0 ? (
                filtered.map((item, idx) => {
                  const Icon = item.icon;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={item.onSelect}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60"
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                          isActive
                            ? "border-[var(--accent-emerald-border)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium">{item.label}</span>
                          <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                            {item.group}
                          </span>
                        </div>
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          {item.description}
                        </p>
                      </div>
                    </button>
                  );
                })
              ) : (
                <p className="px-3 py-8 text-center text-sm text-[var(--text-muted)]">
                  No matches for &ldquo;{query}&rdquo;.
                </p>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 px-4 py-2 text-[11px] text-[var(--text-muted)]">
              <span>Use ↑ ↓ and Enter to open</span>
              <span className="font-mono">Ctrl+K / ⌘K</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
