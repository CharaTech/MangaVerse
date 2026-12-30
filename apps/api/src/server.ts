import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { SqliteAiJobStore } from './services/ai-job-store.js';
import { SqliteAnchorStore } from './services/anchor-store.js';
import { SqliteMangaStore } from './services/manga-store-sqlite.js';
import { checkPostgres, createPostgresClient } from './services/postgres.js';
import { SqliteProjectStore } from './services/project-store-sqlite.js';
import { createCache } from './services/redis.js';
import { openDatabase } from './services/sqlite.js';
import { SqliteUserStore } from './services/user-store-sqlite.js';

/**
 * Starts the MangaVerse API server.
 */
async function main(): Promise<void> {
  // Load runtime configuration from the environment
  const config = loadConfig();
  // Open the persistent SQLite database (default local store)
  const database = openDatabase(config.databasePath);

  // Establish PostgreSQL connection when configured (L1 infrastructure)
  let postgres: ReturnType<typeof createPostgresClient> | null = null;
  if (config.databaseUrl) {
    // Create the PostgreSQL client
    postgres = createPostgresClient(config.databaseUrl);
    // Verify the PostgreSQL connection is established
    await checkPostgres(postgres);
    console.warn('PostgreSQL connection established');
  }

  // Configure Redis cache layer when configured (L1 infrastructure)
  const cache = await createCache(config.redisUrl);
  // Verify cache connectivity
  await cache.ping();
  console.warn(`Cache layer configured: ${config.redisUrl ? 'redis' : 'memory'}`);

  // Build the configured Express application with persistent stores
  const app = createApp({
    config,
    users: new SqliteUserStore(database),
    projects: new SqliteProjectStore(database),
    mangas: new SqliteMangaStore(database),
    aiJobs: new SqliteAiJobStore(database),
    anchors: new SqliteAnchorStore(database),
    health: {
      cacheName: config.redisUrl ? 'redis' : 'memory',
      databaseName: config.databaseUrl ? 'postgres' : 'sqlite',
      checkCache: async () => (await cache.ping()) === 'PONG',
      checkPostgres: postgres
        ? async () => checkPostgres(postgres)
        : async () => {
            // Verify SQLite is responsive
            database.prepare('SELECT 1').get();
            return true;
          },
    },
  });

  // Begin accepting inbound HTTP connections on the configured port
  app.listen(config.port, () => {
    console.warn(`MangaVerse API listening on http://localhost:${config.port}`);
  });
}

// Guard against auto-starting the server while running under test
if (process.env['NODE_ENV'] !== 'test') {
  // Start the server
  void main();
}

export { createApp };
