/**
 * Spec2Cloud logomark and wordmark (redesign-type-and-brand, Requirement 11).
 * The mark is a quotation sheet: the sheet outline, two ruled rows and a
 * double rule under the total. It draws in currentColor only, so it follows
 * the theme. Not yet placed in the Header or any page.
 */
import { cx } from "../ui/styles";

export interface BrandProps {
  /** Show the "Spec2Cloud" text next to the mark (default true). */
  wordmark?: boolean;
  className?: string;
}

/** The Logomark paths on a 32 by 32 grid, shared with public/favicon.svg. */
export const LOGOMARK_PATHS = ["M7 4h18v24H7z", "M11 10h10", "M11 14h10", "M15 20h6", "M15 23h6"] as const;

export const BRAND_NAME = "Spec2Cloud";

export function Brand({ wordmark = true, className }: BrandProps) {
  // With the wordmark the name is read once, from the text; alone, the mark carries it.
  const label = wordmark ? { "aria-hidden": true } : { role: "img", "aria-label": BRAND_NAME };
  return (
    <span className={cx("inline-flex items-center gap-2", className)} data-brand="">
      <svg
        viewBox="0 0 32 32"
        className="size-6 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="square"
        focusable="false"
        {...label}
      >
        {LOGOMARK_PATHS.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
      {wordmark && <span className="font-sans text-base font-semibold">{BRAND_NAME}</span>}
    </span>
  );
}
