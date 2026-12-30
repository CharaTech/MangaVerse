import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

/** AI job record. */
export interface AiJobRecord {
  /** Job id. */
  id: string;
  /** Owner id. */
  ownerId: string;
  /** Provider name. */
  provider: string;
  /** Job kind. */
  kind: string;
  /** Prompt. */
  prompt: string;
  /** Status. */
  status: 'queued' | 'running' | 'completed' | 'failed' | 'not_configured';
  /** Result URL. */
  resultUrl: string | null;
  /** Error message. */
  error: string | null;
  /** Created timestamp. */
  createdAt: string;
  /** Updated timestamp. */
  updatedAt: string;
}

/** AI job store interface. */
export interface AiJobStore {
  /**
   * Creates a job.
   *
   * @param input - Job input.
   * @param input.ownerId
   * @param input.provider
   * @param input.kind
   * @param input.prompt
   * @param input.status
   * @param input.error
   * @returns Job record.
   */
  create(input: {
    ownerId: string;
    provider: string;
    kind: string;
    prompt: string;
    status: AiJobRecord['status'];
    error?: string | null;
  }): AiJobRecord;
  /**
   * Updates a job.
   *
   * @param id - Job id.
   * @param patch - Fields to update.
   * @returns Updated job or null.
   */
  update(
    id: string,
    patch: Partial<Pick<AiJobRecord, 'status' | 'resultUrl' | 'error'>>
  ): AiJobRecord | null;
  /**
   * Finds a job by id.
   *
   * @param id - Job id.
   * @returns Job or null.
   */
  findById(id: string): AiJobRecord | null;
  /**
   * Lists jobs by owner.
   *
   * @param ownerId - Owner id.
   * @returns Jobs.
   */
  listByOwner(ownerId: string): AiJobRecord[];
}

/** In-memory AI job store. */
export class InMemoryAiJobStore implements AiJobStore {
  /** Jobs by id. */
  private readonly jobs = new Map<string, AiJobRecord>();

  /**
   * Creates a job.
   *
   * @param input - Job input.
   * @param input.ownerId
   * @param input.provider
   * @param input.kind
   * @param input.prompt
   * @param input.status
   * @param input.error
   * @returns Job record.
   */
  create(input: {
    ownerId: string;
    provider: string;
    kind: string;
    prompt: string;
    status: AiJobRecord['status'];
    error?: string | null;
  }): AiJobRecord {
    // Build job record
    const now = new Date().toISOString();
    const job: AiJobRecord = {
      id: randomUUID(),
      ownerId: input.ownerId,
      provider: input.provider,
      kind: input.kind,
      prompt: input.prompt,
      status: input.status,
      resultUrl: null,
      error: input.error ?? null,
      createdAt: now,
      updatedAt: now,
    };
    // Store job
    this.jobs.set(job.id, job);
    return job;
  }

  /**
   * Updates a job.
   *
   * @param id - Job id.
   * @param patch - Patch.
   * @returns Updated job or null.
   */
  update(
    id: string,
    patch: Partial<Pick<AiJobRecord, 'status' | 'resultUrl' | 'error'>>
  ): AiJobRecord | null {
    // Find job
    const existing = this.jobs.get(id);
    if (!existing) {
      return null;
    }
    // Merge patch
    const updated: AiJobRecord = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    // Store updated job
    this.jobs.set(id, updated);
    return updated;
  }

  /**
   * Finds a job by id.
   *
   * @param id - Job id.
   * @returns Job or null.
   */
  findById(id: string): AiJobRecord | null {
    return this.jobs.get(id) ?? null;
  }

  /**
   * Lists jobs by owner.
   *
   * @param ownerId - Owner id.
   * @returns Jobs.
   */
  listByOwner(ownerId: string): AiJobRecord[] {
    // Filter jobs by owner
    return Array.from(this.jobs.values())
      .filter((job) => job.ownerId === ownerId)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }
}

