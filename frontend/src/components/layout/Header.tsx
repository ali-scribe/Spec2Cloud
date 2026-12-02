/**
 * App header (DESIGN-SYSTEM.md 6.1): wordmark, primary navigation, the API
 * status tag from GET /api/health, and the theme toggle. The status words
 * describe only what the health request actually returned.
 */
import { Link, NavLink } from "react-router";

import { useHealthState, type HealthState } from "../../hooks/useHealth";
import { Badge, type BadgeTone } from "../ui/Badge";
import { FOCUS_RING, MIN_TARGET, cx } from "../ui/styles";
import { ThemeToggle } from "./ThemeToggle";

export type ApiStatus = "checking" | "ready" | "no_gemini" | "unreachable" | "error";

export const API_STATUS_WORDS: Readonly<Record<ApiStatus, string>> = {
  checking: "Checking server",
  ready: "Server ready",
  no_gemini: "Gemini not set up",
  unreachable: "Server unreachable",
  error: "Server error",
};

const STATUS_TONE: Readonly<Record<ApiStatus, BadgeTone>> = {
  checking: "neutral",
  ready: "neutral",
  no_gemini: "warn",
  unreachable: "danger",
  error: "danger",
};

/**
 * No answer from the Spec2Cloud backend: the request failed, or a gateway
 * (for example the Vite proxy) answered 502/503/504 without an Error_Body.
 */
const UNREACHABLE_KINDS: ReadonlySet<string> = new Set(["client_network", "backend_unavailable"]);

export function apiStatus(state: HealthState): ApiStatus {
  if (state.status === "loading") return "checking";
  if (state.status === "ready") return state.health.gemini_configured ? "ready" : "no_gemini";
  return UNREACHABLE_KINDS.has(state.error.kind) ? "unreachable" : "error";
}

/** A shape per status, so the tag never relies on colour alone. */
function StatusGlyph({ status }: { status: ApiStatus }) {
  const common = { width: 10, height: 10, viewBox: "0 0 10 10", "aria-hidden": true, focusable: false } as const;
  switch (status) {
    case "ready":
      return (
        <svg {...common} data-glyph="filled-circle">
          <circle cx="5" cy="5" r="4" fill="currentColor" />
        </svg>
      );
    case "checking":
      return (
        <svg {...common} data-glyph="ring">
          <circle cx="5" cy="5" r="3.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case "no_gemini":
      return (
        <svg {...common} data-glyph="half-circle">
          <circle cx="5" cy="5" r="3.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M5 1.25a3.75 3.75 0 010 7.5z" fill="currentColor" />
        </svg>
      );
    default:
      return (
        <svg {...common} data-glyph="cross">
          <path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
  }
}

const NAV_LINKS = [
  { to: "/", label: "Overview", end: true },
  { to: "/plan", label: "Planner", end: false },
] as const;

export function Header() {
  const status = apiStatus(useHealthState());
  return (
    <header className="border-b border-rule bg-surface">
      <div className="mx-auto flex min-h-14 max-w-content flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 sm:px-6">
        <Link
          to="/"
          className={cx("rounded-control text-base font-semibold text-text no-underline", MIN_TARGET, FOCUS_RING)}
        >
          Spec2Cloud
        </Link>
        <nav aria-label="Main">
          <ul className="flex items-center gap-4">
            {NAV_LINKS.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) =>
                    cx(
                      "inline-flex min-h-8 items-center border-b-2 text-sm font-semibold no-underline transition-colors",
                      isActive ? "border-ink text-text" : "border-transparent text-text-2 hover:text-text",
                      MIN_TARGET,
                      FOCUS_RING,
                    )
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <p data-api-status={status}>
            <span className="sr-only">API status: </span>
            <Badge tone={STATUS_TONE[status]} marker={<StatusGlyph status={status} />}>
              {API_STATUS_WORDS[status]}
            </Badge>
          </p>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
