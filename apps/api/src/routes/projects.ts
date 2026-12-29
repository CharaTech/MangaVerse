import type { Response } from 'express';
import { Router } from 'express';
import { z } from 'zod';

import type { ApiConfig } from '../config.js';
import { badRequest, unauthorized } from '../errors.js';
import { requireAuth } from '../middleware/require-auth.js';
import type { AuthenticatedRequest } from '../middleware/require-auth.js';
import type { InMemoryProjectStore } from '../services/project-store.js';

/** Request body schema for creating a project. */
const createProjectSchema = z.object({
  title: z.string().min(2).max(80),
  premise: z.string().min(0).max(500).default(''),
  style: z.string().min(0).max(60).default('ink'),
});

/** Request body schema for recording an evolution signal. */
const createSignalSchema = z.object({
  kind: z.enum(['prompt', 'brush', 'panels', 'animate', 'feedback']),
  note: z.string().min(1).max(280),
});

/**
 * Builds the projects router for the studio workspace.
 *
 * @param config - Runtime configuration for auth.
 * @param projects - Project store used for persistence.
 * @returns The configured projects router.
 */
export function createProjectsRouter(config: ApiConfig, projects: InMemoryProjectStore): Router {
  // Create an isolated router for project endpoints
  const router = Router();
  // Require authentication for all project routes
  router.use(requireAuth(config));

  // List the authenticated creator's projects
  router.get('/', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Load projects owned by the authenticated creator
    const items = projects.listByOwner(ownerId);
    // Return the owner's project list
    response.json({ projects: items });
  });

  // Create a new studio project
  router.post('/', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Validate the request body against the project schema
    const parsed = createProjectSchema.safeParse(request.body);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues[0]?.message ?? 'Invalid project payload.');
    }
    // Persist the new project
    const project = projects.create({
      ownerId,
      title: parsed.data.title,
      premise: parsed.data.premise,
      style: parsed.data.style,
    });
    // Return the created project
    response.status(201).json({ project });
  });

  // Get a single project (owner-only)
  router.get('/:projectId', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    const projectId = String(request.params['projectId'] ?? ''); // Normalize the route param to a string
    const project = projects.findById(projectId);
    if (!project || project.ownerId !== ownerId) {
      throw badRequest('Project not found.');
    }
    // Load evolution signals for the project
    const signals = projects.listSignals(project.id);
    // Return the project with its evolution history
    response.json({ project, signals });
  });

  // Record an evolution signal for a project
  router.post('/:projectId/signals', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Validate the signal payload
    const parsed = createSignalSchema.safeParse(request.body);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues[0]?.message ?? 'Invalid signal payload.');
    }
    const projectId = String(request.params['projectId'] ?? ''); // Normalize the route param to a string
    const project = projects.findById(projectId);
    if (!project || project.ownerId !== ownerId) {
      throw badRequest('Project not found.');
    }
    // Append the evolution signal
    const signal = projects.addSignal({
      projectId: project.id,
      kind: parsed.data.kind,
      note: parsed.data.note,
    });
    // Return the recorded evolution signal
    response.status(201).json({ signal });
  });

  return router;
}
