/**
 * App shell (design.md, Component tree): skip link, Header, the single live
 * region, the page in <main>, Footer. Health is requested once here and
 * shared with every child through HealthContext.
 *
 * The skip link moves focus to <main> in script instead of following "#main",
 * because the URL hash is reserved for the Selection (Requirement 18.4).
 */
import { useRef, type MouseEvent } from "react";
import { Outlet } from "react-router";

import { HealthContext, useHealth } from "../../hooks/useHealth";
import { FOCUS_RING, cx } from "../ui/styles";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { LiveRegionProvider } from "./LiveRegion";

export const SKIP_LINK_LABEL = "Skip to main content";
export const MAIN_ID = "main";

export function AppShell() {
  const health = useHealth();
  const mainRef = useRef<HTMLElement>(null);

  function skipToMain(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    mainRef.current?.focus();
  }

  return (
    <HealthContext.Provider value={health}>
      <LiveRegionProvider>
        <div className="flex min-h-dvh flex-col">
          <a
            href={`#${MAIN_ID}`}
            onClick={skipToMain}
            className={cx(
              "sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-10",
              "focus:rounded-control focus:border focus:border-control focus:bg-surface focus:px-3 focus:py-2 focus:text-sm",
              FOCUS_RING,
            )}
          >
            {SKIP_LINK_LABEL}
          </a>
          <Header />
          <main id={MAIN_ID} ref={mainRef} tabIndex={-1} className="flex-1 focus:outline-none">
            <Outlet />
          </main>
          <Footer />
        </div>
      </LiveRegionProvider>
    </HealthContext.Provider>
  );
}
