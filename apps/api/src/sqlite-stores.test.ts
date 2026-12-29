import { describe, expect, it } from 'vitest';

import { SqliteProjectStore } from './services/project-store-sqlite.js';
import { openDatabase } from './services/sqlite.js';
import { SqliteUserStore } from './services/user-store-sqlite.js';

describe('sqlite stores', () => {
  it('persists users and projects across store instances', () => {
    // Open an in-memory database shared by two store instances
    const database = openDatabase(':memory:');
    const usersA = new SqliteUserStore(database);
    const projectsA = new SqliteProjectStore(database);

    // Create a user
    const user = usersA.create({
      email: 'creator@mangaverse.ai',
      displayName: 'Creator',
      passwordHash: 'hash',
    });
    // Create a project and signal
    const project = projectsA.create({
      ownerId: user.id,
      title: 'Neon Ronin',
      premise: 'cyberpunk',
      style: 'ink',
    });
    // Record an evolution signal
    const signal = projectsA.addSignal({
      projectId: project.id,
      kind: 'prompt',
      note: 'first draft',
    });

    // Read back through fresh store instances on the same DB
    const usersB = new SqliteUserStore(database);
    const projectsB = new SqliteProjectStore(database);
    const foundUser = usersB.findByEmail('creator@mangaverse.ai');
    const listed = projectsB.listByOwner(user.id);
    const signals = projectsB.listSignals(project.id);

    expect(foundUser?.id).toBe(user.id);
    expect(usersB.size()).toBe(1);
    expect(listed).toHaveLength(1);
    expect(listed[0]?.title).toBe('Neon Ronin');
    expect(signal?.kind).toBe('prompt');
    expect(signals).toHaveLength(1);
    expect(signals[0]?.note).toBe('first draft');
  });
});
