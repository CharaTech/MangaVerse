/**
 * Application error carrying an HTTP status code and a stable machine code.
 */
export class AppError extends Error {
  /** HTTP status code to return to the client. */
  public readonly statusCode: number;
  /** Stable machine-readable error code. */
  public readonly code: string;

  /**
   * Creates an application error.
   *
   * @param statusCode - HTTP status code.
   * @param code - Stable machine-readable error code.
   * @param message - Human-readable error message.
   */
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Builds a 400 Bad Request error.
 *
 * @param message - Human-readable validation message.
 * @returns The constructed application error.
 */
export function badRequest(message: string): AppError {
  return new AppError(400, 'BAD_REQUEST', message);
}

/**
 * Builds a 401 Unauthorized error.
 *
 * @param message - Human-readable auth message.
 * @returns The constructed application error.
 */
export function unauthorized(message: string): AppError {
  return new AppError(401, 'UNAUTHORIZED', message);
}

/**
 * Builds a 409 Conflict error.
 *
 * @param message - Human-readable conflict message.
 * @returns The constructed application error.
 */
export function conflict(message: string): AppError {
  return new AppError(409, 'CONFLICT', message);
}
