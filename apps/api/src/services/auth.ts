import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import type { ApiConfig } from '../config.js';

/** Claims carried inside a MangaVerse access token. */
export interface AccessTokenClaims {
  /** Subject: the authenticated user's id. */
  sub: string;
  /** User email, for display convenience. */
  email: string;
}

/** Result of issuing an access token. */
export interface IssuedToken {
  /** Signed JWT string. */
  token: string;
  /** Lifetime in seconds. */
  expiresInSeconds: number;
}

/**
 * Hashes a plaintext password for storage.
 *
 * @param password - Plaintext password to hash.
 * @returns The bcrypt hash.
 */
export async function hashPassword(password: string): Promise<string> {
  // Hash with a cost factor that is safe for dev and test runtimes
  const hash = await bcrypt.hash(password, 10);
  return hash;
}

/**
 * Verifies a plaintext password against a stored hash.
 *
 * @param password - Plaintext password to verify.
 * @param passwordHash - Stored bcrypt hash.
 * @returns True when the password matches.
 */
export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  // Compare the candidate password against the stored bcrypt hash
  const matches = await bcrypt.compare(password, passwordHash);
  return matches;
}

/**
 * Issues a signed access token for an authenticated user.
 *
 * @param claims - Claims to embed in the token.
 * @param config - Runtime configuration providing the signing secret.
 * @returns The signed token and its lifetime.
 */
export function issueAccessToken(claims: AccessTokenClaims, config: ApiConfig): IssuedToken {
  // Sign a compact access token carrying the user identity claims
  const token = jwt.sign({ ...claims }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: config.jwtExpiresInSeconds,
  });
  return { token, expiresInSeconds: config.jwtExpiresInSeconds };
}

/**
 * Verifies and decodes an access token.
 *
 * @param token - Signed JWT string.
 * @param config - Runtime configuration providing the signing secret.
 * @returns The decoded identity claims.
 */
export function verifyAccessToken(token: string, config: ApiConfig): AccessTokenClaims {
  // Verify signature and expiry, then extract the identity claims
  const decoded = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  if (typeof decoded === 'string') {
    throw new Error('Invalid token payload');
  }
  return { sub: String(decoded.sub), email: String(decoded['email']) };
}
