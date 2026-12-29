import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { InMemoryUserStore } from './services/user-store.js';

/**
 * Builds a fresh app + store pair for isolated auth tests.
 *
 * @returns The app, backing store, and config.
 */
function makeTestApp() {
  // Load default config so token signing works in tests
  const config = loadConfig();
  // Create an isolated in-memory user store
  const users = new InMemoryUserStore();
  // Build the app wired to the isolated store
  const app = createApp({ config, users });
  return { app, users, config };
}

describe('auth routes', () => {
  it('registers a new user and returns a token', async () => {
    const { app, users } = makeTestApp();

    // Submit a valid registration payload
    const response = await request(app).post('/api/v1.0/auth/register').send({
      email: 'creator@mangaverse.ai',
      displayName: 'Manga Creator',
      password: 'strong-pass-123',
    });

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe('creator@mangaverse.ai');
    expect(response.body.user.displayName).toBe('Manga Creator');
    expect(typeof response.body.token).toBe('string');
    expect(response.body.user.passwordHash).toBeUndefined();
    expect(users.size()).toBe(1);
  });

  it('rejects duplicate registration', async () => {
    const { app } = makeTestApp();
    const payload = {
      email: 'dupe@mangaverse.ai',
      displayName: 'Dupe',
      password: 'strong-pass-123',
    };

    // Register the email the first time
    await request(app).post('/api/v1.0/auth/register').send(payload);
    // Attempt a second registration with the same email
    const response = await request(app).post('/api/v1.0/auth/register').send(payload);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CONFLICT');
  });

  it('rejects invalid registration payload', async () => {
    const { app } = makeTestApp();

    // Submit an invalid payload (bad email, short password)
    const response = await request(app).post('/api/v1.0/auth/register').send({
      email: 'not-an-email',
      displayName: 'X',
      password: 'short',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('BAD_REQUEST');
  });

  it('logs in an existing user', async () => {
    const { app } = makeTestApp();
    // Seed a user through the real registration path
    await request(app).post('/api/v1.0/auth/register').send({
      email: 'reader@mangaverse.ai',
      displayName: 'Reader',
      password: 'strong-pass-123',
    });

    // Log in with the registered credentials
    const response = await request(app).post('/api/v1.0/auth/login').send({
      email: 'reader@mangaverse.ai',
      password: 'strong-pass-123',
    });

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe('reader@mangaverse.ai');
    expect(typeof response.body.token).toBe('string');
  });

  it('rejects bad login credentials', async () => {
    const { app } = makeTestApp();
    // Seed a user to log in against
    await request(app).post('/api/v1.0/auth/register').send({
      email: 'reader@mangaverse.ai',
      displayName: 'Reader',
      password: 'strong-pass-123',
    });

    // Attempt login with the wrong password
    const response = await request(app).post('/api/v1.0/auth/login').send({
      email: 'reader@mangaverse.ai',
      password: 'wrong-password',
    });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns the current user for a valid bearer token', async () => {
    const { app } = makeTestApp();
    // Register and capture the issued access token
    const register = await request(app).post('/api/v1.0/auth/register').send({
      email: 'me@mangaverse.ai',
      displayName: 'Me',
      password: 'strong-pass-123',
    });
    const token = register.body.token as string;

    // Fetch the current user with the bearer token
    const response = await request(app)
      .get('/api/v1.0/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe('me@mangaverse.ai');
  });

  it('rejects /me without a bearer token', async () => {
    const { app } = makeTestApp();

    // Call /me with no authorization header
    const response = await request(app).get('/api/v1.0/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('refreshes an access token', async () => {
    const { app } = makeTestApp();
    // Register and capture refresh token
    const register = await request(app).post('/api/v1.0/auth/register').send({
      email: 'refresh@mangaverse.ai',
      displayName: 'Ref',
      password: 'strong-pass-123',
    });
    const refreshToken = register.body.refreshToken as string;
    expect(typeof refreshToken).toBe('string');

    // Exchange refresh token for new tokens
    const response = await request(app).post('/api/v1.0/auth/refresh').send({ refreshToken });

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe('refresh@mangaverse.ai');
    expect(typeof response.body.token).toBe('string');
    expect(typeof response.body.refreshToken).toBe('string');
  });
});
