import { motion } from 'framer-motion';
import { Brush, LayoutGrid, Play, Sparkles } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { useSessionStore } from '../stores/session';
import { useStudioStore } from '../stores/studio';

/** A studio tool entry: rail button metadata plus its empty-state copy. */
interface Tool {
  /** Stable identifier stored in the studio store. */
  id: 'prompt' | 'brush' | 'panels' | 'animate';
  /** Rail button label. */
  label: string;
  /** Lucide icon rendered in the rail. */
  icon: LucideIcon;
  /** Headline shown on the stage while this tool is active. */
  headline: string;
  /** Supporting copy shown under the headline. */
  body: string;
}

/** Tools offered by the studio rail, in display order. */
const TOOLS: Tool[] = [
  {
    id: 'prompt',
    label: 'Prompt',
    icon: Sparkles,
    headline: 'Describe a character',
    body: 'Type a vision — the studio drafts panels from your words and evolves with every take.',
  },
  {
    id: 'brush',
    label: 'Brush',
    icon: Brush,
    headline: 'Ink the details',
    body: 'Refine line work directly on the canvas; every stroke teaches the studio your style.',
  },
  {
    id: 'panels',
    label: 'Panels',
    icon: LayoutGrid,
    headline: 'Compose the page',
    body: 'Drag panels into a flow. Pacing, gutters, and rhythm snap into a readable page.',
  },
  {
    id: 'animate',
    label: 'Animate',
    icon: Play,
    headline: 'Bring it alive',
    body: 'One tap adds camera-pan, sound, and motion — a page becomes a scene.',
  },
];

/**
 * The studio workspace: a tool rail, an evolving stage, and a live
 * evolution counter demonstrating the P0 client state layer.
 *
 * @returns The studio page.
 */
export function StudioPage() {
  const activeTool = useStudioStore((state) => state.activeTool);
  const evolutionCycles = useStudioStore((state) => state.evolutionCycles);
  const setActiveTool = useStudioStore((state) => state.setActiveTool);
  const recordEvolution = useStudioStore((state) => state.recordEvolution);
  const user = useSessionStore((state) => state.user);
  const tool = TOOLS.find((entry) => entry.id === activeTool) ?? TOOLS[0]!;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Workspace header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-heading text-3xl heading-crimson">Studio</h1>
          <p className="text-gray-400 text-sm mt-1">The manga art studio — evolving as you work.</p>
        </div>
        <span className="px-3 py-1 rounded-full bg-secondary/10 border border-secondary/30 text-secondary text-xs font-heading">
          P0 · Alpha
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr_auto] gap-6">
        {/* Tool rail */}
        <nav className="flex lg:flex-col gap-2 p-2 rounded-2xl bg-surface border border-white/5">
          {TOOLS.map((entry) => {
            const Icon = entry.icon;
            const isActive = entry.id === activeTool;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => setActiveTool(entry.id)}
                className={`flex items-center gap-2 px-4 py-3 rounded-xl text-sm transition-colors ${
                  isActive
                    ? 'bg-secondary/15 text-secondary border border-secondary/30'
                    : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon size={16} />
                <span className="hidden sm:inline">{entry.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Stage — swaps content as the active tool changes */}
        <section className="min-h-[420px] rounded-2xl bg-surface border border-white/5 p-8 flex flex-col items-center justify-center text-center relative overflow-hidden">
          {/* Manga-style panel grid decoration */}
          <div className="absolute inset-0 opacity-[0.04] grid grid-cols-3 grid-rows-3 gap-3 p-6 pointer-events-none">
            {Array.from({ length: 9 }, (_slot, index) => (
              <div key={index} className="border border-white rounded-sm" />
            ))}
          </div>

          <motion.div
            key={tool.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="relative z-10 max-w-md"
          >
            <tool.icon size={36} className="text-secondary mx-auto mb-4" />
            <h2 className="font-heading text-2xl mb-2">{tool.headline}</h2>
            <p className="text-gray-400 text-sm leading-relaxed">{tool.body}</p>
          </motion.div>
        </section>

        {/* Evolution panel */}
        <aside className="w-full lg:w-64 p-5 rounded-2xl bg-surface border border-white/5 h-fit">
          <h3 className="font-heading text-sm uppercase tracking-widest text-gray-400 mb-4">
            Studio Evolution
          </h3>
          <p className="font-heading text-4xl text-secondary mb-1">{evolutionCycles}</p>
          <p className="text-gray-500 text-xs mb-4">cycles recorded this session</p>
          <button
            type="button"
            onClick={() => recordEvolution()}
            className="w-full px-4 py-2.5 rounded-xl bg-primary/20 border border-primary/40 text-primary
                     hover:bg-primary/30 transition-colors text-sm font-semibold"
          >
            Record evolution cycle
          </button>
          <p className="text-gray-600 text-[11px] mt-3 leading-relaxed">
            Every cycle signals feedback the studio will learn from as the workspace grows.
          </p>

          <div className="mt-6 pt-4 border-t border-white/10">
            <p className="text-[11px] uppercase tracking-[0.2em] text-gray-500 mb-2">Identity</p>
            {user ? (
              <>
                <p className="text-sm text-white">{user.displayName}</p>
                <p className="text-xs text-gray-500 break-all">{user.email}</p>
              </>
            ) : (
              <p className="text-xs text-gray-500">
                Sign in to bind creations to your studio identity (P0 API connected).
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
