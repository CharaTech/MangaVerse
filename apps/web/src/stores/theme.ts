import { create } from 'zustand';

/**
 * Theme values supported by the MangaVerse design system.
 */
type Theme = 'dark' | 'light';

/**
 * Reads the persisted theme, falling back to the OS color-scheme preference.
 *
 * @returns The initial theme: 'dark' or 'light'.
 */
function getInitialTheme(): Theme {
  if (typeof window === 'undefined') return 'dark';
  // Read the theme previously saved by the toggle
  const saved = localStorage.getItem('mv-theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

/**
 * Shape of the global theme store.
 */
interface ThemeState {
  /** Currently active theme. */
  theme: Theme;
  /**
   * Persists and applies a new theme value.
   *
   * @param theme - The theme to activate.
   */
  setTheme: (theme: Theme) => void;
}

/**
 * Global Zustand store for the light/dark theme, persisted to localStorage.
 */
export const useThemeStore = create<ThemeState>((set) => ({
  // Seed the store from localStorage or the OS preference
  theme: getInitialTheme(),
  setTheme: (theme: Theme) => {
    if (typeof localStorage !== 'undefined') {
      // Persist the choice so it survives reloads (guarded for non-browser runtimes)
      localStorage.setItem('mv-theme', theme);
    }
    // Publish the new theme to subscribers
    set({ theme });
  },
}));
