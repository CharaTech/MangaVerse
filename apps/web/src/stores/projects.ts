import { create } from 'zustand';

import { apiRequest } from '../lib/api';

/** A studio project as returned by the API. */
export interface StudioProject {
  /** Stable unique identifier. */
  id: string;
  /** Owner user id. */
  ownerId: string;
  /** Project title. */
  title: string;
  /** Short premise or prompt. */
  premise: string;
  /** Visual/style direction. */
  style: string;
  /** Content hash for provenance, when computed. */
  contentHash?: string | null;
  /** Provenance lifecycle status. */
  provenanceStatus?: 'local' | 'hashed' | 'anchored' | 'minted';
  /** ISO creation timestamp. */
  createdAt: string;
  /** ISO last-update timestamp. */
  updatedAt: string;
}

/** An evolution signal as returned by the API. */
export interface EvolutionSignal {
  /** Stable unique identifier. */
  id: string;
  /** Project id. */
  projectId: string;
  /** Signal kind. */
  kind: string;
  /** Human-readable note. */
  note: string;
  /** ISO creation timestamp. */
  createdAt: string;
}

/** A manga page. */
export interface StudioPage {
  /** Page id. */
  id: string;
  /** Project id. */
  projectId: string;
  /** Page index. */
  pageIndex: number;
  /** Page title. */
  title: string;
  /** ISO creation timestamp. */
  createdAt: string;
}

/** A manga panel. */
export interface StudioPanel {
  /** Panel id. */
  id: string;
  /** Page id. */
  pageId: string;
  /** Order. */
  order: number;
  /** X position. */
  x: number;
  /** Y position. */
  y: number;
  /** Width. */
  width: number;
  /** Height. */
  height: number;
  /** Prompt. */
  prompt: string;
  /** Dialogue. */
  dialogue: string;
  /** ISO creation timestamp. */
  createdAt: string;
}

/** Project store shape. */
interface ProjectsState {
  /** Loaded projects for the signed-in user. */
  projects: StudioProject[];
  /** Currently active project id. */
  activeProjectId: string | null;
  /** Evolution signals for the active project. */
  signals: EvolutionSignal[];
  /** Pages for the active project. */
  pages: StudioPage[];
  /** Active page id. */
  activePageId: string | null;
  /** Panels for the active page. */
  panels: StudioPanel[];
  /** Loading flag. */
  loading: boolean;
  /**
   * Loads projects from the API.
   *
   * @param token - Access token.
   */
  load: (token: string) => Promise<void>;
  /**
   * Creates a project.
   *
   * @param token - Access token.
   * @param input - Project fields.
   * @param input.title - Title.
   * @param input.premise - Premise.
   * @param input.style - Style.
   */
  createProject: (
    token: string,
    input: { title: string; premise: string; style: string }
  ) => Promise<void>;
  /**
   * Selects a project and loads its detail.
   *
   * @param token - Access token.
   * @param projectId - Project id.
   */
  selectProject: (token: string, projectId: string) => Promise<void>;
  /**
   * Records an evolution signal.
   *
   * @param token - Access token.
   * @param input - Signal fields.
   * @param input.kind - Kind.
   * @param input.note - Note.
   */
  recordSignal: (token: string, input: { kind: string; note: string }) => Promise<void>;
  /**
   * Hashes provenance locally.
   *
   * @param token - Access token.
   */
  hashProvenance: (token: string) => Promise<void>;
  /**
   * Creates a page.
   *
   * @param token - Access token.
   * @param title - Page title.
   */
  createPage: (token: string, title: string) => Promise<void>;
  /**
   * Selects a page and loads panels.
   *
   * @param token - Access token.
   * @param pageId - Page id.
   */
  selectPage: (token: string, pageId: string) => Promise<void>;
  /**
   * Creates a panel on the active page.
   *
   * @param token - Access token.
   * @param input - Panel fields.
   * @param input.prompt - Prompt.
   * @param input.dialogue - Dialogue.
   * @param input.x
   * @param input.y
   * @param input.width
   * @param input.height
   */
  createPanel: (
    token: string,
    input: {
      prompt: string;
      dialogue: string;
      x?: number;
      y?: number;
      width?: number;
      height?: number;
    }
  ) => Promise<void>;
  /**
   * Updates a panel.
   *
   * @param token - Access token.
   * @param panelId - Panel id.
   * @param input - Fields.
   * @param input.prompt - Prompt.
   * @param input.dialogue - Dialogue.
   */
  updatePanel: (
    token: string,
    panelId: string,
    input: { prompt?: string; dialogue?: string }
  ) => Promise<void>;
  /**
   * Deletes a panel.
   *
   * @param token - Access token.
   * @param panelId - Panel id.
   */
  deletePanel: (token: string, panelId: string) => Promise<void>;
  /** Clears local state. */
  clear: () => void;
}

