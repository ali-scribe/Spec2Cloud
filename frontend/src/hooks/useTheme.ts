/**
 * Theme: follows prefers-color-scheme until the user picks one with the
 * header toggle (Requirement 13.12). The choice is the only value the app
 * ever stores (Requirement 10.7, D5): one localStorage key holding "light"
 * or "dark". Nothing else is read from or written to storage here.
 */
import { useCallback, useEffect, useState } from "react";

export type Theme = "light" | "dark";
export type ThemeSource = "system" | "choice";

export const THEME_STORAGE_KEY = "s2c-theme";
/** index.css uses the dark tokens unless the OS asks for light, so the hook asks the same question. */
export const LIGHT_SCHEME_QUERY = "(prefers-color-scheme: light)";

function lightQuery(): MediaQueryList | null {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return null;
  return window.matchMedia(LIGHT_SCHEME_QUERY);
}

function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

/** The theme the OS asks for. Dark where matchMedia is missing, matching the CSS default. */
export function systemTheme(): Theme {
  return lightQuery()?.matches ? "light" : "dark";
}

/** The stored choice, or null when there is none, it is not a theme, or storage is blocked. */
export function readStoredTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(value) ? value : null;
  } catch {
    return null;
  }
}

function storeTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage blocked (private mode, policy): the theme still applies for this visit.
  }
}

/** Set data-theme on <html>. The CSS tokens switch on it. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

/** Apply a stored choice before the first render, so the page does not flash the OS theme. */
export function applyStoredTheme(): void {
  const stored = readStoredTheme();
  if (stored) applyTheme(stored);
}

export interface ThemeState {
  theme: Theme;
  /** "system" until the user toggles; then "choice". */
  source: ThemeSource;
  toggle: () => void;
}

export function useTheme(): ThemeState {
  const [choice, setChoice] = useState<Theme | null>(readStoredTheme);
  const [system, setSystem] = useState<Theme>(systemTheme);

  // Follow OS changes while there is no explicit choice (the CSS does the same).
  useEffect(() => {
    const query = lightQuery();
    if (!query) return;
    const onChange = () => setSystem(query.matches ? "light" : "dark");
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (choice) applyTheme(choice);
  }, [choice]);

  const theme = choice ?? system;
  const toggle = useCallback(() => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    storeTheme(next);
    applyTheme(next);
    setChoice(next);
  }, [theme]);

  return { theme, source: choice ? "choice" : "system", toggle };
}
