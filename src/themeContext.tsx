import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createCommonStyles,
  getAccentGradient,
  getPalette,
  heroGlowGradient,
  lightHeroGlowGradient,
  ThemeColors,
  ThemeMode,
} from './theme';

const THEME_STORAGE_KEY = '@paper2cbt/theme-mode';

type ThemeContextValue = {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  commonStyles: ReturnType<typeof createCommonStyles>;
  accentGradient: readonly [string, string, string];
  heroGlowGradient: readonly [string, string, string];
  toggleTheme: () => void;
  setThemeMode: (next: ThemeMode) => void;
};

const defaultValue: ThemeContextValue = {
  mode: 'dark',
  isDark: true,
  colors: getPalette('dark'),
  commonStyles: createCommonStyles(getPalette('dark')),
  accentGradient: getAccentGradient(getPalette('dark')),
  heroGlowGradient,
  toggleTheme: () => undefined,
  setThemeMode: () => undefined,
};

const ThemeContext = createContext<ThemeContextValue>(defaultValue);

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [mode, setMode] = useState<ThemeMode>('dark');

  useEffect(() => {
    let mounted = true;
    void AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (!mounted) return;
        if (saved === 'light' || saved === 'dark') {
          setMode(saved);
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  const setThemeMode = useCallback((next: ThemeMode) => {
    setMode(next);
    void AsyncStorage.setItem(THEME_STORAGE_KEY, next).catch(() => undefined);
  }, []);

  const toggleTheme = useCallback(() => {
    setMode((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      void AsyncStorage.setItem(THEME_STORAGE_KEY, next).catch(() => undefined);
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const palette = getPalette(mode);
    return {
      mode,
      isDark: mode === 'dark',
      colors: palette,
      commonStyles: createCommonStyles(palette),
      accentGradient: getAccentGradient(palette),
      heroGlowGradient: mode === 'light' ? lightHeroGlowGradient : heroGlowGradient,
      toggleTheme,
      setThemeMode,
    };
  }, [mode, setThemeMode, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = (): ThemeContextValue => useContext(ThemeContext);
