import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { SqliteProjectStore } from './services/project-store-sqlite.js';
import { openDatabase } from './services/sqlite.js';
import { SqliteUserStore } from './services/user-store-sqlite.js';

// Load runtime configuration from the environment
const config = loadConfig();
// Open the persistent SQLite database
const database = openDatabase(config.databasePath);
// Build the configured Express application with persistent stores
const app = createApp({
  config,
  users: new SqliteUserStore(database),
  projects: new SqliteProjectStore(database),
});

// Guard against auto-starting the server while running under test
if (process.env['NODE_ENV'] !== 'test') {
  // Begin accepting inbound HTTP connections on the configured port
  app.listen(config.port, () => {
    console.warn(`MangaVerse API listening on http://localhost:${config.port}`);
  });
}

export { app, createApp };
