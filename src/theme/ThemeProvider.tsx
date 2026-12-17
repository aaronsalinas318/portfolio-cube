import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

import { applyThemeToElement } from './css';
import { ACTIVE_THEME, DEFAULT_THEME_ID, getTheme, themes, type ThemeId } from './registry';
import { getActiveTheme, setActiveTheme, subscribeToTheme } from './store';
import type { Theme } from './types';

export interface ThemeContextValue {
  theme: Theme;
  themeId: ThemeId;
  themeIds: ThemeId[];
  setTheme(id: ThemeId): void;
}

const themeIds = Object.keys(themes) as ThemeId[];

const fallbackThemeValue: ThemeContextValue = {
  theme: ACTIVE_THEME,
  themeId: DEFAULT_THEME_ID,
  themeIds,
  setTheme: setActiveTheme,
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const themeId = useSyncExternalStore<ThemeId>(
    subscribeToTheme,
    getActiveTheme,
    () => DEFAULT_THEME_ID,
  );
  const theme = getTheme(themeId);

  useEffect(() => {
    applyThemeToElement(document.documentElement, theme);
  }, [theme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themeId,
      themeIds,
      setTheme: setActiveTheme,
    }),
    [theme, themeId],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext) ?? fallbackThemeValue;
}
