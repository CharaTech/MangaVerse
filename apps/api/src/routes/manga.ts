import type { Response } from 'express';
import { Router } from 'express';
import { z } from 'zod';

import type { ApiConfig } from '../config.js';
import { badRequest, unauthorized } from '../errors.js';
import type { AuthenticatedRequest } from '../middleware/require-auth.js';
import { requireAuth } from '../middleware/require-auth.js';
import type { SqliteMangaStore } from '../services/manga-store-sqlite.js';

/**
 * Creates manga routes.
 *
 * @param config - API config.
 * @param mangas - Manga store.
 * @returns Router.
 */
export function createMangaRouter(config: ApiConfig, mangas: SqliteMangaStore): Router {
  // Create router
  const router = Router();
  // Require auth
  router.use(requireAuth(config));

  // List mangas
  router.get('/', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // List mangas
    const items = mangas.listByOwner(ownerId);
    // Return mangas
    response.json({ mangas: items });
  });

  // Create manga
  router.post('/', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Validate payload
    const parsed = z
      .object({ title: z.string().min(1).max(120), synopsis: z.string().max(1000).default('') })
      .safeParse(request.body);
    if (!parsed.success) {
      throw badRequest('Invalid manga payload.');
    }
    // Create manga
    const manga = mangas.createManga({
      ownerId,
      title: parsed.data.title,
      synopsis: parsed.data.synopsis,
    });
    // Return manga
    response.status(201).json({ manga });
  });

  // Get manga
  router.get('/:mangaId', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Find manga
    const mangaId = String(request.params['mangaId'] ?? '');
    // Perform action
    const manga = mangas.findById(mangaId);
    if (!manga || manga.ownerId !== ownerId) {
      throw badRequest('Manga not found.');
    }
    // List characters
    const characters = mangas.listCharacters(manga.id);
    // Return manga detail
    response.json({ manga, characters });
  });

  // Create character
  router.post('/:mangaId/characters', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Validate payload
    const parsed = z
      .object({ name: z.string().min(1).max(120), description: z.string().max(1000).default('') })
      .safeParse(request.body);
    if (!parsed.success) {
      throw badRequest('Invalid character payload.');
    }
    // Find manga
    const mangaId = String(request.params['mangaId'] ?? '');
    // Perform action
    const manga = mangas.findById(mangaId);
    if (!manga || manga.ownerId !== ownerId) {
      throw badRequest('Manga not found.');
    }
    // Create character
    const character = mangas.createCharacter({
      mangaId: manga.id,
      name: parsed.data.name,
      description: parsed.data.description,
    });
    // Return character
    response.status(201).json({ character });
  });

  // List characters
  router.get('/:mangaId/characters', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Find manga
    const mangaId = String(request.params['mangaId'] ?? '');
    // Perform action
    const manga = mangas.findById(mangaId);
    if (!manga || manga.ownerId !== ownerId) {
      throw badRequest('Manga not found.');
    }
    // List characters
    const characters = mangas.listCharacters(manga.id);
    // Return characters
    response.json({ characters });
  });

  // Delete manga
  router.delete('/:mangaId', (request: AuthenticatedRequest, response: Response) => {
    const ownerId = request.auth?.sub;
    if (!ownerId) {
      throw unauthorized('Missing authenticated identity.');
    }
    // Find manga
    const mangaId = String(request.params['mangaId'] ?? '');
    // Perform action
    const manga = mangas.findById(mangaId);
    if (!manga || manga.ownerId !== ownerId) {
      throw badRequest('Manga not found.');
    }
    // Delete manga
    mangas.deleteManga(manga.id);
    // Send no content
    response.status(204).send();
  });

  // Delete character
  router.delete(
    '/:mangaId/characters/:characterId',
    (request: AuthenticatedRequest, response: Response) => {
      const ownerId = request.auth?.sub;
      if (!ownerId) {
        throw unauthorized('Missing authenticated identity.');
      }
      // Find manga
      const mangaId = String(request.params['mangaId'] ?? '');
      // Perform action
      const manga = mangas.findById(mangaId);
      if (!manga || manga.ownerId !== ownerId) {
        throw badRequest('Manga not found.');
      }
      // Delete character
      const characterId = String(request.params['characterId'] ?? '');
      // Perform action
      mangas.deleteCharacter(manga.id, characterId);
      // Send no content
      response.status(204).send();
    }
  );

  return router;
}
