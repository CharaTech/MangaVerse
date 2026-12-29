import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * Opens (and initializes) the MangaVerse SQLite database.
 *
 * @param filename - Database file path, or ':memory:'.
 * @returns The initialized database connection.
 */
export function openDatabase(filename: string): DatabaseSync {
  if (filename !== ':memory:') {
    // Ensure the parent directory exists for file-backed databases
    mkdirSync(dirname(filename), { recursive: true });
  }

  // Open the SQLite database
  const database = new DatabaseSync(filename);
  // Enforce foreign key constraints
  database.exec('PRAGMA foreign_keys = ON;');
  // Create tables when they do not exist
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      title TEXT NOT NULL,
      premise TEXT NOT NULL DEFAULT '',
      style TEXT NOT NULL DEFAULT 'ink',
      content_hash TEXT,
      provenance_status TEXT NOT NULL DEFAULT 'local',
      chain_id TEXT,
      token_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (owner_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS evolution_signals (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id)
    );
  `);
  return database;
}
