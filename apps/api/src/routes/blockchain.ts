import { createHash } from 'node:crypto';

import type { Response } from 'express';
import { Router } from 'express';
import { z } from 'zod';

import type { ProjectStore } from '../app.js';
import type { ApiConfig } from '../config.js';
import { badRequest, unauthorized } from '../errors.js';
import type { AuthenticatedRequest } from '../middleware/require-auth.js';
import { requireAuth } from '../middleware/require-auth.js';
import type { SqliteAnchorStore } from '../services/anchor-store.js';

/**
 * Creates blockchain routes.
 *
 * @param config - API config.
 * @param projects - Project store.
 * @param anchors - Anchor store.
 * @returns Router.
 */
export function createBlockchainRouter(
  config: ApiConfig,
  projects: ProjectStore,
  anchors: SqliteAnchorStore
): Router {
  // Create router
  const router = Router();
  // Require auth
  router.use(requireAuth(config));

  // Get blockchain config status
  router.get('/config', (_request: AuthenticatedRequest, response: Response) => {
    // Return public config status
    response.json({
      algorand: { configured: Boolean(config.algorandAlgodUrl) },
      hedera: { configured: Boolean(config.hederaNetwork) },
    });
  });

  // List anchors
  router.get('/anchors', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // List anchors
    const items = anchors.listByOwner(ownerId);
    // Return anchors
    response.json({ anchors: items });
  });

  // Create anchor
  router.post('/anchors', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Validate payload
    const parsed = z
      .object({ projectId: z.string().min(1), chain: z.enum(['algorand', 'hedera']) })
      .safeParse(request.body);
    if (!parsed.success) {
      throw badRequest('Invalid anchor payload.');
    }
    // Find project
    const project = projects.findById(parsed.data.projectId);
    if (!project || project.ownerId !== ownerId) {
      throw badRequest('Project not found.');
    }
    // Compute hash
    const signals = projects.listSignals(project.id);
    // Build canonical payload
    const canonical = JSON.stringify({
      id: project.id,
      title: project.title,
      premise: project.premise,
      style: project.style,
      signals: signals.map((signal) => ({ kind: signal.kind, note: signal.note })),
    });
    // Hash content
    const hash = createHash('sha256').update(canonical).digest('hex');

    const configured =
      parsed.data.chain === 'algorand'
        ? Boolean(config.algorandAlgodUrl)
        : Boolean(config.hederaNetwork);
    const status = configured ? 'pending' : 'not_configured';
    const error = configured
      ? 'Chain adapter configured but transaction signing/submission is not wired yet (no fake tx).'
      : 'Chain adapter not configured.';
    // Create record
    const anchor = anchors.create({
      ownerId,
      projectId: project.id,
      chain: parsed.data.chain,
      hash,
      status,
      txId: null,
      error,
    });
    // Return anchor with unsigned payload
    response.status(201).json({
      anchor,
      payload: {
        chain: parsed.data.chain,
        projectId: project.id,
        hash,
        note: `mangaverse:provenance:${project.id}:${hash}`,
        mode: configured ? 'ready_for_wallet_signing' : 'not_configured',
      },
    });
  });

  // Confirm anchor (wallet-submitted tx id)
  router.post('/anchors/:anchorId/confirm', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Validate payload
    // Parse confirmation payload
    const parsed = z.object({ txId: z.string().min(1).max(200) }).safeParse(request.body);
    if (!parsed.success) {
      throw badRequest('Invalid anchor confirmation payload.');
    }
    // Resolve anchor id
    const anchorId = String(request.params['anchorId'] ?? '');
    // Find anchor
    // Load anchor record
    const anchor = anchors.findById(anchorId);
    if (!anchor || anchor.ownerId !== ownerId) {
      throw badRequest('Anchor not found.');
    }
    // Update anchor as anchored
    const updated = anchors.update(anchor.id, {
      status: 'anchored',
      txId: parsed.data.txId,
      error: null,
    });
    // Update project provenance status
    const project = projects.findById(anchor.projectId);
    if (project && project.ownerId === ownerId) {
      // Persist anchored status
      projects.update(project.id, { provenanceStatus: 'anchored', contentHash: anchor.hash });
    }
    // Return updated anchor
    response.json({ anchor: updated });
  });

  return router;
}
