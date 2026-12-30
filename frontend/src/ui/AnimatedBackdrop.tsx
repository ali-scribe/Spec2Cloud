/*
 * Animated Gradient Backdrop adapted from Fancy Components by danielpetho
 * Licence: MIT
 * Source: https://www.fancycomponents.dev
 * Found via Kesai (https://kesai.dev/c/fancy/animated-gradient-demo).
 * Keep this notice when you reuse the code.
 *
 * Adapted for Spec2Cloud: deterministic positions (React 19 strict-mode safe),
 * theme-token colors (dark graphite + light drafting paper), reduced-motion safe.
 */
interface OrbSpec {
  id: string;
  color: string;
  size: string;
  top: string;
  left: string;
  duration: string;
  delay: string;
  animationName: string;
}

const ORBS: OrbSpec[] = [
  {
    id: "emerald-main",
    color: "var(--accent-emerald)",
    size: "42vw",
    top: "-18%",
    left: "56%",
    duration: "18s",
    delay: "0s",
    animationName: "s2cDriftA",
  },
  {
    id: "sky-secondary",
    color: "var(--accent-sky)",
    size: "36vw",
    top: "26%",
    left: "-8%",
    duration: "22s",
    delay: "-6s",
    animationName: "s2cDriftB",
  },
  {
    id: "emerald-accent",
    color: "var(--accent-emerald)",
    size: "24vw",
    top: "58%",
    left: "44%",
    duration: "26s",
    delay: "-11s",
    animationName: "s2cDriftA",
  },
];

interface AnimatedBackdropProps {
  intensity?: "subtle" | "soft";
}

export function AnimatedBackdrop({ intensity = "subtle" }: AnimatedBackdropProps) {
  const opacityClass = intensity === "soft" ? "opacity-[0.14] dark:opacity-[0.20]" : "opacity-[0.10] dark:opacity-[0.15]";

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <div className={`absolute inset-0 blur-3xl ${opacityClass}`}>
        {ORBS.map((orb) => (
          <svg
            key={orb.id}
            viewBox="0 0 100 100"
            className="s2c-ambient-orb absolute will-change-transform"
            style={{
              width: orb.size,
              height: orb.size,
              minWidth: "280px",
              minHeight: "280px",
              top: orb.top,
              left: orb.left,
              animationName: orb.animationName,
              animationDuration: orb.duration,
              animationDelay: orb.delay,
              animationTimingFunction: "ease-in-out",
              animationIterationCount: "infinite",
            }}
          >
            <circle cx="50" cy="50" r="50" fill={orb.color} />
          </svg>
        ))}
      </div>
    </div>
  );
}
