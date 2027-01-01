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
  /** PostgreSQL connection URL (when using Postgres/Prisma). */
  databaseUrl: string | null;
  /** Redis connection URL (when using Redis cache). */
  redisUrl: string | null;
  /** Fal API key (optional). */
  falKey: string | null;
  /** Replicate API token (optional). */
  replicateApiToken: string | null;
  /** ElevenLabs API key (optional). */
  elevenLabsApiKey: string | null;
  /** Cloudinary cloud name (optional). */
  cloudinaryCloudName: string | null;
  /** Cloudinary upload preset (optional). */
  cloudinaryUploadPreset: string | null;
  /** IPFS upload endpoint (optional). */
  ipfsUploadUrl: string | null;
  /** IPFS auth token (optional). */
  ipfsAuthToken: string | null;
  /** Managed ComfyUI/LTX endpoint (optional). */
  comfyUiUrl: string | null;
  /** Managed ComfyUI/LTX auth token (optional). */
  comfyUiToken: string | null;
  /** Algorand algod URL (optional). */
  algorandAlgodUrl: string | null;
  /** Algorand algod token (optional). */
  algorandAlgodToken: string | null;
  /** Hedera network/mirror config (optional). */
  hederaNetwork: string | null;
  /** Hedera mirror node URL (optional). */
  hederaMirrorUrl: string | null;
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
  // Resolve optional PostgreSQL connection URL
  const databaseUrl = process.env['DATABASE_URL'] ?? null;
  // Resolve optional Redis connection URL
  const redisUrl = process.env['REDIS_URL'] ?? null;
  // Resolve optional Fal API key
  const falKey = process.env['FAL_KEY'] ?? null;
  // Resolve optional Replicate API token
  const replicateApiToken = process.env['REPLICATE_API_TOKEN'] ?? null;
  // Resolve optional ElevenLabs API key
  const elevenLabsApiKey = process.env['ELEVENLABS_API_KEY'] ?? null;
  // Resolve optional Cloudinary config
  const cloudinaryCloudName = process.env['CLOUDINARY_CLOUD_NAME'] ?? null;
  // Resolve optional Cloudinary preset
  const cloudinaryUploadPreset = process.env['CLOUDINARY_UPLOAD_PRESET'] ?? null;
  // Resolve optional IPFS upload URL
  const ipfsUploadUrl = process.env['IPFS_UPLOAD_URL'] ?? null;
  // Resolve optional IPFS auth token
  const ipfsAuthToken = process.env['IPFS_AUTH_TOKEN'] ?? null;
  // Resolve optional ComfyUI/LTX endpoint
  const comfyUiUrl = process.env['COMFYUI_URL'] ?? null;
  // Resolve optional ComfyUI/LTX token
  const comfyUiToken = process.env['COMFYUI_TOKEN'] ?? null;
  // Resolve optional Algorand algod URL
  const algorandAlgodUrl = process.env['ALGORAND_ALGOD_URL'] ?? null;
  // Resolve optional Algorand algod token
  const algorandAlgodToken = process.env['ALGORAND_ALGOD_TOKEN'] ?? null;
  // Resolve optional Hedera network
  const hederaNetwork = process.env['HEDERA_NETWORK'] ?? null;
  // Resolve optional Hedera mirror URL
  const hederaMirrorUrl = process.env['HEDERA_MIRROR_URL'] ?? null;

  return {
    port,
    nodeEnv,
    jwtSecret,
    jwtExpiresInSeconds,
    corsOrigin,
    databasePath,
    databaseUrl,
    redisUrl,
    falKey,
    replicateApiToken,
    elevenLabsApiKey,
    cloudinaryCloudName,
    cloudinaryUploadPreset,
    ipfsUploadUrl,
    ipfsAuthToken,
    comfyUiUrl,
    comfyUiToken,
    algorandAlgodUrl,
    algorandAlgodToken,
    hederaNetwork,
    hederaMirrorUrl,
  };
}
