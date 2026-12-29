import type { NextFunction, Request, Response } from 'express';

import { AppError } from '../errors.js';

/** Standard JSON error body returned by the API. */
interface ErrorBody {
  /** Machine-readable error code. */
  code: string;
  /** Human-readable error message. */
  message: string;
}

/**
 * Express error-handling middleware that returns consistent JSON errors.
 *
 * @param error - Thrown error value.
 * @param _request - Incoming request (unused).
 * @param response - Outgoing response.
 * @param _next - Next middleware (unused; required by Express signature).
 */
export function errorHandler(
  error: unknown,
  _request: Request,
  response: Response,
  _next: NextFunction
): void {
  if (error instanceof AppError) {
    // Return the intentional application error with its status code
    const body: ErrorBody = { code: error.code, message: error.message };
    // Send the structured application error response
    response.status(error.statusCode).json({ error: body });
    return;
  }

  // Map known body-parser errors to safe client responses
  if (typeof error === 'object' && error !== null) {
    const maybe = error as { status?: number; statusCode?: number; type?: string };
    const status = maybe.statusCode ?? maybe.status;
    if (status === 400 && maybe.type === 'entity.parse.failed') {
      // Reject malformed JSON payloads
      response
        .status(400)
        .json({ error: { code: 'BAD_REQUEST', message: 'Malformed JSON body.' } });
      return;
    }
    if (status === 413 || maybe.type === 'entity.too.large') {
      // Reject oversized payloads
      response
        .status(413)
        .json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body too large.' } });
      return;
    }
  }

  // Log unexpected failures for server-side diagnosis
  console.error('Unhandled API error', error);
  // Return a generic 500 without leaking internal details
  const body: ErrorBody = { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' };
  // Send the generic internal error response
  response.status(500).json({ error: body });
}
