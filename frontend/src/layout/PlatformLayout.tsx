import { MotionConfig } from "motion/react";
import { useState } from "react";
import { Outlet } from "react-router";

import { usePlatformTheme } from "../hooks/usePlatformTheme";
import { ScrollProgress } from "../ui/ScrollProgress";
import { CommandPalette } from "../widgets/CommandPalette";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";

export function PlatformLayout() {
  const { theme, toggleTheme } = usePlatformTheme();
  const [commandOpen, setCommandOpen] = useState(false);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <a
          href="#main-content"
          className="btn-primary sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
        >
          Skip to content
        </a>
        <Navbar
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenCommand={() => setCommandOpen(true)}
        />
        <ScrollProgress />
        <main id="main-content" className="flex-1">
          <Outlet />
        </main>
        <Footer />
        <CommandPalette
          open={commandOpen}
          onOpenChange={setCommandOpen}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </div>
    </MotionConfig>
  );
}
