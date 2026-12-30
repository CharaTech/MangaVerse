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
    CREATE TABLE IF NOT EXISTS pages (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      page_index INTEGER NOT NULL,
      title TEXT NOT NULL,
      drawing_data TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id)
    );
    CREATE TABLE IF NOT EXISTS panels (
      id TEXT PRIMARY KEY,
      page_id TEXT NOT NULL,
      panel_order INTEGER NOT NULL,
      x REAL NOT NULL,
      y REAL NOT NULL,
      width REAL NOT NULL,
      height REAL NOT NULL,
      prompt TEXT NOT NULL DEFAULT '',
      dialogue TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (page_id) REFERENCES pages(id)
    );
  `);
  // Add dialogue column for existing databases
  try {
    // Migrate existing panel tables to include dialogue
    database.exec("ALTER TABLE panels ADD COLUMN dialogue TEXT NOT NULL DEFAULT ''");
  } catch {
    // Column already exists
  }
  // Add drawing_data column for existing databases
  try {
    // Migrate existing page tables to include drawing data
    database.exec('ALTER TABLE pages ADD COLUMN drawing_data TEXT');
  } catch {
    // Column already exists
  }
  // Create manga/character tables
  database.exec(`
    CREATE TABLE IF NOT EXISTS mangas (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      title TEXT NOT NULL,
      synopsis TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (owner_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS characters (
      id TEXT PRIMARY KEY,
      manga_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (manga_id) REFERENCES mangas(id)
    );
  `);
  // Create AI jobs table
  database.exec(`
    CREATE TABLE IF NOT EXISTS ai_jobs (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      kind TEXT NOT NULL,
      prompt TEXT NOT NULL,
      status TEXT NOT NULL,
      result_url TEXT,
      error TEXT,
      project_id TEXT,
      page_id TEXT,
      panel_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (owner_id) REFERENCES users(id)
    );
  `);
  // Add AI job linkage columns for existing databases
  try {
    // Migrate existing AI jobs table
    database.exec('ALTER TABLE ai_jobs ADD COLUMN project_id TEXT');
  } catch {
    // Column already exists
  }
  try {
    // Migrate existing AI jobs table
    database.exec('ALTER TABLE ai_jobs ADD COLUMN page_id TEXT');
  } catch {
    // Column already exists
  }
  try {
    // Migrate existing AI jobs table
    database.exec('ALTER TABLE ai_jobs ADD COLUMN panel_id TEXT');
  } catch {
    // Column already exists
  }
  // Create provenance anchors table
  database.exec(`
    CREATE TABLE IF NOT EXISTS provenance_anchors (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      chain TEXT NOT NULL,
      hash TEXT NOT NULL,
      status TEXT NOT NULL,
      tx_id TEXT,
      error TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (owner_id) REFERENCES users(id),
      FOREIGN KEY (project_id) REFERENCES projects(id)
    );
  `);
  return database;
}
