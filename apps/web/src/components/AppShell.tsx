import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import logoUrl from '../assets/logo.png';

import { CursorTrail } from './Decorations';

/**
 * Adds the scrolling smoke-trail class to the body so the CSS
 * trail/lightning effects run while the user scrolls.
 */
function useScrollTrail() {
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    /** Flags scrolling while events arrive and hides the trail after rest. */
    const onScroll = () => {
      // Flag the page as scrolling so trail effects activate
      document.body.classList.add('scrolling');
      if (timerRef.current !== null) {
        // Restart the idle timer so the class survives continuous scrolling
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        // Drop the scrolling class once scrolling stops
        document.body.classList.remove('scrolling');
      }, 800);
    };
    // Listen for scroll events passively to drive the trail effects
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      // Detach the listener so unmounted shells stop receiving events
      window.removeEventListener('scroll', onScroll);
      if (timerRef.current !== null) {
        // Cancel the pending hide so cleanup is deterministic
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);
}

/**
 * Minimal chrome around routed pages: sticky logo header, cursor
 * trail, and the scroll smoke effect. Footer content lives with each
 * page so the landing keeps its full branded footer.
 *
 * @param props - Shell props.
 * @param props.children - The routed page content.
 * @returns The application shell markup.
 */
export function AppShell({ children }: { children: ReactNode }) {
  // Wire up the scroll-driven smoke trail
  useScrollTrail();

  return (
    <div className="min-h-screen text-white font-body flex flex-col">
      {/* Global cursor trail layer */}
      <CursorTrail />

      <header
        className="fixed top-0 left-0 right-0 z-40 px-6 py-4 flex items-center justify-between
                        bg-surface border-b border-white/10"
      >
        <Link to="/" className="flex items-center gap-3">
          <img src={logoUrl} alt="MangaVerse logo" className="w-9 h-9 rounded-lg logo-glow" />
          <span className="font-heading text-lg heading-crimson">
            Manga<span className="text-brand-gradient">Verse</span>
          </span>
        </Link>
        <Link
          to="/studio"
          className="text-xs uppercase tracking-[0.25em] text-secondary hover:opacity-70
                   transition-opacity hidden sm:block"
        >
          Open Studio →
        </Link>
      </header>

      <main className="flex-1 pt-16">{children}</main>
    </div>
  );
}
