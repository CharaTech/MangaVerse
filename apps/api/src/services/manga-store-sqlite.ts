import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

/** Manga record. */
export interface MangaRecord {
  /** Manga id. */
  id: string;
  /** Owner id. */
  ownerId: string;
  /** Title. */
  title: string;
  /** Synopsis. */
  synopsis: string;
  /** Status. */
  status: string;
  /** Created timestamp. */
  createdAt: string;
  /** Updated timestamp. */
  updatedAt: string;
}

/** Character record. */
export interface CharacterRecord {
  /** Character id. */
  id: string;
  /** Manga id. */
  mangaId: string;
  /** Name. */
  name: string;
  /** Description. */
  description: string;
  /** Created timestamp. */
  createdAt: string;
}

/** SQLite manga store. */
export class SqliteMangaStore {
  /** Database connection. */
  private readonly database: DatabaseSync;

  /**
   * Creates the store.
   *
   * @param database - Database connection.
   */
  constructor(database: DatabaseSync) {
    this.database = database;
  }

  /**
   * Creates a manga.
   *
   * @param input - Manga fields.
   * @param input.ownerId - Owner id.
   * @param input.title - Title.
   * @param input.synopsis - Synopsis.
   * @returns The created manga.
   */
  createManga(input: { ownerId: string; title: string; synopsis: string }): MangaRecord {
    // Build manga record
    const now = new Date().toISOString();
    const manga: MangaRecord = {
      id: randomUUID(),
      ownerId: input.ownerId,
      title: input.title.trim(),
      synopsis: input.synopsis.trim(),
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    };
    // Insert manga
    this.database
      .prepare(
        'INSERT INTO mangas (id, owner_id, title, synopsis, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        manga.id,
        manga.ownerId,
        manga.title,
        manga.synopsis,
        manga.status,
        manga.createdAt,
        manga.updatedAt
      );
    return manga;
  }

  /**
   * Lists mangas by owner.
   *
   * @param ownerId - Owner id.
   * @returns Mangas.
   */
  listByOwner(ownerId: string): MangaRecord[] {
    // Query mangas
    const rows = this.database
      .prepare(
        'SELECT id, owner_id, title, synopsis, status, created_at, updated_at FROM mangas WHERE owner_id = ? ORDER BY created_at DESC'
      )
      .all(ownerId) as Array<{
      id: string;
      owner_id: string;
      title: string;
      synopsis: string;
      status: string;
      created_at: string;
      updated_at: string;
    }>;
    return rows.map((row) => ({
      id: row.id,
      ownerId: row.owner_id,
      title: row.title,
      synopsis: row.synopsis,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  /**
   * Finds a manga by id.
   *
   * @param mangaId - Manga id.
   * @returns Manga or null.
   */
  findById(mangaId: string): MangaRecord | null {
    // Query manga
    const row = this.database
      .prepare(
        'SELECT id, owner_id, title, synopsis, status, created_at, updated_at FROM mangas WHERE id = ?'
      )
      .get(mangaId) as
      | {
          id: string;
          owner_id: string;
          title: string;
          synopsis: string;
          status: string;
          created_at: string;
          updated_at: string;
        }
      | undefined;
    if (!row) {
      return null;
    }
    return {
      id: row.id,
      ownerId: row.owner_id,
      title: row.title,
      synopsis: row.synopsis,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  /**
   * Creates a character.
   *
   * @param input - Character fields.
   * @param input.mangaId - Manga id.
   * @param input.name - Name.
   * @param input.description - Description.
   * @returns Character or null.
   */
  createCharacter(input: {
    mangaId: string;
    name: string;
    description: string;
  }): CharacterRecord | null {
    // Ensure manga exists
    const manga = this.findById(input.mangaId);
    if (!manga) {
      return null;
    }
    // Build character
    const character: CharacterRecord = {
      id: randomUUID(),
      mangaId: input.mangaId,
      name: input.name.trim(),
      description: input.description.trim(),
      createdAt: new Date().toISOString(),
    };
    // Insert character
    this.database
      .prepare(
        'INSERT INTO characters (id, manga_id, name, description, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(
        character.id,
        character.mangaId,
        character.name,
        character.description,
        character.createdAt
      );
    return character;
  }

  /**
   * Lists characters for a manga.
   *
   * @param mangaId - Manga id.
   * @returns Characters.
   */
  listCharacters(mangaId: string): CharacterRecord[] {
    // Query characters
    const rows = this.database
      .prepare(
        'SELECT id, manga_id, name, description, created_at FROM characters WHERE manga_id = ? ORDER BY created_at ASC'
      )
      .all(mangaId) as Array<{
      id: string;
      manga_id: string;
      name: string;
      description: string;
      created_at: string;
    }>;
    return rows.map((row) => ({
      id: row.id,
      mangaId: row.manga_id,
      name: row.name,
      description: row.description,
      createdAt: row.created_at,
    }));
  }

  /**
   * Deletes a manga.
   *
   * @param mangaId - Manga id.
   */
  deleteManga(mangaId: string): void {
    // Delete characters
    this.database.prepare('DELETE FROM characters WHERE manga_id = ?').run(mangaId);
    // Delete manga
    this.database.prepare('DELETE FROM mangas WHERE id = ?').run(mangaId);
  }

  /**
   * Deletes a character.
   *
   * @param mangaId - Manga id.
   * @param characterId - Character id.
   */
  deleteCharacter(mangaId: string, characterId: string): void {
    // Delete character
    this.database
      .prepare('DELETE FROM characters WHERE id = ? AND manga_id = ?')
      .run(characterId, mangaId);
  }
}
