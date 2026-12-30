import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { InMemoryProjectStore } from './services/project-store.js';
import { InMemoryUserStore } from './services/user-store.js';

/**
 * Builds an authenticated test context.
 *
 * @returns App and auth header for a registered user.
 */
async function makeAuthed() {
  // Load default config so token signing works in tests
  const config = loadConfig();
  // Create isolated stores
  const users = new InMemoryUserStore();
  const projects = new InMemoryProjectStore();
  // Build the app wired to the isolated stores
  const app = createApp({ config, users, projects });
  // Register a user and capture the access token
  const register = await request(app).post('/api/v1.0/auth/register').send({
    email: 'creator@mangaverse.ai',
    displayName: 'Creator',
    password: 'strong-pass-123',
  });
  const token = register.body.token as string;
  return { app, auth: `Bearer ${token}` };
}

describe('project routes', () => {
  it('creates and lists projects for the signed-in user', async () => {
    const { app, auth } = await makeAuthed();

    // Create a project
    const created = await request(app)
      .post('/api/v1.0/projects')
      .set('Authorization', auth)
      .send({ title: 'Neon Ronin', premise: 'Cyberpunk samurai', style: 'ink-noir' });

    expect(created.status).toBe(201);
    expect(created.body.project.title).toBe('Neon Ronin');

    // List projects
    const list = await request(app).get('/api/v1.0/projects').set('Authorization', auth);
    expect(list.status).toBe(200);
    expect(list.body.projects).toHaveLength(1);
    expect(list.body.projects[0].title).toBe('Neon Ronin');
  });

  it('records an evolution signal on a project', async () => {
    const { app, auth } = await makeAuthed();
    // Create a project to attach signals to
    const created = await request(app)
      .post('/api/v1.0/projects')
      .set('Authorization', auth)
      .send({ title: 'Signal Test', premise: '', style: 'ink' });
    const projectId = created.body.project.id as string;

    // Record an evolution signal
    const signal = await request(app)
      .post(`/api/v1.0/projects/${projectId}/signals`)
      .set('Authorization', auth)
      .send({ kind: 'prompt', note: 'Refined the hero silhouette' });

    expect(signal.status).toBe(201);
    expect(signal.body.signal.kind).toBe('prompt');

    // Fetch project detail with signals
    const detail = await request(app)
      .get(`/api/v1.0/projects/${projectId}`)
      .set('Authorization', auth);
    expect(detail.status).toBe(200);
    expect(detail.body.signals).toHaveLength(1);
  });

  it('rejects unauthenticated access', async () => {
    // Build an app without an auth token
    const app = createApp({ config: loadConfig() });

    // Attempt to list projects without auth
    const response = await request(app).get('/api/v1.0/projects');
    expect(response.status).toBe(401);
  });

  it('hashes project provenance locally', async () => {
    const { app, auth } = await makeAuthed();
    // Create a project
    const created = await request(app)
      .post('/api/v1.0/projects')
      .set('Authorization', auth)
      .send({ title: 'Provenance Test', premise: 'p', style: 'ink' });
    const projectId = created.body.project.id as string;

    // Hash provenance
    const hashed = await request(app)
      .post(`/api/v1.0/projects/${projectId}/provenance/hash`)
      .set('Authorization', auth)
      .send({});

    expect(hashed.status).toBe(200);
    expect(hashed.body.project.provenanceStatus).toBe('hashed');
    expect(hashed.body.project.contentHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('creates pages and panels for a project', async () => {
    const { app, auth } = await makeAuthed();
    // Create a project
    const created = await request(app)
      .post('/api/v1.0/projects')
      .set('Authorization', auth)
      .send({ title: 'Manga One', premise: 'p', style: 'ink' });
    const projectId = created.body.project.id as string;

    // Create a page
    const pageRes = await request(app)
      .post(`/api/v1.0/projects/${projectId}/pages`)
      .set('Authorization', auth)
      .send({ title: 'Page 1' });
    expect(pageRes.status).toBe(201);
    const pageId = pageRes.body.page.id as string;

    // Create a panel
    const panelRes = await request(app)
      .post(`/api/v1.0/projects/${projectId}/pages/${pageId}/panels`)
      .set('Authorization', auth)
      .send({ prompt: 'Hero enters', dialogue: 'I am here!' });
    expect(panelRes.status).toBe(201);
    const panelId = panelRes.body.panel.id as string;
    expect(panelRes.body.panel.dialogue).toBe('I am here!');

    // Update the panel
    const updated = await request(app)
      .patch(`/api/v1.0/projects/${projectId}/pages/${pageId}/panels/${panelId}`)
      .set('Authorization', auth)
      .send({ prompt: 'Hero poses', dialogue: 'New line' });
    expect(updated.status).toBe(200);
    expect(updated.body.panel.prompt).toBe('Hero poses');

    // Get page with panels
    const pageGet = await request(app)
      .get(`/api/v1.0/projects/${projectId}/pages/${pageId}`)
      .set('Authorization', auth);
    expect(pageGet.status).toBe(200);
    expect(pageGet.body.panels).toHaveLength(1);

    // List pages
    const pages = await request(app)
      .get(`/api/v1.0/projects/${projectId}/pages`)
      .set('Authorization', auth);
    expect(pages.status).toBe(200);
    expect(pages.body.pages).toHaveLength(1);
  });
});
