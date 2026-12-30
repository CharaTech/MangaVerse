import cors from 'cors';
import express from 'express';
import type { Express } from 'express';

import type { ApiConfig } from './config.js';
import { loadConfig } from './config.js';
import { errorHandler } from './middleware/error-handler.js';
import { createAiRouter } from './routes/ai.js';
import { createAuthRouter } from './routes/auth.js';
import { createBlockchainRouter } from './routes/blockchain.js';
import { createHealthRouter } from './routes/health.js';
import type { HealthDependencies } from './routes/health.js';
import { createMangaRouter } from './routes/manga.js';
import { createProjectsRouter } from './routes/projects.js';
import { InMemoryAiJobStore, type AiJobStore } from './services/ai-job-store.js';
import type { SqliteAnchorStore } from './services/anchor-store.js';
import type { SqliteMangaStore } from './services/manga-store-sqlite.js';
import {
  InMemoryProjectStore,
  type EvolutionSignalRecord,
  type ProjectRecord,
} from './services/project-store.js';
import { InMemoryUserStore, type UserRecord } from './services/user-store.js';

/** User store shape required by the app. */
export interface UserStore {
  /**
   * Finds a user by email.
   *
   * @param email - Email address.
   * @returns The matching user or null.
   */
  findByEmail: (email: string) => UserRecord | null;
  /**
   * Creates a user record.
   *
   * @param input - User fields.
   * @param input.email - Email address.
   * @param input.displayName - Public display name.
   * @param input.passwordHash - Pre-hashed password.
   * @returns The created user.
   */
  create: (input: { email: string; displayName: string; passwordHash: string }) => UserRecord;
  /**
   * Returns the number of stored users.
   *
   * @returns The user count.
   */
  size: () => number;
}

/** Project store shape required by the app. */
export interface ProjectStore {
  /**
   * Creates a project.
   *
   * @param input - Project fields.
   * @param input.ownerId - Owner user id.
   * @param input.title - Project title.
   * @param input.premise - Short premise.
   * @param input.style - Style direction.
   * @returns The created project.
   */
  create: (input: {
    ownerId: string;
    title: string;
    premise: string;
    style: string;
  }) => ProjectRecord;
  /**
   * Lists projects by owner.
   *
   * @param ownerId - Owner user id.
   * @returns The owner's projects.
   */
  listByOwner: (ownerId: string) => ProjectRecord[];
  /**
   * Finds a project by id.
   *
   * @param projectId - Project id.
   * @returns The project or null.
   */
  findById: (projectId: string) => ProjectRecord | null;
  /**
   * Appends an evolution signal.
   *
   * @param input - Signal fields.
   * @param input.projectId - Project id.
   * @param input.kind - Signal kind.
   * @param input.note - Human-readable note.
   * @returns The created signal or null.
   */
  addSignal: (input: {
    projectId: string;
    kind: string;
    note: string;
  }) => EvolutionSignalRecord | null;
  /**
   * Lists signals for a project.
   *
   * @param projectId - Project id.
   * @returns The project's signals.
   */
  listSignals: (projectId: string) => EvolutionSignalRecord[];
  /**
   * Updates a project.
   *
   * @param projectId - Project id.
   * @param input - Fields to update.
   * @returns Updated project or null.
   */
  update: (
    projectId: string,
    input: Partial<
      Pick<
        ProjectRecord,
        'contentHash' | 'provenanceStatus' | 'chainId' | 'tokenId' | 'title' | 'premise' | 'style'
      >
    >
  ) => ProjectRecord | null;
  /**
   * Creates a page.
   *
   * @param input - Page fields.
   * @param input.projectId - Project id.
   * @param input.title - Page title.
   * @returns The created page or null.
   */
  createPage: (input: {
    projectId: string;
    title: string;
  }) => import('./services/project-store.js').PageRecord | null;
  /**
   * Lists pages for a project.
   *
   * @param projectId - Project id.
   * @returns Pages.
   */
  listPages: (projectId: string) => import('./services/project-store.js').PageRecord[];
  /**
   * Finds a page by id.
   *
   * @param pageId - Page id.
   * @returns The page or null.
   */
  findPageById: (pageId: string) => import('./services/project-store.js').PageRecord | null;
  /**
   * Updates a page drawing.
   *
   * @param pageId - Page id.
   * @param drawingData - Drawing data URL.
   * @returns The updated page or null.
   */
  updatePageDrawing: (
    pageId: string,
    drawingData: string | null
  ) => import('./services/project-store.js').PageRecord | null;
  /**
   * Creates a panel.
   *
   * @param input - Panel fields.
   * @param input.pageId - Page id.
   * @param input.prompt - Prompt.
   * @param input.dialogue - Dialogue.
   * @param input.x - X position.
   * @param input.y - Y position.
   * @param input.width - Width.
   * @param input.height - Height.
   * @returns The created panel or null.
   */
  createPanel: (input: {
    pageId: string;
    prompt: string;
    dialogue?: string;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
  }) => import('./services/project-store.js').PanelRecord | null;
  /**
   * Updates a panel.
   *
   * @param panelId - Panel id.
   * @param input - Fields to update.
   * @param input.prompt - Prompt.
   * @param input.dialogue - Dialogue.
   * @param input.x - X position.
   * @param input.y - Y position.
   * @param input.width - Width.
   * @param input.height - Height.
   * @returns Updated panel or null.
   */
  updatePanel: (
    panelId: string,
    input: {
      prompt?: string;
      dialogue?: string;
      x?: number;
      y?: number;
      width?: number;
      height?: number;
    }
  ) => import('./services/project-store.js').PanelRecord | null;
  /**
   * Deletes a panel.
   *
   * @param panelId - Panel id.
   * @returns True when deleted.
   */
  deletePanel: (panelId: string) => boolean;
  /**
   * Lists panels for a page.
   *
   * @param pageId - Page id.
   * @returns Panels.
   */
  listPanels: (pageId: string) => import('./services/project-store.js').PanelRecord[];

