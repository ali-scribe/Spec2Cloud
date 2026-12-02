/**
 * Skeleton block at the final size of the content it stands for, so nothing
 * shifts when content arrives (Requirement 2.12). No shimmer. Hidden from
 * assistive technology; the container sets aria-busy and the live region
 * carries the words.
 */
import type { CSSProperties } from "react";

import { cx } from "./styles";

export interface SkeletonProps {
  width: CSSProperties["width"];
  height: CSSProperties["height"];
  className?: string;
}

export function Skeleton({ width, height, className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      data-skeleton=""
      style={{ width, height }}
      className={cx("shrink-0 rounded-control bg-surface-2", className)}
    />
  );
}