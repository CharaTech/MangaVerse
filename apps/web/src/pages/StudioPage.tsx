import { motion } from 'framer-motion';
import { Brush, LayoutGrid, Play, Sparkles } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';

import { useProjectsStore } from '../stores/projects';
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
  const token = useSessionStore((state) => state.token);
  const projects = useProjectsStore((state) => state.projects);
  const activeProjectId = useProjectsStore((state) => state.activeProjectId);
  const signals = useProjectsStore((state) => state.signals);
  const loadProjects = useProjectsStore((state) => state.load);
  const createProject = useProjectsStore((state) => state.createProject);
  const selectProject = useProjectsStore((state) => state.selectProject);
  const recordSignal = useProjectsStore((state) => state.recordSignal);
  const hashProvenance = useProjectsStore((state) => state.hashProvenance);
  const clearProjects = useProjectsStore((state) => state.clear);
  const [title, setTitle] = useState('');
  const tool = TOOLS.find((entry) => entry.id === activeTool) ?? TOOLS[0]!;

  useEffect(() => {
    if (token) {
      // Load the creator's projects when a session is available
      void loadProjects(token);
    } else {
      // Clear project state when signed out
      clearProjects();
    }
  }, [token, loadProjects, clearProjects]);

  /**
   * Creates a new project from the inline form.
   *
   * @param event - Form submit event.
   */
  const handleCreateProject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || !title.trim()) {
      return;
    }
    try {
      // Create the project through the API
      await createProject(token, { title: title.trim(), premise: '', style: 'ink' });
      setTitle('');
    } catch {
      // Keep the form state so the user can retry
      return;
    }
  };

  /**
   * Records a local evolution cycle and persists it as a signal when possible.
   */
  const handleRecordEvolution = async () => {
    // Record the local evolution cycle in the studio store
    recordEvolution();
    if (token && activeProjectId) {
      // Persist the evolution signal to the active project
      await recordSignal(token, { kind: activeTool, note: `Evolution via ${activeTool}` });
    }
  };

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
            onClick={() => {
              // Record the evolution cycle (local + API signal when possible)
              void handleRecordEvolution();
            }}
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

          <div className="mt-6 pt-4 border-t border-white/10">
            <p className="text-[11px] uppercase tracking-[0.2em] text-gray-500 mb-2">Project</p>
            {user && token ? (
              <>
                <form onSubmit={handleCreateProject} className="flex gap-2 mb-3">
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="New project title"
                    className="min-w-0 flex-1 px-3 py-2 rounded-lg bg-background border border-white/10 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-lg bg-secondary/15 border border-secondary/30 text-secondary text-xs"
                  >
                    Add
                  </button>
                </form>
                <div className="space-y-2 max-h-40 overflow-auto">
                  {projects.map((project) => (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => {
                        // Select this project and load its evolution signals
                        void selectProject(token, project.id);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs border ${
                        project.id === activeProjectId
                          ? 'bg-secondary/10 border-secondary/30 text-secondary'
                          : 'border-white/10 text-gray-400 hover:text-white'
                      }`}
                    >
                      {project.title}
                    </button>
                  ))}
                  {projects.length === 0 && (
                    <p className="text-xs text-gray-600">No projects yet.</p>
                  )}
                </div>
                {activeProjectId && (
                  <div className="mt-3 space-y-2">
                    <p className="text-[11px] text-gray-500">
                      {signals.length} evolution signal{signals.length === 1 ? '' : 's'} saved
                    </p>
                    {(() => {
                      const active = projects.find((project) => project.id === activeProjectId);
                      const status = active?.provenanceStatus ?? 'local';
                      return (
                        <div className="text-[11px] text-gray-500">
                          <p>
                            Provenance: <span className="text-secondary">{status}</span>
                          </p>
                          {active?.contentHash && (
                            <p className="break-all text-[10px] text-gray-600 mt-1">
                              {active.contentHash.slice(0, 16)}…
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              // Hash provenance locally (no chain write)
                              if (token) {
                                void hashProvenance(token);
                              }
                            }}
                            className="mt-2 w-full px-3 py-2 rounded-lg border border-white/10 text-xs text-gray-300 hover:text-white"
                          >
                            Hash provenance (local)
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-gray-500">Sign in to create a project.</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
