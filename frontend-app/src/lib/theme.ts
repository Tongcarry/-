import { useEffect, useRef, useState } from 'react';

export type ThemeMode = 'dark' | 'light';

const THEME_KEY = 'nw_climate_theme';

function readTheme(defaultTheme: ThemeMode): ThemeMode {
  if (typeof window === 'undefined') return defaultTheme;
  const stored = window.localStorage.getItem(THEME_KEY);
  return stored === 'dark' || stored === 'light' ? stored : defaultTheme;
}

export function applyTheme(theme: ThemeMode, persist = true) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.dataset.theme = theme;
  if (persist) {
    window.localStorage.setItem(THEME_KEY, theme);
  }
  window.dispatchEvent(new CustomEvent<ThemeMode>('nw-theme-change', { detail: theme }));
}

export function useTheme(defaultTheme: ThemeMode = 'dark') {
  const [theme, setTheme] = useState<ThemeMode>(() => readTheme(defaultTheme));
  const hadStoredTheme = useRef(
    typeof window !== 'undefined'
      && (window.localStorage.getItem(THEME_KEY) === 'dark' || window.localStorage.getItem(THEME_KEY) === 'light')
  );
  const didApplyInitialTheme = useRef(false);

  useEffect(() => {
    const shouldPersist = hadStoredTheme.current || didApplyInitialTheme.current;
    applyTheme(theme, shouldPersist);
    didApplyInitialTheme.current = true;
  }, [theme]);

  useEffect(() => {
    const handleThemeChange = (event: Event) => {
      const next = (event as CustomEvent<ThemeMode>).detail;
      if (next === 'dark' || next === 'light') {
        setTheme(next);
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === THEME_KEY && (event.newValue === 'dark' || event.newValue === 'light')) {
        setTheme(event.newValue);
      }
    };
    window.addEventListener('nw-theme-change', handleThemeChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('nw-theme-change', handleThemeChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return {
    theme,
    isDark: theme === 'dark',
    setTheme,
    toggleTheme: () => setTheme((current) => (current === 'dark' ? 'light' : 'dark')),
  };
}
