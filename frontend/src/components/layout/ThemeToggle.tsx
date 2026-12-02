/**
 * Header theme toggle: a toggle button for the dark theme (aria-pressed).
 * The name stays "Dark theme" in both states, so the pressed state carries
 * the meaning and the icon is decoration. Below 640 px only the icon shows;
 * the name is still read out.
 */
import { useTheme } from "../../hooks/useTheme";
import { Icon } from "../ui/Icon";
import { FOCUS_RING, MIN_TARGET, cx } from "../ui/styles";

export const THEME_TOGGLE_LABEL = "Dark theme";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      aria-pressed={dark}
      onClick={toggle}
      className={cx(
        "inline-flex h-8 items-center gap-2 rounded-control border border-control px-2 text-sm text-text",
        "transition-colors hover:bg-hover",
        MIN_TARGET,
        FOCUS_RING,
      )}
    >
      <Icon name={dark ? "moon" : "sun"} />
      <span className="sr-only sm:not-sr-only">{THEME_TOGGLE_LABEL}</span>
    </button>
  );
}
