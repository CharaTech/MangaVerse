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

  // Verify anchor on-chain (config-gated, no fake verification)
  router.post(
    '/anchors/:anchorId/verify',
    async (request: AuthenticatedRequest, response: Response) => {
      const ownerId = request.auth?.sub;
      if (!ownerId) {
        throw unauthorized('Missing authenticated identity.');
      }
      // Resolve anchor id
      const anchorId = String(request.params['anchorId'] ?? '');
      // Load anchor record
      const anchor = anchors.findById(anchorId);
      if (!anchor || anchor.ownerId !== ownerId) {
        throw badRequest('Anchor not found.');
      }
      if (!anchor.txId) {
        throw badRequest('Anchor has no transaction id to verify.');
      }

      if (anchor.chain === 'algorand') {
        if (!config.algorandAlgodUrl) {
          // Mark as not configured
          // Persist not-configured status
          const updated = anchors.update(anchor.id, {
            status: 'not_configured',
            error: 'Algorand algod not configured for verification.',
          });
          // Return verification result
          response.json({ anchor: updated, verified: false });
          return;
        }
        // Query Algorand algod
        // Build algod pending tx URL
        const url = `${config.algorandAlgodUrl.replace(/\/$/, '')}/v2/transactions/pending/${encodeURIComponent(anchor.txId)}`;
        // Fetch pending tx
        const algodResponse = await fetch(url, {
          headers: config.algorandAlgodToken
            ? { 'X-Algo-API-Token': config.algorandAlgodToken }
            : {},
          signal: AbortSignal.timeout(15000),
        });
        if (algodResponse.ok) {
          // Confirm verified pending/confirmed tx
          // Persist verified status
          const updated = anchors.update(anchor.id, { status: 'verified', error: null });
          // Update project provenance
          // Persist project provenance
          projects.update(anchor.projectId, {
            provenanceStatus: 'anchored',
            contentHash: anchor.hash,
          });
          // Return verification result
          response.json({ anchor: updated, verified: true, source: 'algod-pending' });
          return;
        }
        // Mark failed verification
        // Persist failed status
        const updated = anchors.update(anchor.id, {
          status: 'failed',
          error: `Algorand tx not found via algod pending lookup (${algodResponse.status}). Configure indexer for confirmed-tx verification.`,
        });
        // Return verification result
        response.json({ anchor: updated, verified: false });
        return;
      }

      // Hedera verification
      if (!config.hederaMirrorUrl) {
        // Mark as not configured
        // Persist not-configured status
        const updated = anchors.update(anchor.id, {
          status: 'not_configured',
          error: 'Hedera mirror URL not configured for verification.',
        });
        // Return verification result
        response.json({ anchor: updated, verified: false });
        return;
      }
      // Query Hedera mirror node
      // Build mirror URL
      const mirrorUrl = `${config.hederaMirrorUrl.replace(/\/$/, '')}/api/v1/transactions/${encodeURIComponent(anchor.txId)}`;
      // Fetch mirror transaction
      const mirrorResponse = await fetch(mirrorUrl, { signal: AbortSignal.timeout(15000) });
      if (mirrorResponse.ok) {
        // Parse mirror response
        const payload = (await mirrorResponse.json()) as {
          transactions?: Array<{ result?: string }>;
        };
        const txResult = payload.transactions?.[0]?.result;
        if (txResult === 'SUCCESS') {
          // Mark verified
          // Persist verified status
          const updated = anchors.update(anchor.id, { status: 'verified', error: null });
          // Update project provenance
          // Persist project provenance
          projects.update(anchor.projectId, {
            provenanceStatus: 'anchored',
            contentHash: anchor.hash,
          });
          // Return verification result
          response.json({ anchor: updated, verified: true, result: txResult });
          return;
        }
        // Mark failed verification
        // Persist failed status
        const updated = anchors.update(anchor.id, {
          status: 'failed',
          error: `Hedera transaction result: ${txResult ?? 'unknown'}`,
        });
        // Return verification result
        response.json({ anchor: updated, verified: false, result: txResult ?? null });
        return;
      }
      // Mark failed verification
      // Persist failed status
      const updated = anchors.update(anchor.id, {
        status: 'failed',
        error: `Hedera verification failed (${mirrorResponse.status}).`,
      });
      // Return verification result
      response.json({ anchor: updated, verified: false });
    }
  );

  return router;
}
