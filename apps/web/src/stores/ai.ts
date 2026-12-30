import { create } from 'zustand';

import { apiRequest } from '../lib/api';

/** AI job record. */
export interface AiJob {
  /** Job id. */
  id: string;
  /** Provider. */
  provider: 'fal' | 'replicate' | 'elevenlabs' | 'comfyui';
  /** Kind. */
  kind: 'image' | 'tts' | 'sfx' | 'video';
  /** Prompt. */
  prompt: string;
  /** Status. */
  status: 'queued' | 'running' | 'completed' | 'failed' | 'not_configured';
  /** Result URL. */
  resultUrl: string | null;
  /** Error. */
  error: string | null;
  /** Project id. */
  projectId: string | null;
  /** Page id. */
  pageId: string | null;
  /** Panel id. */
  panelId: string | null;
  /** Created at. */
  createdAt: string;
}

/** Create job input. */
export interface CreateAiJobInput {
  /** Provider. */
  provider: AiJob['provider'];
  /** Kind. */
  kind: AiJob['kind'];
  /** Prompt. */
  prompt: string;
  /** Project id. */
  projectId?: string;
  /** Page id. */
  pageId?: string;
  /** Panel id. */
  panelId?: string;
}

/** AI store state. */
interface AiState {
  /** Jobs. */
  jobs: AiJob[];
  /** Loading flag. */
  loading: boolean;
  /**
   * Loads jobs.
   * @param token
   */
  load: (token: string | null) => Promise<void>;
  /**
   * Creates a job.
   * @param token
   * @param input
   */
  createJob: (token: string | null, input: CreateAiJobInput) => Promise<AiJob | null>;
  /**
   * Refreshes a job.
   * @param token
   * @param jobId
   */
  refreshJob: (token: string | null, jobId: string) => Promise<void>;
}

/**
 * AI jobs store.
 */
export const useAiStore = create<AiState>((set, get) => ({
  jobs: [],
  loading: false,
  load: async (token: string | null): Promise<void> => {
    if (!token) {
      // Clear jobs when signed out
      set({ jobs: [] });
      return;
    }
    // Load jobs
    set({ loading: true });
    // Fetch jobs
    const response = await apiRequest<{ jobs: AiJob[] }>('/api/v1.0/ai/jobs', {
      headers: { authorization: `Bearer ${token}` },
    });
    // Store jobs
    set({ jobs: response.jobs, loading: false });
  },
  createJob: async (token: string | null, input: CreateAiJobInput): Promise<AiJob | null> => {
    if (!token) {
      return null;
    }
    // Create job
    const response = await apiRequest<{ job: AiJob }>('/api/v1.0/ai/jobs', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify(input),
    });
    // Prepend job
    set({ jobs: [response.job, ...get().jobs] });
    return response.job;
  },
  refreshJob: async (token: string | null, jobId: string): Promise<void> => {
    if (!token) {
      return;
    }
    // Refresh job
    const response = await apiRequest<{ job: AiJob }>(`/api/v1.0/ai/jobs/${jobId}`, {
      headers: { authorization: `Bearer ${token}` },
    });
    // Update job in list
    set({ jobs: get().jobs.map((job) => (job.id === jobId ? response.job : job)) });
  },
}));
