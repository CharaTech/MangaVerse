import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

import type { UserRecord } from './user-store.js';

/**
 * SQLite-backed user store for persistent P0 auth.
 */
export class SqliteUserStore {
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
   * Finds a user by email.
   *
   * @param email - Email address to look up (normalized internally).
   * @returns The matching user record, or null.
   */
  findByEmail(email: string): UserRecord | null {
    // Normalize the email so lookups are case-insensitive
    const key = email.trim().toLowerCase();
    // Query the user row by normalized email
    const row = this.database
      .prepare(
        'SELECT id, email, display_name, password_hash, created_at FROM users WHERE email = ?'
      )
      .get(key) as
      | {
          id: string;
          email: string;
          display_name: string;
          password_hash: string;
          created_at: string;
        }
      | undefined;
    if (!row) {
      return null;
    }
    return {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      passwordHash: row.password_hash,
      createdAt: row.created_at,
    };
  }

  /**
   * Creates and stores a new user record.
   *
   * @param input - User fields required for creation.
   * @param input.email - Email address.
   * @param input.displayName - Public display name.
   * @param input.passwordHash - Pre-hashed password.
   * @returns The newly created user record.
   */
  create(input: { email: string; displayName: string; passwordHash: string }): UserRecord {
    // Normalize the email for consistent storage and lookup
    const email = input.email.trim().toLowerCase();
    // Build the persisted user record with a generated id and timestamp
    const user: UserRecord = {
      id: randomUUID(),
      email,
      displayName: input.displayName.trim(),
      passwordHash: input.passwordHash,
      createdAt: new Date().toISOString(),
    };
    // Insert the user row
    this.database
      .prepare(
        'INSERT INTO users (id, email, display_name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(user.id, user.email, user.displayName, user.passwordHash, user.createdAt);
    return user;
  }

  /**
   * Returns the number of stored users (useful for tests/health).
   *
   * @returns The user count.
   */
  size(): number {
    // Count user rows
    const row = this.database.prepare('SELECT COUNT(*) AS count FROM users').get() as {
      count: number;
    };
    return Number(row.count);
  }
}
