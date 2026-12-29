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

/** Project store state and actions. */
interface ProjectsState {
  /** Loaded projects for the signed-in creator. */
  projects: StudioProject[];
  /** Currently active project id. */
  activeProjectId: string | null;
  /** Signals for the active project. */
  signals: EvolutionSignal[];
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
   * Selects an active project and loads its signals.
   *
   * @param token - Access token.
   * @param projectId - Project id.
   */
  selectProject: (token: string, projectId: string) => Promise<void>;
  /**
   * Records an evolution signal for the active project.
   *
   * @param token - Access token.
   * @param input - Signal fields.
   * @param input.kind - Signal kind.
   * @param input.note - Note.
   */
  recordSignal: (token: string, input: { kind: string; note: string }) => Promise<void>;
  /**
   * Hashes provenance for the active project (local, no chain write).
   *
   * @param token - Access token.
   */
  hashProvenance: (token: string) => Promise<void>;
  /** Clears local project state (on sign-out). */
  clear: () => void;
}

/**
 * Zustand store for studio projects and evolution signals.
 */
export const useProjectsStore = create<ProjectsState>((set, get) => ({
  projects: [],
  activeProjectId: null,
  signals: [],
  loading: false,

  load: async (token) => {
    // Mark projects as loading
    set({ loading: true });
    try {
      // Fetch the creator's projects from the API
      const response = await apiRequest<{ projects: StudioProject[] }>('/api/v1.0/projects', {
        headers: { authorization: `Bearer ${token}` },
      });
      // Publish the loaded projects
      set({ projects: response.projects, loading: false });
    } catch {
      // Stop loading on failure (keep existing state)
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
    // Prepend the new project and make it active
    set((state) => ({
      projects: [response.project, ...state.projects],
      activeProjectId: response.project.id,
      signals: [],
    }));
  },

  selectProject: async (token, projectId) => {
    // Set the active project immediately for responsive UI
    set({ activeProjectId: projectId, signals: [] });
    try {
      // Fetch project detail including evolution signals
      const response = await apiRequest<{ project: StudioProject; signals: EvolutionSignal[] }>(
        `/api/v1.0/projects/${projectId}`,
        { headers: { authorization: `Bearer ${token}` } }
      );
      // Publish the loaded signals and refresh project metadata
      set((state) => ({
        signals: response.signals,
        projects: state.projects.map((project) =>
          project.id === response.project.id ? response.project : project
        ),
      }));
    } catch {
      // Keep the selection but leave signals empty on failure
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
      // Ignore signal persistence failures; local evolution count still advanced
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
      // Ignore provenance failures in UI
      return;
    }
  },

  clear: () => {
    // Reset project state on sign-out
    set({ projects: [], activeProjectId: null, signals: [], loading: false });
  },
}));
