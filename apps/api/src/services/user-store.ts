import { randomUUID } from 'node:crypto';

/** A user record as stored by the API (password hash never leaves the store). */
export interface UserRecord {
  /** Stable unique identifier. */
  id: string;
  /** Normalized email address. */
  email: string;
  /** Public display name. */
  displayName: string;
  /** Bcrypt password hash. */
  passwordHash: string;
  /** ISO timestamp of creation. */
  createdAt: string;
}

/** Public user shape returned to clients. */
export interface PublicUser {
  /** Stable unique identifier. */
  id: string;
  /** Normalized email address. */
  email: string;
  /** Public display name. */
  displayName: string;
  /** ISO timestamp of creation. */
  createdAt: string;
}

/**
 * Strips secrets from a user record.
 *
 * @param user - Stored user record.
 * @returns The public user shape.
 */
export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    createdAt: user.createdAt,
  };
}

/**
 * In-memory user store for the P0 API foundation.
 * Replace with a Prisma/Postgres repository when Level 1 DB lands.
 */
export class InMemoryUserStore {
  /** Users indexed by normalized email. */
  private readonly usersByEmail = new Map<string, UserRecord>();

  /**
   * Finds a user by email.
   *
   * @param email - Email address to look up (normalized internally).
   * @returns The matching user record, or null.
   */
  findByEmail(email: string): UserRecord | null {
    // Normalize the email so lookups are case-insensitive
    const key = email.trim().toLowerCase();
    return this.usersByEmail.get(key) ?? null;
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
    // Store the record keyed by normalized email
    this.usersByEmail.set(email, user);
    return user;
  }

  /**
   * Returns the number of stored users (useful for tests/health).
   *
   * @returns The user count.
   */
  size(): number {
    return this.usersByEmail.size;
  }
}
