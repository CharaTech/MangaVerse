import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

import type { EvolutionSignalRecord, ProjectRecord } from './project-store.js';

/** Project row shape from SQLite. */
interface ProjectRow {
  id: string;
  owner_id: string;
  title: string;
  premise: string;
  style: string;
  content_hash: string | null;
  provenance_status: string;
  chain_id: string | null;
  token_id: string | null;
  created_at: string;
  updated_at: string;
}

/** Signal row shape from SQLite. */
interface SignalRow {
  id: string;
  project_id: string;
  kind: string;
  note: string;
  created_at: string;
}

/**
 * Maps a project row to a record.
 *
 * @param row - Database row.
 * @returns The project record.
 */
function mapProject(row: ProjectRow): ProjectRecord {
  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    premise: row.premise,
    style: row.style,
    contentHash: row.content_hash,
    provenanceStatus: row.provenance_status as ProjectRecord['provenanceStatus'],
    chainId: row.chain_id,
    tokenId: row.token_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Maps a signal row to a record.
 *
 * @param row - Database row.
 * @returns The signal record.
 */
function mapSignal(row: SignalRow): EvolutionSignalRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    kind: row.kind,
    note: row.note,
    createdAt: row.created_at,
  };
}

/**
 * SQLite-backed project store for persistent P0 studio data.
 */
export class SqliteProjectStore {
  /** Database connection. */
  private readonly database: DatabaseSync;

  /**
   * Creates the store.
   *
   * @param database - Initialized SQLite database.
   */
  constructor(database: DatabaseSync) {
    this.database = database;
  }

  /**
   * Creates a new project for an owner.
   *
   * @param input - Project creation fields.
   * @param input.ownerId - Owner user id.
   * @param input.title - Project title.
   * @param input.premise - Short premise.
   * @param input.style - Style direction.
   * @returns The created project.
   */
  create(input: { ownerId: string; title: string; premise: string; style: string }): ProjectRecord {
    // Build the project record with generated identity and timestamps
    const now = new Date().toISOString();
    const project: ProjectRecord = {
      id: randomUUID(),
      ownerId: input.ownerId,
      title: input.title.trim(),
      premise: input.premise.trim(),
      style: input.style.trim(),
      contentHash: null,
      provenanceStatus: 'local',
      chainId: null,
      tokenId: null,
      createdAt: now,
      updatedAt: now,
    };
    // Insert the project row
    this.database
      .prepare(
        `INSERT INTO projects (id, owner_id, title, premise, style, content_hash, provenance_status, chain_id, token_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        project.id,
        project.ownerId,
        project.title,
        project.premise,
        project.style,
        project.contentHash,
        project.provenanceStatus,
        project.chainId,
        project.tokenId,
        project.createdAt,
        project.updatedAt
      );
    return project;
  }

  /**
   * Lists projects owned by a user, newest first.
   *
   * @param ownerId - Owner user id.
   * @returns The owner's projects.
   */
  listByOwner(ownerId: string): ProjectRecord[] {
    // Query projects for the owner ordered by most recently updated
    const rows = this.database
      .prepare(
        `SELECT id, owner_id, title, premise, style, content_hash, provenance_status, chain_id, token_id, created_at, updated_at
         FROM projects WHERE owner_id = ? ORDER BY updated_at DESC`
      )
      .all(ownerId) as unknown as ProjectRow[];
    return rows.map(mapProject);
  }

  /**
   * Finds a project by id.
   *
   * @param projectId - Project id.
   * @returns The project, or null.
   */
  findById(projectId: string): ProjectRecord | null {
    // Query the project by id
    const row = this.database
      .prepare(
        `SELECT id, owner_id, title, premise, style, content_hash, provenance_status, chain_id, token_id, created_at, updated_at
         FROM projects WHERE id = ?`
      )
      .get(projectId) as unknown as ProjectRow | undefined;
    return row ? mapProject(row) : null;
  }

  /**
   * Appends an evolution signal to a project.
   *
   * @param input - Signal fields.
   * @param input.projectId - Project id.
   * @param input.kind - Signal kind.
   * @param input.note - Human-readable note.
   * @returns The created signal, or null when the project does not exist.
   */
  addSignal(input: {
    projectId: string;
    kind: string;
    note: string;
  }): EvolutionSignalRecord | null {
    // Resolve the target project before recording the signal
    const project = this.findById(input.projectId);
    if (!project) {
      return null;
    }
    // Build the signal record
    const signal: EvolutionSignalRecord = {
      id: randomUUID(),
      projectId: input.projectId,
      kind: input.kind.trim(),
      note: input.note.trim(),
      createdAt: new Date().toISOString(),
    };
    // Insert the signal row
    this.database
      .prepare(
        'INSERT INTO evolution_signals (id, project_id, kind, note, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(signal.id, signal.projectId, signal.kind, signal.note, signal.createdAt);
    // Touch the project update timestamp
    this.database
      .prepare('UPDATE projects SET updated_at = ? WHERE id = ?')
      .run(signal.createdAt, signal.projectId);
    return signal;
  }

  /**
   * Lists evolution signals for a project, newest first.
   *
   * @param projectId - Project id.
   * @returns The project's evolution signals.
   */
  listSignals(projectId: string): EvolutionSignalRecord[] {
    // Query signals for the project ordered newest first
    const rows = this.database
      .prepare(
        'SELECT id, project_id, kind, note, created_at FROM evolution_signals WHERE project_id = ? ORDER BY created_at DESC'
      )
      .all(projectId) as unknown as SignalRow[];
    return rows.map(mapSignal);
  }

  /**
   * Updates a project's provenance metadata.
   *
   * @param projectId - Project id.
   * @param provenance - Provenance fields to set.
   * @param provenance.contentHash
   * @param provenance.provenanceStatus
   * @param provenance.chainId
   * @param provenance.tokenId
   * @returns The updated project, or null.
   */
  setProvenance(
    projectId: string,
    provenance: {
      contentHash: string | null;
      provenanceStatus: ProjectRecord['provenanceStatus'];
      chainId: string | null;
      tokenId: string | null;
    }
  ): ProjectRecord | null {
    // Resolve the project
    const project = this.findById(projectId);
    if (!project) {
      return null;
    }
    // Update provenance metadata
    const updatedAt = new Date().toISOString();
    // Persist provenance fields
    this.database
      .prepare(
        `UPDATE projects
         SET content_hash = ?, provenance_status = ?, chain_id = ?, token_id = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        provenance.contentHash,
        provenance.provenanceStatus,
        provenance.chainId,
        provenance.tokenId,
        updatedAt,
        projectId
      );
    return this.findById(projectId);
  }
}
