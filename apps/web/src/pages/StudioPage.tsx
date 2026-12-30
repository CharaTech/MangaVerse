import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';

import { useProjectsStore } from '../stores/projects';
import { useSessionStore } from '../stores/session';
import { useStudioStore } from '../stores/studio';

const PANEL_TEMPLATES: Array<{
  label: string;
  panels: Array<{ x: number; y: number; width: number; height: number }>;
}> = [
  { label: '1 panel', panels: [{ x: 2, y: 2, width: 96, height: 96 }] },
  {
    label: '2 vert',
    panels: [
      { x: 2, y: 2, width: 96, height: 47 },
      { x: 2, y: 51, width: 96, height: 47 },
    ],
  },
  {
    label: '2 horiz',
    panels: [
      { x: 2, y: 2, width: 47, height: 96 },
      { x: 51, y: 2, width: 47, height: 96 },
    ],
  },
  {
    label: '4 grid',
    panels: [
      { x: 2, y: 2, width: 47, height: 47 },
      { x: 51, y: 2, width: 47, height: 47 },
      { x: 2, y: 51, width: 47, height: 47 },
      { x: 51, y: 51, width: 47, height: 47 },
    ],
  },
];

/**
 * Studio page: real manga creation workspace.
 *
 * @returns The studio page element.
 */