  /**
   * Updates a project's provenance metadata.
   *
   * @param projectId - Project id.
   * @param provenance - Provenance fields.
   * @param provenance.contentHash - Content hash.
   * @param provenance.provenanceStatus - Provenance status.
   * @param provenance.chainId - Chain id.
   * @param provenance.tokenId - Token id.
   * @returns The updated project or null.
   */
  setProvenance: (
    projectId: string,
    provenance: {
      contentHash: string | null;
      provenanceStatus: 'local' | 'hashed' | 'anchored' | 'minted';
      chainId: string | null;
      tokenId: string | null;
    }
  ) => ProjectRecord | null;
}

/** Dependencies that can be injected when creating the app (useful for tests). */
export interface AppDependencies {
  /** Runtime configuration. */
  config?: ApiConfig;
  /** User store implementation. */
  users?: UserStore;
  /** Project store implementation. */
  projects?: ProjectStore;
  /** Manga store implementation. */
  mangas?: SqliteMangaStore;
  /** AI job store implementation. */
  aiJobs?: AiJobStore;
  /** Anchor store implementation. */
  anchors?: SqliteAnchorStore;
  /** Health/readiness dependency checks. */
  health?: HealthDependencies;
}

/**
 * Creates and configures the MangaVerse API Express application.
 *
 * @param dependencies - Optional injected dependencies for testing.
 * @returns The fully configured Express application instance.
 */
export function createApp(dependencies: AppDependencies = {}): Express {
  // Resolve configuration, falling back to environment defaults
  const config = dependencies.config ?? loadConfig();
  // Resolve the user store, defaulting to an in-memory P0 store
  const users = dependencies.users ?? new InMemoryUserStore();
  // Resolve the project store, defaulting to an in-memory P0 store
  const projects = dependencies.projects ?? new InMemoryProjectStore();

  // Instantiate the core Express application
  const app = express();
  // Disable the x-powered-by header to avoid leaking framework details
  app.disable('x-powered-by');
  // Enable CORS for browser clients
  app.use(cors({ origin: config.corsOrigin }));
  // Enable JSON body parsing for inbound requests
  app.use(express.json({ limit: '1mb' }));

  // Mount liveness/readiness endpoints at the root
  app.use(createHealthRouter(dependencies.health));
  // Mount versioned auth endpoints
  app.use('/api/v1.0/auth', createAuthRouter(config, users));
  // Mount versioned project endpoints (authenticated)
  app.use('/api/v1.0/projects', createProjectsRouter(config, projects));
  // Mount versioned manga endpoints (authenticated)
  if (dependencies.mangas) {
    // Mount manga router
    app.use('/api/v1.0/manga', createMangaRouter(config, dependencies.mangas));
  }
  // Mount versioned AI endpoints (authenticated)
  const aiJobs = dependencies.aiJobs ?? new InMemoryAiJobStore();
  // Mount AI router
  app.use('/api/v1.0/ai', createAiRouter(config, aiJobs));
  // Mount blockchain endpoints (authenticated)
  if (dependencies.anchors) {
    // Mount blockchain router
    app.use('/api/v1.0/blockchain', createBlockchainRouter(config, projects, dependencies.anchors));
  }

  // Central error handler (must be registered last)
  app.use(errorHandler);

  return app;
}
