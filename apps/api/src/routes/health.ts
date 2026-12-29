import type { Request, Response } from 'express';
import { Router } from 'express';

/**
 * Builds the health router exposing liveness and readiness probes.
 *
 * @returns The configured health router.
 */
export function createHealthRouter(): Router {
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

  // Readiness probe: service has its required dependencies (none hard yet)
  router.get('/ready', (_request: Request, response: Response) => {
    // Report readiness; dependency checks will be added with DB/Redis
    response.json({
      status: 'ready',
      checks: { api: 'ok' },
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}
