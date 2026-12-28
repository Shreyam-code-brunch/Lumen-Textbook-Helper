import { useCallback, useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'lumen_theme_v1';
const LIGHT_THEME_COLOR = '#641c32';
const DARK_THEME_COLOR = '#0b0e14';

type ThemeListener = (mode: ThemeMode) => void;
const listeners = new Set<ThemeListener>();

function isValidTheme(val: unknown): val is ThemeMode {
  return val === 'light' || val === 'dark';
}

export function getStoredTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (isValidTheme(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export function applyTheme(mode: ThemeMode, persist = true): ThemeMode {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    if (mode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.colorScheme = mode;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', mode === 'dark' ? DARK_THEME_COLOR : LIGHT_THEME_COLOR);
    }
  }
  if (persist && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  }
  listeners.forEach((fn) => fn(mode));
  return mode;
}

export function toggleTheme(): ThemeMode {
  const next: ThemeMode = getStoredTheme() === 'dark' ? 'light' : 'dark';
  return applyTheme(next, true);
}

export function subscribeTheme(listener: ThemeListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTheme(): [ThemeMode, (next: ThemeMode) => void, () => void] {
  const [mode, setMode] = useState<ThemeMode>(() => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
      return 'dark';
    }
    return getStoredTheme();
  });

  useEffect(() => {
    const sync = () => {
      setMode(document.documentElement.classList.contains('dark') ? 'dark' : getStoredTheme());
    };
    const unsubscribe = subscribeTheme((next) => setMode(next));
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && isValidTheme(e.newValue)) {
        applyTheme(e.newValue, false);
      }
    };
    sync();
    window.addEventListener('storage', onStorage);
    return () => {
      unsubscribe();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    applyTheme(next, true);
  }, []);

  const toggle = useCallback(() => {
    applyTheme(mode === 'dark' ? 'light' : 'dark', true);
  }, [mode]);

  return [mode, setTheme, toggle];
}
