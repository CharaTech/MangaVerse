import { create } from 'zustand';

import { apiRequest } from '../lib/api';

/** Public user shape returned by the API. */
export interface SessionUser {
  /** Stable unique identifier. */
  id: string;
  /** Email address. */
  email: string;
  /** Public display name. */
  displayName: string;
  /** ISO timestamp of creation. */
  createdAt: string;
}

/** Auth response returned by register/login endpoints. */
interface AuthResponse {
  /** Authenticated user. */
  user: SessionUser;
  /** Signed access token. */
  token: string;
  /** Token lifetime in seconds. */
  expiresInSeconds: number;
}

/** Session store state and actions. */
interface SessionState {
  /** Current authenticated user, or null when signed out. */
  user: SessionUser | null;
  /** Access token, or null when signed out. */
  token: string | null;
  /** True while an auth request is in flight. */
  status: 'idle' | 'loading' | 'ready';
  /** Last auth error message, if any. */
  error: string | null;
  /**
   * Registers a new account and signs in.
   *
   * @param input - Registration fields.
   * @param input.email - Email address.
   * @param input.displayName - Public display name.
   * @param input.password - Plaintext password.
   */
  register: (input: { email: string; displayName: string; password: string }) => Promise<void>;
  /**
   * Signs in with email and password.
   *
   * @param input - Login fields.
   * @param input.email - Email address.
   * @param input.password - Plaintext password.
   */
  login: (input: { email: string; password: string }) => Promise<void>;
  /** Restores the session from a persisted token by calling /me. */
  restore: () => Promise<void>;
  /** Signs out and clears persisted credentials. */
  logout: () => void;
  /** Clears any visible auth error. */
  clearError: () => void;
}

/** localStorage key for the persisted access token. */
const TOKEN_KEY = 'mv-access-token';

/**
 * Reads the persisted access token.
 *
 * @returns The stored token, or null.
 */
function readStoredToken(): string | null {
  if (typeof localStorage === 'undefined') {
    return null;
  }
  // Read the previously persisted access token
  return localStorage.getItem(TOKEN_KEY);
}

/**
 * Persists or clears the access token.
 *
 * @param token - Token to store, or null to clear.
 */
function writeStoredToken(token: string | null): void {
  if (typeof localStorage === 'undefined') {
    return;
  }
  if (token) {
    // Persist the access token for subsequent sessions
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    // Remove the access token on sign-out
    localStorage.removeItem(TOKEN_KEY);
  }
}

/**
 * Zustand store for the authenticated session.
 */
export const useSessionStore = create<SessionState>((set) => ({
  user: null,
  token: readStoredToken(),
  status: 'idle',
  error: null,

  register: async (input) => {
    // Mark the session as loading while registration runs
    set({ status: 'loading', error: null });
    try {
      // Create the account through the API
      const auth = await apiRequest<AuthResponse>('/api/v1.0/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      // Persist the issued token for future requests
      writeStoredToken(auth.token);
      // Publish the authenticated session
      set({ user: auth.user, token: auth.token, status: 'ready', error: null });
    } catch (error) {
      // Surface a human-readable auth error
      const message = error instanceof Error ? error.message : 'Registration failed.';
      // Record the failure in session state
      set({ status: 'ready', error: message });
      throw error;
    }
  },

  login: async (input) => {
    // Mark the session as loading while sign-in runs
    set({ status: 'loading', error: null });
    try {
      // Authenticate through the API
      const auth = await apiRequest<AuthResponse>('/api/v1.0/auth/login', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      // Persist the issued token for future requests
      writeStoredToken(auth.token);
      // Publish the authenticated session
      set({ user: auth.user, token: auth.token, status: 'ready', error: null });
    } catch (error) {
      // Surface a human-readable auth error
      const message = error instanceof Error ? error.message : 'Sign-in failed.';
      // Record the failure in session state
      set({ status: 'ready', error: message });
      throw error;
    }
  },

  restore: async () => {
    // Read the persisted token from local state
    const token = readStoredToken();
    if (!token) {
      // No token means the session is cleanly signed out
      set({ status: 'ready' });
      return;
    }
    // Mark the session as loading while restoring
    set({ status: 'loading', error: null });
    try {
      // Resolve the current user from the API using the bearer token
      const restored = await apiRequest<{ user: SessionUser }>('/api/v1.0/auth/me', {
        headers: { authorization: `Bearer ${token}` },
      });
      // Publish the restored session
      set({ user: restored.user, token, status: 'ready', error: null });
    } catch {
      // Drop invalid/expired tokens so the UI returns to a clean signed-out state
      writeStoredToken(null);
      // Clear local session state
      set({ user: null, token: null, status: 'ready', error: null });
    }
  },

  logout: () => {
    // Clear persisted credentials and local session state
    writeStoredToken(null);
    // Reset the session store to signed-out state
    set({ user: null, token: null, status: 'ready', error: null });
  },

  clearError: () => {
    // Clear any visible auth error
    set({ error: null });
  },
}));
