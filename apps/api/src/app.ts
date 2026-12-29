import cors from 'cors';
import express from 'express';
import type { Express } from 'express';

import type { ApiConfig } from './config.js';
import { loadConfig } from './config.js';
import { errorHandler } from './middleware/error-handler.js';
import { createAuthRouter } from './routes/auth.js';
import { createHealthRouter } from './routes/health.js';
import { createProjectsRouter } from './routes/projects.js';
import { InMemoryProjectStore } from './services/project-store.js';
import { InMemoryUserStore } from './services/user-store.js';

/** Dependencies that can be injected when creating the app (useful for tests). */
export interface AppDependencies {
  /** Runtime configuration. */
  config?: ApiConfig;
  /** User store implementation. */
  users?: InMemoryUserStore;
  /** Project store implementation. */
  projects?: InMemoryProjectStore;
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
  app.use(createHealthRouter());
  // Mount versioned auth endpoints
  app.use('/api/v1.0/auth', createAuthRouter(config, users));
  // Mount versioned project endpoints (authenticated)
  app.use('/api/v1.0/projects', createProjectsRouter(config, projects));

  // Central error handler (must be registered last)
  app.use(errorHandler);

  return app;
}
