import fs from 'node:fs';
import path from 'node:path';

import type { Response } from 'express';
import { Router } from 'express';
import { z } from 'zod';

import type { ApiConfig } from '../config.js';
import { badRequest, unauthorized } from '../errors.js';
import type { AuthenticatedRequest } from '../middleware/require-auth.js';
import { requireAuth } from '../middleware/require-auth.js';
import { storeBinaryAsset, storeRemoteAsset } from '../services/ai-assets.js';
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
        provider: z.enum(['fal', 'replicate', 'elevenlabs', 'comfyui']),
        kind: z.enum(['image', 'tts', 'sfx', 'video']),
        prompt: z.string().min(1).max(2000),
        projectId: z.string().optional(),
        pageId: z.string().optional(),
        panelId: z.string().optional(),
      })
      .safeParse(request.body);
    if (!parsed.success) {
      throw badRequest('Invalid AI job payload.');
    }
    // Apply basic guardrail
    const ownerJobs = jobs.listByOwner(ownerId);
    const recentJobs = ownerJobs.filter(
      (jobItem) => Date.now() - Date.parse(jobItem.createdAt) < 5 * 60 * 1000
    );
    if (recentJobs.length >= 10) {
      throw badRequest('AI rate limit exceeded. Please wait before creating more jobs.');
    }
    // Apply daily quota guardrail
    const dailyJobs = ownerJobs.filter(
      (jobItem) => Date.now() - Date.parse(jobItem.createdAt) < 24 * 60 * 60 * 1000
    );
    if (dailyJobs.length >= 100) {
      throw badRequest('Daily AI quota exceeded.');
    }
    // Validate provider/kind compatibility
    if (parsed.data.provider === 'elevenlabs' && parsed.data.kind === 'image') {
      throw badRequest('ElevenLabs supports tts/sfx only.');
    }
    if (
      (parsed.data.provider === 'fal' || parsed.data.provider === 'replicate') &&
      parsed.data.kind !== 'image'
    ) {
      throw badRequest('Fal/Replicate currently support image generation only.');
    }
    if (parsed.data.provider === 'comfyui' && parsed.data.kind !== 'video') {
      throw badRequest('ComfyUI/LTX currently supports video generation only.');
    }
    if (parsed.data.provider !== 'comfyui' && parsed.data.kind === 'video') {
      throw badRequest('Video generation requires the comfyui provider.');
    }
    // Create queued job
    const job = jobs.create({
      ownerId,
      provider: parsed.data.provider,
      kind: parsed.data.kind,
      prompt: parsed.data.prompt,
      status: 'queued',
      projectId: parsed.data.projectId ?? null,
      pageId: parsed.data.pageId ?? null,
      panelId: parsed.data.panelId ?? null,
    });
    // Mark running
    jobs.update(job.id, { status: 'running' });

    // Run generation asynchronously
    void (async () => {
      try {
        // Execute provider call
        const generationResult = await runAiGeneration(config, parsed.data);
        let storedUrl = generationResult.resultUrl ?? null;
        if (generationResult.status === 'completed' && generationResult.resultBytes) {
          // Store binary asset
          const stored = await storeBinaryAsset({
            config,
            baseDir: path.dirname(config.databasePath),
            jobId: job.id,
            bytes: generationResult.resultBytes,
            mimeType: generationResult.mimeType ?? 'application/octet-stream',
          });
          storedUrl = stored.urlPath;
        } else if (generationResult.status === 'completed' && generationResult.resultUrl) {
          // Store remote asset locally
          const stored = await storeRemoteAsset({
            config,
            baseDir: path.dirname(config.databasePath),
            jobId: job.id,
            sourceUrl: generationResult.resultUrl,
          });
          storedUrl = stored.urlPath;
        }
        // Store result
        jobs.update(job.id, {
          status:
            generationResult.status === 'completed'
              ? 'completed'
              : generationResult.status === 'not_configured'
                ? 'not_configured'
                : 'failed',
          resultUrl: storedUrl,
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

  // Serve stored AI asset
  router.get('/assets/:fileName', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Resolve file path safely
    const fileName = String(request.params['fileName'] ?? '');
    if (!/^[a-zA-Z0-9._-]+$/.test(fileName)) {
      throw badRequest('Invalid asset name.');
    }
    // Resolve asset path
    const filePath = path.join(path.dirname(config.databasePath), 'ai-assets', fileName);
    if (!fs.existsSync(filePath)) {
      throw badRequest('Asset not found.');
    }
    // Serve file
    // Send asset file
    response.sendFile(path.resolve(filePath));
  });
  return router;
}
