import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export type ThemeName = 'light' | 'dark' | 'night';

export const THEMES: { name: ThemeName; label: string; hint: string }[] = [
  { name: 'light', label: 'Day', hint: 'Cream and blush' },
  { name: 'dark', label: 'Dark', hint: 'Warm plum night' },
  { name: 'night', label: 'Night', hint: 'Midnight hush' },
];

const STORAGE_KEY = 'ols.theme';
const THEME_COLOR: Record<ThemeName, string> = {
  light: '#FFF6EF',
  dark: '#1A1116',
  night: '#0B0A10',
};

interface ThemeContextValue {
  theme: ThemeName;
  isDark: boolean;
  setTheme: (theme: ThemeName) => void;
  cycleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function isThemeName(value: unknown): value is ThemeName {
  return value === 'light' || value === 'dark' || value === 'night';
}

/** Mirrors the palette in index.css onto <html> (the boot script does this pre-paint). */
function applyTheme(theme: ThemeName) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme === 'light' ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
}

function readInitialTheme(): ThemeName {
  const fromMarkup = document.documentElement.dataset.theme;
  if (isThemeName(fromMarkup)) return fromMarkup;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isThemeName(stored)) return stored;
  } catch {
    /* storage unavailable */
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeName>(readInitialTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((next: ThemeName) => {
    setThemeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* storage unavailable — the choice still applies for this session */
    }
  }, []);

  const cycleTheme = useCallback(() => {
    setThemeState((current) => {
      const index = THEMES.findIndex((item) => item.name === current);
      const next = THEMES[(index + 1) % THEMES.length].name;
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, isDark: theme !== 'light', setTheme, cycleTheme }),
    [theme, setTheme, cycleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside a ThemeProvider');
  return context;
}

export default ThemeProvider;
