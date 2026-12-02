/**
 * Architecture category marker: a shape in the category colour, always
 * followed by its word (Requirement 17.12). Colour only reinforces.
 */
import type { ComponentCategory } from "../../api/types";
import { cx } from "./styles";

export const CATEGORY_WORD: Readonly<Record<ComponentCategory, string>> = {
  compute: "Compute",
  database: "Database",
  storage: "Storage",
  networking: "Networking",
  security: "Security",
  other: "Other",
};

export const CATEGORY_SHAPE: Readonly<Record<ComponentCategory, string>> = {
  compute: "square",
  database: "cylinder",
  storage: "stacked-bars",
  networking: "diamond",
  security: "shield",
  other: "circle",
};

const COLOUR: Readonly<Record<ComponentCategory, string>> = {
  compute: "text-category-compute",
  database: "text-category-database",
  storage: "text-category-storage",
  networking: "text-category-networking",
  security: "text-category-security",
  other: "text-category-other",
};

function Shape({ category }: { category: ComponentCategory }) {
  switch (category) {
    case "compute":
      return <rect x="1" y="1" width="8" height="8" fill="currentColor" />;
    case "database":
      return (
        <>
          <ellipse cx="5" cy="2.5" rx="4" ry="1.5" fill="currentColor" />
          <path d="M1 2.5v5c0 .8 1.8 1.5 4 1.5s4-.7 4-1.5v-5" fill="currentColor" />
        </>
      );
    case "storage":
      return (
        <>
          <rect x="1" y="1" width="8" height="2" fill="currentColor" />
          <rect x="1" y="4" width="8" height="2" fill="currentColor" />
          <rect x="1" y="7" width="8" height="2" fill="currentColor" />
        </>
      );
    case "networking":
      return <path d="M5 0.5L9.5 5 5 9.5 0.5 5z" fill="currentColor" />;
    case "security":
      return <path d="M5 0.5l4 1.5v3c0 2.3-1.7 4-4 4.5C2.7 9 1 7.3 1 5V2z" fill="currentColor" />;
    case "other":
      return <circle cx="5" cy="5" r="4" fill="currentColor" />;
  }
}

export interface CategoryMarkerProps {
  category: ComponentCategory;
  /** Marker size in px. Category colour appears only on small markers (8 px). */
  size?: number;
  className?: string;
}

export function CategoryMarker({ category, size = 8, className }: CategoryMarkerProps) {
  return (
    <span className={cx("inline-flex items-center gap-1.5", className)} data-category={category}>
      <svg
        viewBox="0 0 10 10"
        width={size}
        height={size}
        aria-hidden="true"
        focusable="false"
        className={COLOUR[category]}
        data-shape={CATEGORY_SHAPE[category]}
      >
        <Shape category={category} />
      </svg>
      <span>{CATEGORY_WORD[category]}</span>
    </span>
  );
}