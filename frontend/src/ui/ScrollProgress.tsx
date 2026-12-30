/*
 * Scroll Progress adapted from Magic UI by magicuidesign
 * Licence: MIT
 * Source: https://magicui.design
 * Found via Kesai (https://kesai.dev/c/magicui/scroll-progress-demo).
 * Keep this notice when you reuse the code.
 */
import { motion, useScroll } from "motion/react";

interface ScrollProgressProps {
  className?: string;
}

export function ScrollProgress({ className = "" }: ScrollProgressProps) {
  const { scrollYProgress } = useScroll();

  return (
    <motion.div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-x-0 top-16 z-40 h-[2px] origin-left bg-gradient-to-r from-[var(--accent-emerald)] to-[var(--accent-sky)] ${className}`}
      style={{ scaleX: scrollYProgress }}
    />
  );
}
