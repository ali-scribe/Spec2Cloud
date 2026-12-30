/**
 * Spec2Cloud brand mark: plain-text app spec lines transforming directly into
 * a connected cloud architecture node. Crisp at 20px–48px in Dark & Light modes.
 */
export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="8"
        fill="var(--bg-surface)"
        stroke="var(--border-default)"
        strokeWidth="1.25"
      />
      {/* Left: Spec lines (plain app description) */}
      <line
        x1="6.5"
        y1="11"
        x2="13"
        y2="11"
        stroke="var(--text-primary)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <line
        x1="6.5"
        y1="16"
        x2="14.5"
        y2="16"
        stroke="var(--accent-emerald)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <line
        x1="6.5"
        y1="21"
        x2="11.5"
        y2="21"
        stroke="var(--text-muted)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Bridge: Spec -> Cloud arrow */}
      <path
        d="M14.5 16H17.2"
        stroke="var(--accent-emerald)"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      {/* Right: Cloud contour */}
      <path
        d="M18.2 21H23.6C25.15 21 26.4 19.78 26.4 18.28C26.4 16.92 25.38 15.8 24.06 15.6C23.8 13.75 22.22 12.35 20.32 12.35C18.58 12.35 17.12 13.52 16.68 15.12"
        stroke="var(--accent-sky)"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Node inside cloud */}
      <circle cx="20.6" cy="17.7" r="1.45" fill="var(--accent-emerald)" />
    </svg>
  );
}
