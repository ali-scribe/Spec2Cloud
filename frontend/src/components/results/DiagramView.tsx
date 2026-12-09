/**
 * Tier A diagram renderer (Requirements 5.1-5.7, 5.9, 10.2, 10.8): Mermaid,
 * imported only when this component first mounts, rendering `diagram.mermaid`
 * from the API (never `audit.mermaid_diagram`).
 *
 * Security: initialize() always gets securityLevel "strict", startOnLoad
 * false and htmlLabels false; nothing else in the config affects security.
 * This is the only file allowed to insert HTML (the SVG Mermaid returns),
 * matching the ESLint exception for this path. If loading or rendering fails,
 * a short notice is shown and the caller keeps the connection list visible.
 *
 * Theme: themeVariables use only keys that exist in the installed
 * mermaid@12.4.0 base theme (primaryColor, primaryTextColor,
 * primaryBorderColor, lineColor, background, mainBkg, nodeBorder,
 * nodeTextColor, textColor, edgeLabelBackground, fontFamily), filled from the
 * --s2c-* tokens of the current theme.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { reveal } from "../../lib/animate";
import { Skeleton } from "../ui/Skeleton";

export const RENDER_FAILED_TEXT = "The diagram could not be drawn here. Its connections are listed below.";

/** The security settings; tests assert initialize() receives exactly these. */
export const MERMAID_SECURITY = { securityLevel: "strict", startOnLoad: false, htmlLabels: false } as const;

const THEME_TOKENS: Readonly<Record<string, string>> = {
  primaryColor: "--s2c-surface",
  primaryTextColor: "--s2c-text",
  primaryBorderColor: "--s2c-control",
  lineColor: "--s2c-ink",
  background: "--s2c-surface",
  mainBkg: "--s2c-surface",
  nodeBorder: "--s2c-control",
  nodeTextColor: "--s2c-text",
  textColor: "--s2c-text",
  edgeLabelBackground: "--s2c-surface-2",
};

function themeVariables(): Record<string, string> {
  const style = typeof window !== "undefined" ? getComputedStyle(document.documentElement) : null;
  const out: Record<string, string> = {};
  for (const [key, token] of Object.entries(THEME_TOKENS)) {
    const value = style?.getPropertyValue(token).trim();
    if (value) out[key] = value;
  }
  const font = style?.getPropertyValue("--font-sans").trim();
  if (font) out.fontFamily = font;
  return out;
}

export interface DiagramViewProps {
  /** `diagram.mermaid` from the API. */
  mermaid: string;
  /** Id of the connection list that describes the image. */
  describedBy: string;
  /** Accessible name of the image. */
  label: string;
}

type State = { status: "loading" } | { status: "ready"; svg: string } | { status: "failed" };

export function DiagramView({ mermaid, describedBy, label }: DiagramViewProps) {
  const reactId = useId();
  const renderId = `s2c-mermaid-${reactId.replace(/[^A-Za-z0-9_-]/g, "")}`;
  const [state, setState] = useState<{ source: string; value: State } | null>(null);

  useEffect(() => {
    let cancelled = false;
    import("mermaid")
      .then(async ({ default: api }) => {
        api.initialize({ ...MERMAID_SECURITY, theme: "base", themeVariables: themeVariables() });
        const { svg } = await api.render(renderId, mermaid);
        if (!cancelled) setState({ source: mermaid, value: { status: "ready", svg } });
      })
      .catch(() => {
        if (!cancelled) setState({ source: mermaid, value: { status: "failed" } });
      });
    return () => {
      cancelled = true;
    };
  }, [mermaid, renderId]);

  const current: State = state && state.source === mermaid ? state.value : { status: "loading" };

  // The drawing replaces its skeleton with a 0.6 to 1 fade over `base` (instant under reduced motion).
  const drawn = useRef<HTMLDivElement>(null);
  const readySvg = current.status === "ready" ? current.svg : null;
  useLayoutEffect(() => {
    if (readySvg === null) return;
    const animation = reveal(drawn.current);
    return () => animation?.cancel();
  }, [readySvg]);

  if (current.status === "loading") {
    return (
      <div aria-busy="true" className="aspect-[4/3] w-full" data-diagram="loading">
        <Skeleton width="100%" height="100%" />
      </div>
    );
  }
  if (current.status === "failed") {
    return (
      <p className="border-l-2 border-warn pl-3 text-sm text-text" data-diagram="failed">
        {RENDER_FAILED_TEXT}
      </p>
    );
  }
  return (
    <div
      ref={drawn}
      role="img"
      aria-label={label}
      aria-describedby={describedBy}
      className="w-full overflow-auto rounded-panel border border-rule bg-surface p-2 [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full"
      data-diagram="mermaid"
      // The SVG comes from Mermaid in strict mode, rendering the core's rebuilt diagram.mermaid.
      dangerouslySetInnerHTML={{ __html: current.svg }}
    />
  );
}
