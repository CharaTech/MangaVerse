import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

/** Anchor record. */
export interface AnchorRecord {
  /** Id. */
  id: string;
  /** Owner id. */
  ownerId: string;
  /** Project id. */
  projectId: string;
  /** Chain. */
  chain: 'algorand' | 'hedera';
  /** Hash. */
  hash: string;
  /** Status. */
  status: 'not_configured' | 'pending' | 'anchored' | 'failed';
  /** Tx id. */
  txId: string | null;
  /** Error. */
  error: string | null;
  /** Created at. */
  createdAt: string;
}

/** Anchor store. */
export class SqliteAnchorStore {
  /** DB. */
  private readonly db: DatabaseSync;

  /**
   * Creates store.
   *
   * @param db - Database.
   */
  constructor(db: DatabaseSync) {
    this.db = db;
  }

  /**
   * Lists anchors.
   *
   * @param ownerId - Owner id.
   * @returns Anchors.
   */
  listByOwner(ownerId: string): AnchorRecord[] {
    // Query anchors
    const rows = this.db
      .prepare(
        'SELECT id, owner_id, project_id, chain, hash, status, tx_id, error, created_at FROM provenance_anchors WHERE owner_id = ? ORDER BY created_at DESC'
      )
      .all(ownerId) as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: String(row['id']),
      ownerId: String(row['owner_id']),
      projectId: String(row['project_id']),
      chain: row['chain'] as AnchorRecord['chain'],
      hash: String(row['hash']),
      status: row['status'] as AnchorRecord['status'],
      txId: row['tx_id'] ? String(row['tx_id']) : null,
      error: row['error'] ? String(row['error']) : null,
      createdAt: String(row['created_at']),
    }));
  }

  /**
   * Creates anchor.
   *
   * @param input - Input.
   * @returns Anchor.
   */
  create(input: Omit<AnchorRecord, 'id' | 'createdAt'>): AnchorRecord {
    // Build record
    const record: AnchorRecord = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      ...input,
    };
    // Insert record
    this.db
      .prepare(
        'INSERT INTO provenance_anchors (id, owner_id, project_id, chain, hash, status, tx_id, error, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        record.id,
        record.ownerId,
        record.projectId,
        record.chain,
        record.hash,
        record.status,
        record.txId,
        record.error,
        record.createdAt
      );
    return record;
  }
}
