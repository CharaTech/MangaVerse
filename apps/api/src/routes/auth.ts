import type { Request, Response } from 'express';
import { Router } from 'express';
import { z } from 'zod';

import type { ApiConfig } from '../config.js';
import { AppError, badRequest, conflict, unauthorized } from '../errors.js';
import {
  hashPassword,
  issueAccessToken,
  verifyAccessToken,
  verifyPassword,
} from '../services/auth.js';
import { InMemoryUserStore, toPublicUser } from '../services/user-store.js';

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
 * Builds the auth router (register/login/me) backed by an in-memory store.
 * Swap the store for a DB repository when Level 1 persistence lands.
 *
 * @param config - Runtime configuration for token signing.
 * @param users - User store used for persistence.
 * @returns The configured auth router.
 */
export function createAuthRouter(config: ApiConfig, users: InMemoryUserStore): Router {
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
    // Issue an access token for the newly registered user
    const issued = issueAccessToken({ sub: user.id, email: user.email }, config);
    // Return the created user and access token
    response.status(201).json({ user: toPublicUser(user), ...issued });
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

    // Issue an access token for the authenticated user
    const issued = issueAccessToken({ sub: user.id, email: user.email }, config);
    // Return the authenticated user and access token
    response.json({ user: toPublicUser(user), ...issued });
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

  return router;
}
