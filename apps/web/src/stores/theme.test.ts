import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useThemeStore } from './theme';

/** In-memory replacement for the browser localStorage API. */
const storage = new Map<string, string>();

describe('useThemeStore', () => {
  beforeEach(() => {
    // Install a deterministic localStorage stand-in for the Node runner
    storage.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
      clear: () => storage.clear(),
    });
    // Reset to the default theme before each case
    useThemeStore.getState().setTheme('dark');
  });

  afterEach(() => {
    // Remove the stub so other suites see the pristine environment
    vi.unstubAllGlobals();
  });

  it('starts with a valid theme value', () => {
    const { theme } = useThemeStore.getState();
    expect(['dark', 'light']).toContain(theme);
  });

  it('switches to light and persists the choice', () => {
    // Apply the light theme through the store action
    useThemeStore.getState().setTheme('light');
    expect(useThemeStore.getState().theme).toBe('light');
    expect(localStorage.getItem('mv-theme')).toBe('light');
  });

  it('switches back to dark', () => {
    // Apply the dark theme through the store action
    useThemeStore.getState().setTheme('dark');
    expect(useThemeStore.getState().theme).toBe('dark');
    expect(localStorage.getItem('mv-theme')).toBe('dark');
  });
});
