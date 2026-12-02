import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { THEME_STORAGE_KEY } from "../../hooks/useTheme";
import { mockColorScheme, resetThemeState } from "../../test/matchMedia";
import { THEME_TOGGLE_LABEL, ThemeToggle } from "./ThemeToggle";

beforeEach(resetThemeState);
afterEach(resetThemeState);

describe("ThemeToggle", () => {
  it.each([
    ["light", "false", "sun"],
    ["dark", "true", "moon"],
  ] as const)("on a %s OS shows aria-pressed=%s and the %s icon", (scheme, pressed, icon) => {
    mockColorScheme(scheme);
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: THEME_TOGGLE_LABEL });
    expect(button).toHaveAttribute("aria-pressed", pressed);
    expect(button.querySelector(`svg[data-icon="${icon}"]`)).toHaveAttribute("aria-hidden", "true");
  });

  it("toggles with a click and with the keyboard, storing only the theme key", async () => {
    mockColorScheme("light");
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const user = userEvent.setup();
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: THEME_TOGGLE_LABEL });

    await user.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.theme).toBe("dark");

    button.focus();
    await user.keyboard("{Enter}");
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(document.documentElement.dataset.theme).toBe("light");

    await user.keyboard(" ");
    expect(document.documentElement.dataset.theme).toBe("dark");

    expect(new Set(setItem.mock.calls.map(([key]) => key))).toEqual(new Set([THEME_STORAGE_KEY]));
    expect(window.localStorage).toHaveLength(1);
  });

  it("is a 24 px target with the focus token", () => {
    mockColorScheme("dark");
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: THEME_TOGGLE_LABEL });
    expect(button).toHaveClass("min-h-6", "min-w-6", "focus-visible:outline-focus");
    expect(button).toHaveAttribute("type", "button");
  });
});
