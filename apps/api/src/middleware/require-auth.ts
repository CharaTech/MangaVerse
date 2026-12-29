import type { NextFunction, Request, Response } from 'express';

import type { ApiConfig } from '../config.js';
import { unauthorized } from '../errors.js';
import { verifyAccessToken } from '../services/auth.js';
import type { AccessTokenClaims } from '../services/auth.js';

/** Request shape extended with authenticated identity claims. */
export interface AuthenticatedRequest extends Request {
  /** Verified access-token claims. */
  auth?: AccessTokenClaims;
}

/**
 * Creates middleware that requires a valid bearer access token.
 *
 * @param config - Runtime configuration providing the signing secret.
 * @returns Express middleware that authenticates the request.
 */
export function requireAuth(config: ApiConfig) {
  /**
   * Validates the bearer token and attaches claims to the request.
   *
   * @param request - Incoming request.
   * @param _response - Outgoing response (unused).
   * @param next - Advances the middleware chain.
   */
  return function authenticate(
    request: AuthenticatedRequest,
    _response: Response,
    next: NextFunction
  ): void {
    // Read the bearer token from the Authorization header
    const header = request.header('authorization') ?? '';
    // Extract the token from the "Bearer <token>" scheme
    const match = /^Bearer\s+(.+)$/i.exec(header);
    const token = match?.[1];
    if (!token) {
      // Reject the request when no bearer token is present
      next(unauthorized('Missing bearer token.'));
      return;
    }

    try {
      // Verify the token and attach its claims to the request
      const claims = verifyAccessToken(token, config);
      request.auth = claims;
      // Continue to the protected handler
      next();
    } catch {
      // Reject invalid or expired tokens
      next(unauthorized('Invalid or expired token.'));
    }
  };
}