/** SQLite AI job store. */
export class SqliteAiJobStore implements AiJobStore {
  /** Database connection. */
  private readonly database: DatabaseSync;

  /**
   * Creates store.
   *
   * @param database - Database connection.
   */
  constructor(database: DatabaseSync) {
    this.database = database;
  }

  /**
   * Creates a job.
   *
   * @param input - Job input.
   * @param input.ownerId
   * @param input.provider
   * @param input.kind
   * @param input.prompt
   * @param input.status
   * @param input.error
   * @returns Job record.
   */
  create(input: {
    ownerId: string;
    provider: string;
    kind: string;
    prompt: string;
    status: AiJobRecord['status'];
    error?: string | null;
  }): AiJobRecord {
    // Build job record
    const now = new Date().toISOString();
    const job: AiJobRecord = {
      id: randomUUID(),
      ownerId: input.ownerId,
      provider: input.provider,
      kind: input.kind,
      prompt: input.prompt,
      status: input.status,
      resultUrl: null,
      error: input.error ?? null,
      createdAt: now,
      updatedAt: now,
    };
    // Insert job
    this.database
      .prepare(
        `INSERT INTO ai_jobs (id, owner_id, provider, kind, prompt, status, result_url, error, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        job.id,
        job.ownerId,
        job.provider,
        job.kind,
        job.prompt,
        job.status,
        job.resultUrl,
        job.error,
        job.createdAt,
        job.updatedAt
      );
    return job;
  }

  /**
   * Updates a job.
   *
   * @param id - Job id.
   * @param patch - Patch.
   * @returns Updated job or null.
   */
  update(
    id: string,
    patch: Partial<Pick<AiJobRecord, 'status' | 'resultUrl' | 'error'>>
  ): AiJobRecord | null {
    // Find existing job
    const existing = this.findById(id);
    if (!existing) {
      return null;
    }
    // Merge patch
    const updated: AiJobRecord = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    // Update job row
    this.database
      .prepare(
        'UPDATE ai_jobs SET status = ?, result_url = ?, error = ?, updated_at = ? WHERE id = ?'
      )
      .run(updated.status, updated.resultUrl, updated.error, updated.updatedAt, updated.id);
    return updated;
  }

  /**
   * Finds a job by id.
   *
   * @param id - Job id.
   * @returns Job or null.
   */
  findById(id: string): AiJobRecord | null {
    // Query job
    const row = this.database
      .prepare(
        'SELECT id, owner_id, provider, kind, prompt, status, result_url, error, created_at, updated_at FROM ai_jobs WHERE id = ?'
      )
      .get(id) as
      | {
          id: string;
          owner_id: string;
          provider: string;
          kind: string;
          prompt: string;
          status: AiJobRecord['status'];
          result_url: string | null;
          error: string | null;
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
      provider: row.provider,
      kind: row.kind,
      prompt: row.prompt,
      status: row.status,
      resultUrl: row.result_url,
      error: row.error,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  /**
   * Lists jobs by owner.
   *
   * @param ownerId - Owner id.
   * @returns Jobs.
   */
  listByOwner(ownerId: string): AiJobRecord[] {
    // Query jobs
    const rows = this.database
      .prepare(
        'SELECT id, owner_id, provider, kind, prompt, status, result_url, error, created_at, updated_at FROM ai_jobs WHERE owner_id = ? ORDER BY created_at DESC'
      )
      .all(ownerId) as Array<{
      id: string;
      owner_id: string;
      provider: string;
      kind: string;
      prompt: string;
      status: AiJobRecord['status'];
      result_url: string | null;
      error: string | null;
      created_at: string;
      updated_at: string;
    }>;
    return rows.map((row) => ({
      id: row.id,
      ownerId: row.owner_id,
      provider: row.provider,
      kind: row.kind,
      prompt: row.prompt,
      status: row.status,
      resultUrl: row.result_url,
      error: row.error,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }
}
