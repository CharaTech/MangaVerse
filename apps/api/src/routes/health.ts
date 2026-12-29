import type { Request, Response } from 'express';
import { Router } from 'express';

/** Dependency status reporters for readiness checks. */
export interface HealthDependencies {
  /** Checks Redis/cache connectivity. */
  checkCache?: () => Promise<boolean>;
  /** Checks Postgres connectivity. */
  checkPostgres?: () => Promise<boolean>;
  /** Name of the configured cache backend. */
  cacheName?: string;
  /** Name of the configured database backend. */
  databaseName?: string;
}

/**
 * Builds the health router exposing liveness and readiness probes.
 *
 * @param dependencies - Optional dependency checkers.
 * @returns The configured health router.
 */
export function createHealthRouter(dependencies: HealthDependencies = {}): Router {
  // Create an isolated router for health endpoints
  const router = Router();

  // Liveness probe: process is up and able to handle HTTP
  router.get('/health', (_request: Request, response: Response) => {
    // Report basic liveness information
    response.json({
      status: 'ok',
      service: 'mangaverse-api',
      timestamp: new Date().toISOString(),
    });
  });

  // Readiness probe: service has its required dependencies
  router.get('/ready', async (_request: Request, response: Response) => {
    // Check cache connectivity when configured
    let cacheStatus = dependencies.cacheName ? 'configured' : 'not-configured';
    if (dependencies.checkCache) {
      try {
        cacheStatus = (await dependencies.checkCache()) ? 'ok' : 'error';
      } catch {
        cacheStatus = 'error';
      }
    }

    // Check Postgres connectivity when configured
    let databaseStatus = dependencies.databaseName ? 'configured' : 'not-configured';
    if (dependencies.checkPostgres) {
      try {
        databaseStatus = (await dependencies.checkPostgres()) ? 'ok' : 'error';
      } catch {
        databaseStatus = 'error';
      }
    }

    // Determine overall readiness
    const ready = cacheStatus !== 'error' && databaseStatus !== 'error';
    // Report readiness
    response.status(ready ? 200 : 503).json({
      status: ready ? 'ready' : 'degraded',
      checks: {
        api: 'ok',
        cache: { name: dependencies.cacheName ?? 'memory', status: cacheStatus },
        database: { name: dependencies.databaseName ?? 'sqlite', status: databaseStatus },
      },
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}
