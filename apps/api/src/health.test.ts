import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from './app.js';

describe('error handling', () => {
  it('returns 400 for malformed JSON', async () => {
    // Build an isolated app instance for this test
    const app = createApp();

    // Send malformed JSON to a JSON-parsed endpoint
    const response = await request(app)
      .post('/api/v1.0/auth/login')
      .set('content-type', 'application/json')
      .send('{not json');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('BAD_REQUEST');
  });

  it('returns 413 for oversized payloads', async () => {
    // Build an isolated app instance for this test
    const app = createApp();

    // Send a body larger than the configured limit
    const response = await request(app)
      .post('/api/v1.0/auth/register')
      .send({ email: 'big@test.com', displayName: 'Big', password: 'a'.repeat(2_000_000) });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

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
