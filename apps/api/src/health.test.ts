import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from './app.js';

describe('GET /health', () => {
  it('returns liveness status', async () => {
    // Build an isolated app instance for this test
    const app = createApp();

    // Exercise the liveness endpoint
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.service).toBe('mangaverse-api');
    expect(typeof response.body.timestamp).toBe('string');
  });

  it('returns readiness status', async () => {
    // Build an isolated app instance for this test
    const app = createApp();

    // Exercise the readiness endpoint
    const response = await request(app).get('/ready');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ready');
    expect(response.body.checks.api).toBe('ok');
  });
});