export function StudioPage(): ReactElement {
  const token = useSessionStore((state) => state.token);
  const user = useSessionStore((state) => state.user);
  const recordEvolution = useStudioStore((state) => state.recordEvolution);
  const evolutionCount = useStudioStore((state) => state.evolutionCycles);

  const projects = useProjectsStore((state) => state.projects);
  const activeProjectId = useProjectsStore((state) => state.activeProjectId);
  const signals = useProjectsStore((state) => state.signals);
  const pages = useProjectsStore((state) => state.pages);
  const activePageId = useProjectsStore((state) => state.activePageId);
  const panels = useProjectsStore((state) => state.panels);
  const loadProjects = useProjectsStore((state) => state.load);
  const createProject = useProjectsStore((state) => state.createProject);
  const selectProject = useProjectsStore((state) => state.selectProject);
  const recordSignal = useProjectsStore((state) => state.recordSignal);
  const hashProvenance = useProjectsStore((state) => state.hashProvenance);
  const createPage = useProjectsStore((state) => state.createPage);
  const selectPage = useProjectsStore((state) => state.selectPage);
  const createPanel = useProjectsStore((state) => state.createPanel);
  const updatePanel = useProjectsStore((state) => state.updatePanel);
  const deletePanel = useProjectsStore((state) => state.deletePanel);
  const clearProjects = useProjectsStore((state) => state.clear);

  const [title, setTitle] = useState('');
  const [pageTitle, setPageTitle] = useState('');
  const [selectedPanelId, setSelectedPanelId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const [dialogue, setDialogue] = useState('');
  const [zoom, setZoom] = useState(100);

  useEffect(() => {
    if (token) {
      // Load projects for the signed-in user
      void loadProjects(token);
      return;
    }
    // Clear local state when signed out
    clearProjects();
  }, [token, loadProjects, clearProjects]);

  const activeProject = projects.find((project) => project.id === activeProjectId) ?? null;
  const selectedPanel = panels.find((panel) => panel.id === selectedPanelId) ?? null;

  useEffect(() => {
    // Sync editor fields when selected panel changes
    setPrompt(selectedPanel?.prompt ?? '');
    // Sync dialogue field
    setDialogue(selectedPanel?.dialogue ?? '');
  }, [selectedPanel?.id]);

  /**
   * Creates a project.
   *
   * @returns Promise resolved when complete.
   */
  const handleCreateProject = async (): Promise<void> => {
    if (!token || !title.trim()) {
      return;
    }
    // Create a real project
    await createProject(token, { title: title.trim(), premise: '', style: 'ink' });
    // Clear title field
    setTitle('');
  };

  /**
   * Creates a page.
   *
   * @returns Promise resolved when complete.
   */
  const handleCreatePage = async (): Promise<void> => {
    if (!token || !activeProjectId) {
      return;
    }
    const name = pageTitle.trim() || `Page ${pages.length + 1}`;
    // Create a new page
    await createPage(token, name);
    // Clear page title field
    setPageTitle('');
  };

  /**
   * Adds a panel.
   *
   * @returns Promise resolved when complete.
   */
  const handleAddPanel = async (): Promise<void> => {
    if (!token || !activePageId) {
      return;
    }
    // Create a default panel
    await createPanel(token, { prompt: 'New panel', dialogue: '' });
    // Record evolution
    recordEvolution();
    // Persist signal
    await recordSignal(token, { kind: 'panel', note: 'Added panel' });
  };

  /**
   * Applies a panel template.
   *
   * @param template - Template to apply.
   * @returns Promise resolved when complete.
   */
  const handleApplyTemplate = async (template: (typeof PANEL_TEMPLATES)[number]): Promise<void> => {
    if (!token || !activePageId) {
      return;
    }
    for (const panel of panels) {
      // Delete existing panel
      await deletePanel(token, panel.id);
    }
    for (const slot of template.panels) {
      // Create panel for each template slot
      await createPanel(token, { prompt: 'Panel', dialogue: '', ...slot });
    }
    // Record evolution
    recordEvolution();
    // Persist signal
    await recordSignal(token, { kind: 'layout', note: `Applied ${template.label} template` });
    // Reload page
    await selectPage(token, activePageId);
  };

  /**
   * Saves selected panel.
   *
   * @returns Promise resolved when complete.
   */
  const handleSavePanel = async (): Promise<void> => {
    if (!token || !selectedPanelId) {
      return;
    }
    // Save panel prompt/dialogue
    await updatePanel(token, selectedPanelId, { prompt, dialogue });
    // Record evolution
    recordEvolution();
    // Persist signal
    await recordSignal(token, { kind: 'edit', note: 'Edited panel' });
  };

  /**
   * Deletes selected panel.
   *
   * @returns Promise resolved when complete.
   */
  const handleDeletePanel = async (): Promise<void> => {
    if (!token || !selectedPanelId) {
      return;
    }
    // Delete selected panel
    await deletePanel(token, selectedPanelId);
    // Update selection
    setSelectedPanelId(null);
    // Record evolution
    recordEvolution();
    // Persist signal
    await recordSignal(token, { kind: 'panel', note: 'Deleted panel' });
  };

  return (
    <main className="min-h-[calc(100vh-140px)] px-4 py-6">
      <div className="max-w-[1600px] mx-auto grid lg:grid-cols-[280px_1fr_320px] gap-4">
        <aside className="bg-brand-surface border border-white/10 rounded-xl p-4 space-y-4">
          <div>
            <p className="text-xs text-primary tracking-[0.2em] uppercase">Projects</p>
            <p className="text-xs text-gray-500 mt-1">
              {user ? user.displayName : 'Sign in to save work'}
            </p>
          </div>
          <div className="flex gap-2">
            <input
              value={title}
              onChange={(event) => {
                // Update title
                setTitle(event.target.value);
              }}
              placeholder="New project title"
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-black/20 border border-white/10 text-sm"
            />
            <button
              type="button"
              onClick={() => {
                // Create a new project
                void handleCreateProject();
              }}
              disabled={!token}
              className="px-3 py-2 rounded-lg bg-primary/20 text-primary text-sm disabled:opacity-40"
            >
              Add
            </button>
          </div>
          <div className="space-y-2 max-h-48 overflow-auto">
            {projects.map((project) => (
              <button
                key={project.id}
                type="button"
                onClick={() => {
                  if (token) {
                    // Select a project
                    void selectProject(token, project.id);
                  }
                }}
                className={`w-full text-left px-3 py-2 rounded-lg border text-sm ${activeProjectId === project.id ? 'border-primary/40 bg-primary/10 text-white' : 'border-white/10 text-gray-300'}`}
              >
                {project.title}
              </button>
            ))}
            {projects.length === 0 && <p className="text-xs text-gray-500">No projects yet.</p>}
          </div>

          <div className="border-t border-white/10 pt-4">
            <p className="text-xs text-secondary tracking-[0.2em] uppercase mb-2">Pages</p>
            <div className="flex gap-2 mb-2">
              <input
                value={pageTitle}
                onChange={(event) => {
                  // Update page title
                  setPageTitle(event.target.value);
                }}
                placeholder="Page title"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-black/20 border border-white/10 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  // Create a new page
                  void handleCreatePage();
                }}
                disabled={!token || !activeProjectId}
                className="px-3 py-2 rounded-lg bg-secondary/20 text-secondary text-sm disabled:opacity-40"
              >
                +
              </button>
            </div>
            <div className="space-y-2 max-h-48 overflow-auto">
              {pages.map((page) => (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => {
                    if (token) {
                      // Select a page
                      void selectPage(token, page.id);
                      // Clear panel selection
                      setSelectedPanelId(null);
                    }
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-sm ${activePageId === page.id ? 'border-secondary/40 bg-secondary/10 text-white' : 'border-white/10 text-gray-300'}`}
                >
                  {page.pageIndex + 1}. {page.title}
                </button>
              ))}
              {activeProjectId && pages.length === 0 && (
                <p className="text-xs text-gray-500">No pages yet.</p>
              )}
            </div>
          </div>
        </aside>

        <section className="bg-brand-surface border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-xs text-gray-500">Manga Canvas</p>
              <h1 className="font-display text-xl font-bold">
                {activeProject?.title ?? 'Select or create a project'}
              </h1>
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <span>Zoom</span>
              <input
                type="range"
                min={50}
                max={140}
                value={zoom}
                onChange={(event) => {
                  // Update zoom
                  setZoom(Number(event.target.value));
                }}
              />
              <span>{zoom}%</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-4">
            <button
              type="button"
              onClick={() => {
                // Add panel
                void handleAddPanel();
              }}
              disabled={!token || !activePageId}
              className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm disabled:opacity-40"
            >
              Add panel
            </button>
            {PANEL_TEMPLATES.map((template) => (
              <button
                key={template.label}
                type="button"
                onClick={() => {
                  // Apply template
                  void handleApplyTemplate(template);
                }}
                disabled={!token || !activePageId}
                className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-xs text-gray-300 disabled:opacity-40"
              >
                {template.label}
              </button>
            ))}
          </div>

          <div className="overflow-auto rounded-xl bg-black/20 border border-white/10 p-4 flex justify-center">
            <div
              className="relative bg-[#f7f2e8] text-black rounded-sm shadow-2xl"
              style={{ width: `${(720 * zoom) / 100}px`, height: `${(1020 * zoom) / 100}px` }}
            >
              {panels.map((panel) => (
                <button
                  key={panel.id}
                  type="button"
                  onClick={() => {
                    // Select panel
                    setSelectedPanelId(panel.id);
                  }}
                  className={`absolute border-2 ${selectedPanelId === panel.id ? 'border-primary bg-primary/10' : 'border-black bg-white/60'} rounded-sm p-2 text-left overflow-hidden`}
                  style={{
                    left: `${panel.x}%`,
                    top: `${panel.y}%`,
                    width: `${panel.width}%`,
                    height: `${panel.height}%`,
                  }}
                >
                  <p className="text-[10px] font-bold uppercase tracking-wide text-gray-700">
                    Panel {panel.order + 1}
                  </p>
                  <p className="text-[11px] mt-1 line-clamp-3 text-gray-800">
                    {panel.prompt || 'Empty panel'}
                  </p>
                  {panel.dialogue && (
                    <p className="text-[10px] mt-2 italic text-gray-600 line-clamp-2">
                      “{panel.dialogue}”
                    </p>
                  )}
                </button>
              ))}
              {activePageId && panels.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center text-gray-500 text-sm">
                  Add a panel or choose a template
                </div>
              )}
              {!activePageId && (
                <div className="absolute inset-0 flex items-center justify-center text-gray-500 text-sm">
                  Create/select a page to start drawing your story
                </div>
              )}
            </div>
          </div>
        </section>

        <aside className="bg-brand-surface border border-white/10 rounded-xl p-4 space-y-4">
          <div>
            <p className="text-xs text-primary tracking-[0.2em] uppercase">Panel Editor</p>
            <p className="text-xs text-gray-500 mt-1">Prompt, dialogue, and layout.</p>
          </div>
          {selectedPanel ? (
            <>
              <label className="block">
                <span className="text-xs text-gray-400">Prompt / scene</span>
                <textarea
                  value={prompt}
                  onChange={(event) => {
                    // Update prompt
                    setPrompt(event.target.value);
                  }}
                  className="mt-1 w-full px-3 py-2 rounded-lg bg-black/20 border border-white/10 text-sm min-h-24"
                />
              </label>
              <label className="block">
                <span className="text-xs text-gray-400">Dialogue</span>
                <textarea
                  value={dialogue}
                  onChange={(event) => {
                    // Update dialogue
                    setDialogue(event.target.value);
                  }}
                  className="mt-1 w-full px-3 py-2 rounded-lg bg-black/20 border border-white/10 text-sm min-h-20"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    // Save panel
                    void handleSavePanel();
                  }}
                  className="flex-1 px-3 py-2 rounded-lg bg-primary/20 text-primary text-sm"
                >
                  Save panel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    // Delete panel
                    void handleDeletePanel();
                  }}
                  className="px-3 py-2 rounded-lg bg-red-500/10 text-red-300 text-sm"
                >
                  Delete
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-gray-500">Select a panel on the canvas to edit it.</p>
          )}

          <div className="border-t border-white/10 pt-4 space-y-2">
            <p className="text-xs text-secondary tracking-[0.2em] uppercase">Studio Status</p>
            <p className="text-xs text-gray-400">
              Evolution signals: <span className="text-white">{signals.length}</span> (session +
              {evolutionCount})
            </p>
            <p className="text-xs text-gray-400">
              Provenance:{' '}
              <span className="text-secondary">{activeProject?.provenanceStatus ?? 'local'}</span>
            </p>
            {activeProject?.contentHash && (
              <p className="text-[10px] text-gray-600 break-all">{activeProject.contentHash}</p>
            )}
            <button
              type="button"
              onClick={() => {
                if (token) {
                  // Hash provenance locally
                  void hashProvenance(token);
                }
              }}
              disabled={!token || !activeProjectId}
              className="w-full px-3 py-2 rounded-lg border border-white/10 text-xs text-gray-300 disabled:opacity-40"
            >
              Hash provenance (local)
            </button>
          </div>

          <div className="border-t border-white/10 pt-4">
            <p className="text-xs text-gray-500">
              Manga workflow: projects, pages, panel layout templates, prompt/dialogue editing, and
              evolution tracking. AI/blockchain actions remain adapter-backed.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
