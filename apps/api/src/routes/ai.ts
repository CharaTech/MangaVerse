import type { Response } from 'express';
import { Router } from 'express';
import { z } from 'zod';

import type { ApiConfig } from '../config.js';
import { badRequest, unauthorized } from '../errors.js';
import type { AuthenticatedRequest } from '../middleware/require-auth.js';
import { requireAuth } from '../middleware/require-auth.js';
import type { AiJobStore } from '../services/ai-job-store.js';
import { runAiGeneration } from '../services/ai-providers.js';

/**
 * Creates AI routes.
 *
 * @param config - API config.
 * @param jobs - AI job store.
 * @returns Router.
 */
export function createAiRouter(config: ApiConfig, jobs: AiJobStore): Router {
  // Create router
  const router = Router();
  // Require auth
  router.use(requireAuth(config));

  // List jobs
  router.get('/jobs', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // List jobs
    const items = jobs.listByOwner(ownerId);
    // Return jobs
    response.json({ jobs: items });
  });

  // Get job
  router.get('/jobs/:jobId', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Find job
    const jobId = String(request.params['jobId'] ?? '');
    // Perform action
    const job = jobs.findById(jobId);
    if (!job || job.ownerId !== ownerId) {
      throw badRequest('Job not found.');
    }
    // Return job
    response.json({ job });
  });

  // Create job
  router.post('/jobs', async (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Validate payload
    const parsed = z
      .object({
        provider: z.enum(['fal', 'replicate', 'elevenlabs']),
        kind: z.enum(['image', 'tts', 'sfx']),
        prompt: z.string().min(1).max(2000),
      })
      .safeParse(request.body);
    if (!parsed.success) {
      throw badRequest('Invalid AI job payload.');
    }
    // Create queued job
    const job = jobs.create({
      ownerId,
      provider: parsed.data.provider,
      kind: parsed.data.kind,
      prompt: parsed.data.prompt,
      status: 'queued',
    });
    // Mark running
    jobs.update(job.id, { status: 'running' });

    // Run generation asynchronously
    void (async () => {
      try {
        // Execute provider call
        const generationResult = await runAiGeneration(config, parsed.data);
        // Store result
        jobs.update(job.id, {
          status:
            generationResult.status === 'completed'
              ? 'completed'
              : generationResult.status === 'not_configured'
                ? 'not_configured'
                : 'failed',
          resultUrl: generationResult.resultUrl ?? null,
          error: generationResult.error ?? null,
        });
      } catch (error) {
        // Store failure
        jobs.update(job.id, {
          status: 'failed',
          error: error instanceof Error ? error.message : 'Unknown AI error',
        });
      }
    })();

    // Return accepted job
    const current = jobs.findById(job.id) ?? job;
    // Return job
    response.status(202).json({ job: current });
  });

  return router;
}
