import { createHash } from 'node:crypto';

import type { Response } from 'express';
import { Router } from 'express';
import { z } from 'zod';

import type { ProjectStore } from '../app.js';
import type { ApiConfig } from '../config.js';
import { badRequest, unauthorized } from '../errors.js';
import { requireAuth } from '../middleware/require-auth.js';
import type { AuthenticatedRequest } from '../middleware/require-auth.js';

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
export function createProjectsRouter(config: ApiConfig, projects: ProjectStore): Router {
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

  // List pages for a project
  router.get('/:projectId/pages', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Resolve and authorize the project
    const projectId = String(request.params['projectId'] ?? '');
    // Perform action
    const project = projects.findById(projectId);
    if (!project || project.ownerId !== ownerId) {
      throw badRequest('Project not found.');
    }
    // Return pages
    const pages = projects.listPages(project.id);
    // Handle request action
    response.json({ pages });
  });

  // Create a page in a project
  router.post('/:projectId/pages', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Validate payload
    const parsed = z.object({ title: z.string().min(1).max(120) }).safeParse(request.body);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues[0]?.message ?? 'Invalid page payload.');
    }
    // Resolve and authorize the project
    const projectId = String(request.params['projectId'] ?? '');
    // Perform action
    const project = projects.findById(projectId);
    if (!project || project.ownerId !== ownerId) {
      throw badRequest('Project not found.');
    }
    // Create the page
    const page = projects.createPage({ projectId: project.id, title: parsed.data.title });
    // Record evolution signal
    projects.addSignal({
      projectId: project.id,
      kind: 'page',
      note: `Created page: ${parsed.data.title}`,
    });
    // Return the created page
    response.status(201).json({ page });
  });

  // Update a page drawing
  router.patch(
    '/:projectId/pages/:pageId/drawing',
    (request: AuthenticatedRequest, response: Response) => {
      const ownerId = request.auth?.sub;
      if (!ownerId) {
        throw unauthorized('Missing authenticated identity.');
      }
      // Validate payload
      const parsed = z.object({ drawingData: z.string().nullable() }).safeParse(request.body);
      if (!parsed.success) {
        throw badRequest('Invalid drawing payload.');
      }
      // Resolve and authorize the project/page
      const projectId = String(request.params['projectId'] ?? '');
      // Perform action
      const project = projects.findById(projectId);
      if (!project || project.ownerId !== ownerId) {
        throw badRequest('Project not found.');
      }
      // Perform action
      const pageId = String(request.params['pageId'] ?? '');
      // Perform action
      const page = projects.findPageById(pageId);
      if (!page || page.projectId !== project.id) {
        throw badRequest('Page not found.');
      }
      // Update drawing data
      const updated = projects.updatePageDrawing(page.id, parsed.data.drawingData);
      // Record evolution signal
      projects.addSignal({ projectId: project.id, kind: 'draw', note: 'Updated page drawing' });
      // Return updated page
      response.json({ page: updated });
    }
  );

  // Get a page with panels
  router.get('/:projectId/pages/:pageId', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Resolve and authorize the project
    const projectId = String(request.params['projectId'] ?? '');
    // Perform action
    const project = projects.findById(projectId);
    if (!project || project.ownerId !== ownerId) {
      throw badRequest('Project not found.');
    }
    // Resolve the page
    const pageId = String(request.params['pageId'] ?? '');
    // Perform action
    const page = projects.findPageById(pageId);
    if (!page || page.projectId !== project.id) {
      throw badRequest('Page not found.');
    }
    // Return page and panels
    const panels = projects.listPanels(page.id);
    // Handle request action
    response.json({ page, panels });
  });

  // Create a panel on a page
  router.post(
    '/:projectId/pages/:pageId/panels',
    (request: AuthenticatedRequest, response: Response) => {
      const ownerId = request.auth?.sub;
      if (!ownerId) {
        throw unauthorized('Missing authenticated identity.');
      }
      // Validate payload
      const parsed = z
        .object({
          prompt: z.string().min(0).max(500).default(''),
          dialogue: z.string().min(0).max(500).default(''),
          x: z.number().min(0).max(100).optional(),
          y: z.number().min(0).max(100).optional(),
          width: z.number().min(1).max(100).optional(),
          height: z.number().min(1).max(100).optional(),
        })
        .safeParse(request.body);
      if (!parsed.success) {
        throw badRequest(parsed.error.issues[0]?.message ?? 'Invalid panel payload.');
      }
      // Resolve and authorize the project/page
      const projectId = String(request.params['projectId'] ?? '');
      // Perform action
      const project = projects.findById(projectId);
      if (!project || project.ownerId !== ownerId) {
        throw badRequest('Project not found.');
      }
      // Perform action
      const pageId = String(request.params['pageId'] ?? '');
      // Perform action
      const page = projects.findPageById(pageId);
      if (!page || page.projectId !== project.id) {
        throw badRequest('Page not found.');
      }
      // Create the panel
      const panel = projects.createPanel({
        pageId: page.id,
        prompt: parsed.data.prompt,
        dialogue: parsed.data.dialogue,
        ...(parsed.data.x !== undefined ? { x: parsed.data.x } : {}),
        ...(parsed.data.y !== undefined ? { y: parsed.data.y } : {}),
        ...(parsed.data.width !== undefined ? { width: parsed.data.width } : {}),
        ...(parsed.data.height !== undefined ? { height: parsed.data.height } : {}),
      });
      // Record evolution signal
      projects.addSignal({ projectId: project.id, kind: 'panel', note: 'Added panel' });
      // Return the created panel
      response.status(201).json({ panel });
    }
  );

  // Update a panel
  router.patch(
    '/:projectId/pages/:pageId/panels/:panelId',
    (request: AuthenticatedRequest, response: Response) => {
      const ownerId = request.auth?.sub;
      if (!ownerId) {
        throw unauthorized('Missing authenticated identity.');
      }
      // Validate payload
      const parsed = z
        .object({
          prompt: z.string().min(0).max(500).optional(),
          dialogue: z.string().min(0).max(500).optional(),
          x: z.number().min(0).max(100).optional(),
          y: z.number().min(0).max(100).optional(),
          width: z.number().min(1).max(100).optional(),
          height: z.number().min(1).max(100).optional(),
        })
        .safeParse(request.body);
      if (!parsed.success) {
        throw badRequest(parsed.error.issues[0]?.message ?? 'Invalid panel payload.');
      }
      // Resolve and authorize the project/page
      const projectId = String(request.params['projectId'] ?? '');
      // Perform action
      const project = projects.findById(projectId);
      if (!project || project.ownerId !== ownerId) {
        throw badRequest('Project not found.');
      }
      // Perform action
      const pageId = String(request.params['pageId'] ?? '');
      // Perform action
      const page = projects.findPageById(pageId);
      if (!page || page.projectId !== project.id) {
        throw badRequest('Page not found.');
      }
      // Update the panel
      const panelId = String(request.params['panelId'] ?? '');
      // Handle request action
      const panel = projects.updatePanel(panelId, {
        ...(parsed.data.prompt !== undefined ? { prompt: parsed.data.prompt } : {}),
        ...(parsed.data.dialogue !== undefined ? { dialogue: parsed.data.dialogue } : {}),
        ...(parsed.data.x !== undefined ? { x: parsed.data.x } : {}),
        ...(parsed.data.y !== undefined ? { y: parsed.data.y } : {}),
        ...(parsed.data.width !== undefined ? { width: parsed.data.width } : {}),
        ...(parsed.data.height !== undefined ? { height: parsed.data.height } : {}),
      });
      if (!panel || panel.pageId !== page.id) {
        throw badRequest('Panel not found.');
      }
      // Record evolution signal
      projects.addSignal({ projectId: project.id, kind: 'panel', note: 'Updated panel' });
      // Return the updated panel
      response.json({ panel });
    }
  );

  // Delete a panel
  router.delete(
    '/:projectId/pages/:pageId/panels/:panelId',
    (request: AuthenticatedRequest, response: Response) => {
      const ownerId = request.auth?.sub;
      if (!ownerId) {
        throw unauthorized('Missing authenticated identity.');
      }
      // Resolve and authorize the project/page
      const projectId = String(request.params['projectId'] ?? '');
      // Perform action
      const project = projects.findById(projectId);
      if (!project || project.ownerId !== ownerId) {
        throw badRequest('Project not found.');
      }
      // Perform action
      const pageId = String(request.params['pageId'] ?? '');
      // Perform action
      const page = projects.findPageById(pageId);
      if (!page || page.projectId !== project.id) {
        throw badRequest('Page not found.');
      }
      // Delete the panel
      const panelId = String(request.params['panelId'] ?? '');
      // Handle request action
      const panels = projects.listPanels(page.id);
      const exists = panels.some((candidate) => candidate.id === panelId);
      if (!exists) {
        throw badRequest('Panel not found.');
      }
      // Remove the panel
      projects.deletePanel(panelId);
      // Record evolution signal
      projects.addSignal({ projectId: project.id, kind: 'panel', note: 'Deleted panel' });
      // Return deletion result
      response.json({ deleted: true });
    }
  );

  // Export a project as MVX bundle (MangaVerse native format)
  router.get('/:projectId/export', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Resolve and authorize the project
    const projectId = String(request.params['projectId'] ?? '');
    // Find project
    const project = projects.findById(projectId);
    if (!project || project.ownerId !== ownerId) {
      throw badRequest('Project not found.');
    }
    // Build MVX bundle
    // Load project pages
    const pages = projects.listPages(project.id).map((page) => {
      // List panels for page
      const panels = projects.listPanels(page.id);
      return {
        ...page,
        panels,
      };
    });
    // List project signals
    const signals = projects.listSignals(project.id);
    const bundle = {
      format: 'mangaverse.mvx',
      version: 1,
      exportedAt: new Date().toISOString(),
      project,
      pages,
      signals,
    };
    // Return as downloadable JSON
    // Set MVX content type
    response.setHeader('Content-Type', 'application/vnd.mangaverse.mvx+json');
    // Set download filename
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${project.title.replace(/[^a-z0-9-_]+/gi, '_')}.mvx"`
    );
    // Send MVX bundle
    response.json(bundle);
  });

  // Compute local provenance hash for a project (no chain write)
  router.post(
    '/:projectId/provenance/hash',
    (request: AuthenticatedRequest, response: Response) => {
      const ownerId = request.auth?.sub;
      if (!ownerId) {
        throw unauthorized('Missing authenticated identity.');
      }
      // Resolve the target project and enforce ownership
      const projectId = String(request.params['projectId'] ?? ''); // Normalize the route param to a string
      const project = projects.findById(projectId);
      if (!project || project.ownerId !== ownerId) {
        throw badRequest('Project not found.');
      }
      // Build canonical content for hashing
      const signals = projects.listSignals(project.id);
      // Serialize the canonical project payload for deterministic hashing
      const canonical = JSON.stringify({
        id: project.id,
        title: project.title,
        premise: project.premise,
        style: project.style,
        signals: signals.map((signal) => ({ kind: signal.kind, note: signal.note })),
      });
      // Compute a real SHA-256 content hash
      const contentHash = createHash('sha256').update(canonical).digest('hex');
      // Persist provenance metadata (local hashed state)
      const updated = projects.setProvenance(project.id, {
        contentHash,
        provenanceStatus: 'hashed',
        chainId: null,
        tokenId: null,
      });
      // Return the updated project
      response.json({ project: updated });
    }
  );

  return router;
}
