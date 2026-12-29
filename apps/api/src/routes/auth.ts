import type { Request, Response } from 'express';
import { Router } from 'express';
import { z } from 'zod';

import type { UserStore } from '../app.js';
import type { ApiConfig } from '../config.js';
import { AppError, badRequest, conflict, unauthorized } from '../errors.js';
import {
  hashPassword,
  issueAuthTokens,
  verifyAccessToken,
  verifyRefreshToken,
  verifyPassword,
} from '../services/auth.js';
import { toPublicUser } from '../services/user-store.js';

/** Request body schema for registration. */
const registerSchema = z.object({
  email: z.string().email(),
  displayName: z.string().min(2).max(60),
  password: z.string().min(8).max(128),
});

/** Request body schema for login. */
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

/**
 * Builds the auth router (register/login/me).
 *
 * @param config - Runtime configuration for token signing.
 * @param users - User store used for persistence.
 * @returns The configured auth router.
 */
export function createAuthRouter(config: ApiConfig, users: UserStore): Router {
  // Create an isolated router for auth endpoints
  const router = Router();

  // Register a new user and return an access token
  router.post('/register', async (request: Request, response: Response) => {
    // Validate the request body against the registration schema
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues[0]?.message ?? 'Invalid registration payload.');
    }

    // Reject duplicate accounts for the same email
    const existing = users.findByEmail(parsed.data.email);
    if (existing) {
      throw conflict('An account with this email already exists.');
    }

    // Hash the password before storing the user record
    const passwordHash = await hashPassword(parsed.data.password);
    // Persist the new user in the store
    const user = users.create({
      email: parsed.data.email,
      displayName: parsed.data.displayName,
      passwordHash,
    });
    // Issue auth tokens for the newly registered user
    const issued = issueAuthTokens({ sub: user.id, email: user.email }, config);
    // Return the created user and tokens (token kept for client compat)
    response.status(201).json({
      user: toPublicUser(user),
      token: issued.accessToken,
      ...issued,
    });
  });

  // Authenticate an existing user and return an access token
  router.post('/login', async (request: Request, response: Response) => {
    // Validate the request body against the login schema
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues[0]?.message ?? 'Invalid login payload.');
    }

    // Look up the account by normalized email
    const user = users.findByEmail(parsed.data.email);
    if (!user) {
      throw unauthorized('Invalid email or password.');
    }

    // Verify the supplied password against the stored hash
    const matches = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!matches) {
      throw unauthorized('Invalid email or password.');
    }

    // Issue auth tokens for the authenticated user
    const issued = issueAuthTokens({ sub: user.id, email: user.email }, config);
    // Return the authenticated user and tokens (token kept for client compat)
    response.json({ user: toPublicUser(user), token: issued.accessToken, ...issued });
  });

  // Return the authenticated user's identity from a bearer token
  router.get('/me', (request: Request, response: Response) => {
    // Read the bearer token from the Authorization header
    const header = request.header('authorization') ?? '';
    // Extract the token from the "Bearer <token>" scheme
    const match = /^Bearer\s+(.+)$/i.exec(header);
    const token = match?.[1];
    if (!token) {
      throw unauthorized('Missing bearer token.');
    }

    try {
      // Verify the token and extract its identity claims
      const claims = verifyAccessToken(token, config);
      // Resolve the user record referenced by the token subject
      const user = users.findByEmail(claims.email);
      if (!user || user.id !== claims.sub) {
        throw unauthorized('Account not found for token.');
      }
      // Return the resolved public user
      response.json({ user: toPublicUser(user) });
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw unauthorized('Invalid or expired token.');
    }
  });

  // Exchange a refresh token for a new access token
  router.post('/refresh', (request: Request, response: Response) => {
    // Validate the refresh payload
    const body = z.object({ refreshToken: z.string().min(1) }).safeParse(request.body);
    if (!body.success) {
      throw badRequest('Missing refresh token.');
    }
    try {
      // Verify the refresh token and extract identity claims
      const claims = verifyRefreshToken(body.data.refreshToken, config);
      // Resolve the user record referenced by the token subject
      const user = users.findByEmail(claims.email);
      if (!user || user.id !== claims.sub) {
        throw unauthorized('Account not found for token.');
      }
      // Issue fresh auth tokens
      const issued = issueAuthTokens({ sub: user.id, email: user.email }, config);
      // Return the refreshed tokens
      response.json({ user: toPublicUser(user), token: issued.accessToken, ...issued });
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw unauthorized('Invalid or expired refresh token.');
    }
  });

  return router;
}
