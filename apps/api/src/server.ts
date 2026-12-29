import { createApp } from './app.js';
import { loadConfig } from './config.js';

// Load runtime configuration from the environment
const config = loadConfig();
// Build the configured Express application
const app = createApp({ config });

// Guard against auto-starting the server while running under test
if (process.env['NODE_ENV'] !== 'test') {
  // Begin accepting inbound HTTP connections on the configured port
  app.listen(config.port, () => {
    console.warn(`MangaVerse API listening on http://localhost:${config.port}`);
  });
}

export { app, createApp };
