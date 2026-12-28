import { useEffect, useRef } from 'react';

/* ------------------------------------------------------------------ */
/* Cursor trail — purple smoke puffs + lightning following the pointer */
/* ------------------------------------------------------------------ */
/**
 * Renders the cursor-following smoke puffs and lightning bolt layer.
 *
 * @returns The invisible overlay that hosts the trail elements.
 */
export function CursorTrail() {
  const layerRef = useRef<HTMLDivElement>(null);
  const last = useRef<{ x: number; y: number; t: number }>({ x: 0, y: 0, t: 0 });

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;

    let frame = 0;
    /**
     * Throttles pointer movement and schedules smoke/lightning spawns.
     *
     * @param mouseEvent - Latest mouse movement event.
     */
    const onMove = (mouseEvent: MouseEvent) => {
      // Read the timestamp used to throttle spawn frequency
      const now = performance.now();
      const prev = last.current;
      // throttle: spawn at most every ~28ms and only when moved enough
      const dist = Math.hypot(mouseEvent.clientX - prev.x, mouseEvent.clientY - prev.y);
      if (now - prev.t < 28 || dist < 6) return;
      last.current = { x: mouseEvent.clientX, y: mouseEvent.clientY, t: now };
      // Drop the pending frame so only the latest pointer position spawns
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => spawn(mouseEvent.clientX, mouseEvent.clientY));
    };

    /**
     * Spawns a smoke puff and, more often than not, a lightning bolt at the pointer.
     *
     * @param posX - Viewport x coordinate of the pointer.
     * @param posY - Viewport y coordinate of the pointer.
     */
    const spawn = (posX: number, posY: number) => {
      // smoke puff
      const puff = document.createElement('span');
      puff.className = 'cursor-puff';
      puff.style.left = `${posX}px`;
      puff.style.top = `${posY}px`;
      const puffSize = 14 + Math.random() * 22;
      puff.style.width = `${puffSize}px`;
      puff.style.height = `${puffSize}px`;
      // Attach the puff to the cursor trail layer
      layer.appendChild(puff);
      // Remove the puff once its fade-out animation finishes
      puff.addEventListener('animationend', () => puff.remove());

      // occasional lightning bolt
      if (Math.random() < 0.45) {
        // Create the lightning bolt element
        const bolt = document.createElement('span');
        bolt.className = 'cursor-bolt';
        bolt.style.left = `${posX}px`;
        bolt.style.top = `${posY}px`;
        const boltHeight = 18 + Math.random() * 26;
        bolt.style.height = `${boltHeight}px`;
        bolt.style.setProperty('--r', `${-25 + Math.random() * 50}deg`);
        // Attach the bolt to the cursor trail layer
        layer.appendChild(bolt);
        // Remove the bolt once its flash animation finishes
        bolt.addEventListener('animationend', () => bolt.remove());
      }
    };

    // Start tracking pointer movement to drive the trail
    window.addEventListener('mousemove', onMove);
    return () => {
      // Stop tracking pointer movement on unmount
      window.removeEventListener('mousemove', onMove);
      // Cancel any animation frame still in flight
      cancelAnimationFrame(frame);
    };
  }, []);

  return <div ref={layerRef} className="cursor-trail-layer" aria-hidden />;
}

/* ------------------------------------------------------------------ */
/* Ambient glow — fixed orbs + parallax manga panels                   */
/* ------------------------------------------------------------------ */
/**
 * Fixed decorative layer: crimson/electric glow orbs and drifting
 * parallax manga panels behind the page content.
 *
 * @returns The ambient decoration markup.
 */
export function AmbientGlow() {
  return (
    <>
      {/* Subtle crimson red and electric blue glow effects */}
      <div className="fixed top-0 left-0 w-64 h-64 bg-red-600/10 rounded-full blur-[80px] animate-crimson-glow pointer-events-none" />
      <div className="fixed bottom-0 right-0 w-64 h-64 bg-cyan-500/10 rounded-full blur-[80px] animate-electric-blue-glow pointer-events-none" />

      {/* Parallax manga panels */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="parallax-panel" />
        <div className="parallax-panel" />
        <div className="parallax-panel" />
        <div className="parallax-panel" />
      </div>

      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-[128px]" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-secondary/20 rounded-full blur-[128px]" />
      </div>
    </>
  );
}
