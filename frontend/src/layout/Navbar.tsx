import { AnimatePresence, motion } from "motion/react";
import { Menu, Moon, Search, Sun, X } from "lucide-react";
import { useState } from "react";
import { Link, NavLink } from "react-router";

import { useBackendHealth } from "../hooks/useBackendHealth";
import type { PlatformTheme } from "../hooks/usePlatformTheme";
import { LogoMark } from "./LogoMark";

const NAV_LINKS = [
  { to: "/", label: "Overview", end: true },
  { to: "/plan", label: "Planner", end: false },
  { to: "/templates", label: "Samples", end: false },
  { to: "/docs", label: "Docs", end: false },
] as const;

interface NavbarProps {
  theme: PlatformTheme;
  onToggleTheme: () => void;
  onOpenCommand: () => void;
}

export function Navbar({ theme, onToggleTheme, onOpenCommand }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const health = useBackendHealth();

  const statusText =
    health.status === "online"
      ? health.data?.gemini_configured
        ? "API ready"
        : "Presets ready"
      : health.status === "loading"
        ? "Checking API"
        : "API offline";

  const statusDot =
    health.status === "online"
      ? health.data?.gemini_configured
        ? "bg-[var(--accent-emerald)]"
        : "bg-[var(--accent-amber)]"
      : health.status === "loading"
        ? "bg-[var(--text-muted)]"
        : "bg-[var(--accent-rose)]";

  return (
    <header className="surface-header sticky top-0 z-40 border-b border-[var(--border-subtle)]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-[var(--text-primary)]"
            onClick={() => setMobileOpen(false)}
          >
            <LogoMark className="h-7 w-7" />
            <span className="text-[16px] font-semibold tracking-tight">Spec2Cloud</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative rounded-lg px-3 py-1.5 text-[15px] font-medium transition-colors ${
                    isActive
                      ? "text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="nav-active-pill"
                        className="absolute inset-0 -z-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      />
                    )}
                    {item.label}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <span
            className="hidden items-center gap-2 text-xs font-medium text-[var(--text-secondary)] lg:inline-flex"
            title={
              health.status === "online"
                ? health.data?.gemini_configured
                  ? "Backend online with Gemini key configured"
                  : "Backend online without a Gemini key; offline presets work"
                : health.status === "loading"
                  ? "Checking backend health"
                  : "Start the FastAPI backend on port 8000"
            }
          >
            <span className={`h-2 w-2 rounded-full ${statusDot}`} />
            <span>{statusText}</span>
          </span>

          <button
            type="button"
            onClick={onOpenCommand}
            className="btn-secondary hidden cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-secondary)] sm:inline-flex"
            aria-label="Open command menu (Ctrl+K)"
            title="Quick jump (Ctrl+K)"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Search</span>
            <kbd className="rounded border border-[var(--border-default)] bg-[var(--bg-elevated)] px-1 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="btn-secondary inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg"
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <Link
            to="/plan"
            className="btn-primary hidden items-center rounded-lg px-4 py-2 text-sm font-medium sm:inline-flex"
          >
            Open planner
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="btn-secondary inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg md:hidden"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="overflow-hidden border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] md:hidden"
          >
            <nav className="flex flex-col gap-1 px-4 py-3" aria-label="Mobile navigation">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors ${
                      isActive
                        ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <Link
                to="/plan"
                onClick={() => setMobileOpen(false)}
                className="btn-primary mt-2 inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium"
              >
                Open planner
              </Link>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
