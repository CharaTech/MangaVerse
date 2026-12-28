import { createContext, useContext, useEffect } from 'react';
import type { ReactNode } from 'react';

import { useThemeStore } from '../stores/theme';

/** Shape of the theme values shared across the app. */
interface ThemeContextValue {
  /** Currently active theme. */
  theme: 'dark' | 'light';
  /**
   * Persists and applies a new theme value.
   *
   * @param theme - The theme to activate.
   */
  setTheme: (theme: 'dark' | 'light') => void;
}

/** React context carrying the active theme to descendants. */
const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * Provides theme state from the Zustand store to the app, keeping the
 * document element in sync so CSS theme selectors stay authoritative.
 *
 * @param props - Provider props.
 * @param props.children - Child nodes rendered within the theme scope.
 * @returns The provider wrapping the children.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);

  useEffect(() => {
    // Toggle the light class so .light CSS rules follow the store
    document.documentElement.classList.toggle('light', theme === 'light');

    // Swap favicon to match theme. Browsers cache favicons by href, so we
    // recreate the <link> element (with a cache-busting query) to force a reload.
    const href =
      (theme === 'light' ? '/favicon-light-32.png' : '/favicon-32.png') + '?t=' + Date.now();
    // Locate the current favicon link
    const oldLink = document.getElementById('favicon');
    // Create the replacement favicon element
    const link = document.createElement('link');
    link.id = 'favicon';
    link.rel = 'icon';
    link.type = 'image/png';
    link.href = href;
    if (oldLink && oldLink.parentNode) {
      // Swap the old link for the cache-busted one
      oldLink.parentNode.replaceChild(link, oldLink);
    } else {
      // First load: add the favicon link to the document head
      document.head.appendChild(link);
    }
  }, [theme]);

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

/**
 * Accesses the active theme and its setter from anywhere in the tree.
 *
 * @throws If used outside a ThemeProvider.
 * @returns The current theme context value.
 */
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
