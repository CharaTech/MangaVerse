/**
 * Runtime configuration for the MangaVerse API.
 * Values are read from the environment with safe development defaults.
 */
export interface ApiConfig {
  /** Port the HTTP server listens on. */
  port: number;
  /** Node environment name. */
  nodeEnv: string;
  /** Secret used to sign access tokens (dev default only). */
  jwtSecret: string;
  /** Access token lifetime in seconds. */
  jwtExpiresInSeconds: number;
  /** Allowed CORS origin, or '*' for any origin. */
  corsOrigin: string;
  /** SQLite database file path (or ':memory:'). */
  databasePath: string;
}

/**
 * Reads API configuration from environment variables.
 *
 * @returns The resolved runtime configuration.
 */
export function loadConfig(): ApiConfig {
  // Resolve the listen port with a stable development default
  const port = Number(process.env['PORT'] ?? 3000);
  // Resolve the environment name used for guards and logging
  const nodeEnv = process.env['NODE_ENV'] ?? 'development';
  // Resolve the signing secret (non-production default is explicit)
  const jwtSecret = process.env['JWT_SECRET'] ?? 'mangaverse-dev-secret-change-me';
  // Resolve access-token lifetime (default 1 hour)
  const jwtExpiresInSeconds = Number(process.env['JWT_EXPIRES_IN_SECONDS'] ?? 3600);
  // Resolve the allowed browser origin for CORS
  const corsOrigin = process.env['CORS_ORIGIN'] ?? '*';
  // Resolve the SQLite database path for local persistence
  const databasePath = process.env['DATABASE_PATH'] ?? 'data/mangaverse.db';

  return { port, nodeEnv, jwtSecret, jwtExpiresInSeconds, corsOrigin, databasePath };
}
