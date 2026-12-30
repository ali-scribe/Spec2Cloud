interface PresetMiniGraphProps {
  name: string;
}

export function PresetMiniGraph({ name }: PresetMiniGraphProps) {
  const hasStorage = name !== "Campus Carpool FYP";
  const hasGateway = name === "E-Commerce MVP";

  return (
    <div className="diagram-canvas flex h-28 items-center justify-center rounded-xl border border-[var(--border-subtle)] px-4">
      <svg viewBox="0 0 280 86" className="h-auto w-full max-w-[260px]" aria-hidden="true">
        {/* Edges */}
        <path
          d="M 52 43 L 106 43"
          stroke="var(--accent-emerald)"
          strokeWidth="1.6"
          className="flow-path"
        />
        <path
          d="M 164 36 C 186 36, 186 20, 208 20"
          fill="none"
          stroke="var(--accent-sky)"
          strokeWidth="1.5"
          className="flow-path-slow"
        />
        {hasStorage && (
          <path
            d="M 164 46 C 186 46, 186 46, 208 46"
            fill="none"
            stroke="var(--accent-amber)"
            strokeWidth="1.5"
            className="flow-path-slow"
          />
        )}
        <path
          d="M 164 54 C 186 54, 186 70, 208 70"
          fill="none"
          stroke="var(--text-muted)"
          strokeWidth="1.3"
          opacity="0.7"
        />

        {/* Nodes */}
        <rect x="6" y="30" width="46" height="26" rx="6" fill="var(--bg-surface)" stroke="var(--border-default)" />
        <text x="29" y="46" textAnchor="middle" fill="var(--text-primary)" fontSize="8.5" fontWeight="600">
          Web
        </text>

        <rect x="106" y="28" width="58" height="30" rx="7" fill="var(--bg-surface)" stroke="var(--accent-emerald)" strokeWidth="1.5" />
        <text x="135" y="46" textAnchor="middle" fill="var(--text-primary)" fontSize="8.5" fontWeight="600">
          Cloud Run
        </text>

        <rect x="208" y="9" width="64" height="20" rx="5" fill="var(--bg-surface)" stroke="var(--accent-sky)" strokeWidth="1.2" />
        <text x="240" y="22" textAnchor="middle" fill="var(--text-primary)" fontSize="8" fontWeight="500">
          Firestore
        </text>

        {hasStorage && (
          <>
            <rect x="208" y="36" width="64" height="20" rx="5" fill="var(--bg-surface)" stroke="var(--accent-amber)" strokeWidth="1.2" />
            <text x="240" y="49" textAnchor="middle" fill="var(--text-primary)" fontSize="8" fontWeight="500">
              Storage
            </text>
          </>
        )}

        <rect x="208" y="61" width="64" height="19" rx="5" fill="var(--bg-surface)" stroke="var(--border-default)" />
        <text x="240" y="73.5" textAnchor="middle" fill="var(--text-secondary)" fontSize="7.5">
          {hasGateway ? "Secrets + Pay" : "Secrets"}
        </text>
      </svg>
    </div>
  );
}
