import { Link } from "react-router";

import { useBackendHealth } from "../hooks/useBackendHealth";
import { LogoMark } from "./LogoMark";

export function Footer() {
  const health = useBackendHealth();

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link to="/" className="inline-flex items-center gap-2.5 text-[var(--text-primary)]">
              <LogoMark className="h-6 w-6" />
              <span className="text-[15px] font-semibold tracking-tight">Spec2Cloud</span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[var(--text-secondary)]">
              Planning assistant for Google Cloud architecture and monthly cost estimates in PKR.
              It does not create, change, or bill any cloud resources.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">App</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[var(--text-secondary)]">
                <li>
                  <Link to="/" className="hover:text-[var(--text-primary)]">
                    Overview
                  </Link>
                </li>
                <li>
                  <Link to="/plan" className="hover:text-[var(--text-primary)]">
                    Planner
                  </Link>
                </li>
                <li>
                  <Link to="/templates" className="hover:text-[var(--text-primary)]">
                    Offline samples
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Reference</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[var(--text-secondary)]">
                <li>
                  <Link to="/docs" className="hover:text-[var(--text-primary)]">
                    How it works
                  </Link>
                </li>
                <li>
                  <Link to="/docs#pricing" className="hover:text-[var(--text-primary)]">
                    Pricing coverage
                  </Link>
                </li>
                <li>
                  <Link to="/docs#api" className="hover:text-[var(--text-primary)]">
                    API endpoints
                  </Link>
                </li>
                <li>
                  <Link to="/docs#limits" className="hover:text-[var(--text-primary)]">
                    Limitations
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Sources</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[var(--text-secondary)]">
                <li>
                  <a
                    href="https://cloud.google.com/run/pricing"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--text-primary)] hover:underline"
                  >
                    Cloud Run pricing
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.cloud.google.com/free/docs/free-cloud-features"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--text-primary)] hover:underline"
                  >
                    Google Cloud Free Tier
                  </a>
                </li>
                <li>
                  <a
                    href="https://open.er-api.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--text-primary)] hover:underline"
                  >
                    Exchange rate API
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-2 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center">
          <p className="tabular-nums">
            pricing.json checked {health.data?.pricing_last_verified ?? "2026-11-29"} · Fallback
            rate: 278.00 PKR/USD
          </p>
          <p>Estimates only. Unverified prices are shown as unknown, never zero.</p>
        </div>
      </div>
    </footer>
  );
}
