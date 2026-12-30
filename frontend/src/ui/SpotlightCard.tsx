/*
 * Spotlight Card adapted from velora by ColorlibHQ
 * Licence: MIT
 * Source: https://velora.colorlib.com
 * Found via Kesai (https://kesai.dev/c/velora/spotlight-card).
 * Keep this notice when you reuse the code.
 */
import type { CSSProperties, HTMLAttributes, MouseEvent, ReactNode } from "react";
import { useRef } from "react";

interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  radius?: number;
  color?: string;
}

export function SpotlightCard({
  children,
  className = "",
  radius = 280,
  color = "var(--accent-emerald-soft)",
  ...props
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
  };

  const spotStyle: CSSProperties = {
    ["--spot-radius" as string]: `${radius}px`,
    ["--spot-color" as string]: color,
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      className={`group/spotlight surface-card surface-card-interactive relative overflow-hidden rounded-2xl ${className}`}
      style={spotStyle}
      {...props}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover/spotlight:opacity-100"
        style={{
          background:
            "radial-gradient(var(--spot-radius) circle at var(--spot-x, 50%) var(--spot-y, 50%), var(--spot-color), transparent 65%)",
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}
