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

/** Result of issuing auth tokens. */
export interface IssuedAuthTokens {
  /** Access token. */
  accessToken: string;
  /** Refresh token. */
  refreshToken: string;
  /** Access token lifetime in seconds. */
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
  const token = jwt.sign({ ...claims, tokenType: 'access' }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: config.jwtExpiresInSeconds,
  });
  return { token, expiresInSeconds: config.jwtExpiresInSeconds };
}

/**
 * Issues access and refresh tokens for an authenticated user.
 *
 * @param claims - Claims to embed in the tokens.
 * @param config - Runtime configuration providing the signing secret.
 * @returns The signed auth tokens.
 */
export function issueAuthTokens(claims: AccessTokenClaims, config: ApiConfig): IssuedAuthTokens {
  // Issue the short-lived access token
  const access = issueAccessToken(claims, config);
  // Issue a longer-lived refresh token
  const refreshToken = jwt.sign({ ...claims, tokenType: 'refresh' }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: config.jwtExpiresInSeconds * 24 * 7,
  });
  return {
    accessToken: access.token,
    refreshToken,
    expiresInSeconds: access.expiresInSeconds,
  };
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

/**
 * Verifies and decodes a refresh token.
 *
 * @param token - Signed JWT string.
 * @param config - Runtime configuration providing the signing secret.
 * @returns The decoded identity claims.
 */
export function verifyRefreshToken(token: string, config: ApiConfig): AccessTokenClaims {
  // Verify signature and expiry, then extract the identity claims
  const decoded = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  if (typeof decoded === 'string' || decoded['tokenType'] !== 'refresh') {
    throw new Error('Invalid token payload');
  }
  return { sub: String(decoded.sub), email: String(decoded['email']) };
}
