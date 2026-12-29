/** Base URL for API requests. Empty in dev (Vite proxy handles /api). */
const API_BASE = import.meta.env['VITE_API_URL'] ?? '';

/** Standard error payload returned by the MangaVerse API. */
interface ApiErrorBody {
  /** Machine-readable error code. */
  code: string;
  /** Human-readable error message. */
  message: string;
}

/** Error thrown for non-2xx API responses. */
export class ApiError extends Error {
  /** HTTP status code. */
  public readonly status: number;
  /** Machine-readable error code. */
  public readonly code: string;

  /**
   * Creates an API error.
   *
   * @param status - HTTP status code.
   * @param code - Machine-readable error code.
   * @param message - Human-readable message.
   */
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Performs a JSON API request and returns the parsed response.
 *
 * @param path - API path starting with '/'.
 * @param init - Fetch options (method, body, headers).
 * @returns The parsed JSON response.
 * @throws {ApiError} When the response is not ok.
 */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  // Merge default JSON headers with any caller-supplied headers
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('content-type')) {
    // Default JSON content type for request bodies
    headers.set('content-type', 'application/json');
  }

  // Issue the request against the configured API base
  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });

  // Parse JSON when present; fall back to an empty object
  const text = await response.text();
  const payload = (text ? JSON.parse(text) : {}) as unknown;

  if (!response.ok) {
    const body = payload as { error?: ApiErrorBody };
    const message = body.error?.message ?? `Request failed (${response.status})`;
    const code = body.error?.code ?? 'REQUEST_FAILED';
    throw new ApiError(response.status, code, message);
  }

  return payload as T;
}
