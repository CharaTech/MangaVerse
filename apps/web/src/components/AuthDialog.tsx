import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { useSessionStore } from '../stores/session';

/** Props for the auth dialog. */
interface AuthDialogProps {
  /** Whether the dialog is visible. */
  open: boolean;
  /** Closes the dialog. */
  onClose: () => void;
}

/**
 * Modal dialog for sign-in and account creation, backed by the session store.
 *
 * @param props - Dialog props.
 * @param props.open - Whether the dialog is visible.
 * @param props.onClose - Closes the dialog.
 * @returns The auth dialog, or nothing when closed.
 */
export function AuthDialog({ open, onClose }: AuthDialogProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const status = useSessionStore((state) => state.status);
  const error = useSessionStore((state) => state.error);
  const login = useSessionStore((state) => state.login);
  const register = useSessionStore((state) => state.register);
  const clearError = useSessionStore((state) => state.clearError);

  /**
   * Handles form submission for the active auth mode.
   *
   * @param event - Form submit event.
   */
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLocalError(null);
    // Clear any previous store-level auth error
    clearError();
    try {
      if (mode === 'register') {
        // Create the account then close the dialog on success
        await register({ email, displayName, password });
      } else {
        // Sign in then close the dialog on success
        await login({ email, password });
      }
      // Close the dialog after a successful auth action
      onClose();
    } catch (caught) {
      // Keep the dialog open and show the failure message
      const message = caught instanceof Error ? caught.message : 'Authentication failed.';
      setLocalError(message);
    }
  };

  const message = localError ?? error;
  const busy = status === 'loading';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button
            type="button"
            aria-label="Close dialog"
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            className="relative w-full max-w-md rounded-2xl bg-surface border border-white/10 p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-1">
                  MangaVerse account
                </p>
                <h2 className="font-heading text-2xl heading-crimson">
                  {mode === 'login' ? 'Enter the studio' : 'Create your identity'}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-gray-400 hover:text-white"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex gap-2 mb-5">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`flex-1 py-2 rounded-xl text-sm border ${
                  mode === 'login'
                    ? 'bg-secondary/15 text-secondary border-secondary/30'
                    : 'text-gray-400 border-white/10'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`flex-1 py-2 rounded-xl text-sm border ${
                  mode === 'register'
                    ? 'bg-secondary/15 text-secondary border-secondary/30'
                    : 'text-gray-400 border-white/10'
                }`}
              >
                Create account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === 'register' && (
                <label className="block">
                  <span className="text-xs text-gray-400">Display name</span>
                  <input
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    className="mt-1 w-full px-4 py-3 rounded-xl bg-background border border-white/10 focus:border-secondary/50 focus:outline-none text-white"
                    placeholder="Manga Creator"
                    required
                    minLength={2}
                  />
                </label>
              )}
              <label className="block">
                <span className="text-xs text-gray-400">Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="mt-1 w-full px-4 py-3 rounded-xl bg-background border border-white/10 focus:border-secondary/50 focus:outline-none text-white"
                  placeholder="you@mangaverse.ai"
                  required
                />
              </label>
              <label className="block">
                <span className="text-xs text-gray-400">Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-1 w-full px-4 py-3 rounded-xl bg-background border border-white/10 focus:border-secondary/50 focus:outline-none text-white"
                  placeholder="At least 8 characters"
                  required
                  minLength={8}
                />
              </label>

              {message && <p className="text-red-400 text-sm">{message}</p>}

              <button
                type="submit"
                disabled={busy}
                className="w-full px-4 py-3 rounded-xl bg-gradient-to-r from-secondary to-cyan-500 font-semibold text-white disabled:opacity-60"
              >
                {busy ? 'Working…' : mode === 'login' ? 'Sign in' : 'Create account'}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