/** Zustand store for studio projects and manga core. */
export const useProjectsStore = create<ProjectsState>((set, get) => ({
  projects: [],
  activeProjectId: null,
  signals: [],
  pages: [],
  activePageId: null,
  panels: [],
  loading: false,

  load: async (token) => {
    // Update local state
    set({ loading: true });
    try {
      // Fetch the user's projects
      const response = await apiRequest<{ projects: StudioProject[] }>('/api/v1.0/projects', {
        headers: { authorization: `Bearer ${token}` },
      });
      const activeProjectId = get().activeProjectId ?? response.projects[0]?.id ?? null;
      // Update local state
      set({ projects: response.projects, activeProjectId, loading: false });
      if (activeProjectId) {
        // Load active project detail
        await get().selectProject(token, activeProjectId);
      }
    } catch {
      // Update local state
      set({ loading: false });
    }
  },

  createProject: async (token, input) => {
    // Create the project through the API
    const response = await apiRequest<{ project: StudioProject }>('/api/v1.0/projects', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify(input),
    });
    // Prepend the created project and make it active
    set((state) => ({
      projects: [response.project, ...state.projects],
      activeProjectId: response.project.id,
      signals: [],
      pages: [],
      activePageId: null,
      panels: [],
    }));
  },

  selectProject: async (token, projectId) => {
    // Update local state
    set({ activeProjectId: projectId, signals: [], pages: [], activePageId: null, panels: [] });
    try {
      // Fetch project detail including evolution signals
      const response = await apiRequest<{ project: StudioProject; signals: EvolutionSignal[] }>(
        `/api/v1.0/projects/${projectId}`,
        { headers: { authorization: `Bearer ${token}` } }
      );
      // Fetch pages
      const pagesRes = await apiRequest<{ pages: StudioPage[] }>(
        `/api/v1.0/projects/${projectId}/pages`,
        {
          headers: { authorization: `Bearer ${token}` },
        }
      );
      const activePageId = pagesRes.pages[0]?.id ?? null;
      // Update local state
      set((state) => ({
        signals: response.signals,
        projects: state.projects.map((project) =>
          project.id === response.project.id ? response.project : project
        ),
        pages: pagesRes.pages,
        activePageId,
        panels: [],
      }));
      if (activePageId) {
        // Load panels for first page
        await get().selectPage(token, activePageId);
      }
    } catch {
      // Update local state
      set({ signals: [] });
    }
  },

  recordSignal: async (token, input) => {
    const projectId = get().activeProjectId;
    if (!projectId) {
      return;
    }
    try {
      // Record the evolution signal through the API
      const response = await apiRequest<{ signal: EvolutionSignal }>(
        `/api/v1.0/projects/${projectId}/signals`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${token}` },
          body: JSON.stringify(input),
        }
      );
      // Prepend the new signal to local state
      set((state) => ({ signals: [response.signal, ...state.signals] }));
    } catch {
      return;
    }
  },

  hashProvenance: async (token) => {
    const projectId = get().activeProjectId;
    if (!projectId) {
      return;
    }
    try {
      // Hash provenance locally through the API (no chain write)
      const response = await apiRequest<{ project: StudioProject }>(
        `/api/v1.0/projects/${projectId}/provenance/hash`,
        { method: 'POST', headers: { authorization: `Bearer ${token}` } }
      );
      // Update the active project in local state
      set((state) => ({
        projects: state.projects.map((project) =>
          project.id === response.project.id ? response.project : project
        ),
      }));
    } catch {
      return;
    }
  },

  createPage: async (token, title) => {
    const projectId = get().activeProjectId;
    if (!projectId) {
      return;
    }
    // Create page via API
    const response = await apiRequest<{ page: StudioPage }>(
      `/api/v1.0/projects/${projectId}/pages`,
      {
        method: 'POST',
        headers: { authorization: `Bearer ${token}` },
        body: JSON.stringify({ title }),
      }
    );
    // Update local state
    set((state) => ({
      pages: [...state.pages, response.page],
      activePageId: response.page.id,
      panels: [],
    }));
  },

  selectPage: async (token, pageId) => {
    const projectId = get().activeProjectId;
    if (!projectId) {
      return;
    }
    // Update local state
    set({ activePageId: pageId, panels: [] });
    // Fetch page and panels
    const response = await apiRequest<{ page: StudioPage; panels: StudioPanel[] }>(
      `/api/v1.0/projects/${projectId}/pages/${pageId}`,
      { headers: { authorization: `Bearer ${token}` } }
    );
    // Update local state
    set({ panels: response.panels });
  },

  createPanel: async (token, input) => {
    const projectId = get().activeProjectId;
    const pageId = get().activePageId;
    if (!projectId || !pageId) {
      return;
    }
    // Create panel via API
    const response = await apiRequest<{ panel: StudioPanel }>(
      `/api/v1.0/projects/${projectId}/pages/${pageId}/panels`,
      { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(input) }
    );
    // Update local state
    set((state) => ({ panels: [...state.panels, response.panel] }));
  },

  updatePanel: async (token, panelId, input) => {
    const projectId = get().activeProjectId;
    const pageId = get().activePageId;
    if (!projectId || !pageId) {
      return;
    }
    // Update panel via API
    const response = await apiRequest<{ panel: StudioPanel }>(
      `/api/v1.0/projects/${projectId}/pages/${pageId}/panels/${panelId}`,
      {
        method: 'PATCH',
        headers: { authorization: `Bearer ${token}` },
        body: JSON.stringify(input),
      }
    );
    // Update local state
    set((state) => ({
      panels: state.panels.map((panel) => (panel.id === panelId ? response.panel : panel)),
    }));
  },

  deletePanel: async (token, panelId) => {
    const projectId = get().activeProjectId;
    const pageId = get().activePageId;
    if (!projectId || !pageId) {
      return;
    }
    // Delete panel via API
    await apiRequest<{ deleted: boolean }>(
      `/api/v1.0/projects/${projectId}/pages/${pageId}/panels/${panelId}`,
      {
        method: 'DELETE',
        headers: { authorization: `Bearer ${token}` },
      }
    );
    // Update local state
    set((state) => ({ panels: state.panels.filter((panel) => panel.id !== panelId) }));
  },

  clear: () => {
    // Update local state
    set({
      projects: [],
      activeProjectId: null,
      signals: [],
      pages: [],
      activePageId: null,
      panels: [],
      loading: false,
    });
  },
}));
