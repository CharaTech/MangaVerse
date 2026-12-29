import { describe, expect, it } from 'vitest';

import { LocalProvenanceAdapter, createDefaultProvenanceAdapter } from './provenance';

describe('LocalProvenanceAdapter', () => {
  it('computes a deterministic sha256 hash and hashed status', async () => {
    // Create the local adapter
    const adapter = new LocalProvenanceAdapter();
    // Hash the same content twice
    const first = await adapter.hash('mangaverse:project:1');
    const second = await adapter.hash('mangaverse:project:1');

    expect(adapter.name).toBe('local');
    expect(first.provenanceStatus).toBe('hashed');
    expect(first.chainId).toBeNull();
    expect(first.tokenId).toBeNull();
    expect(first.contentHash).toMatch(/^[a-f0-9]{64}$/);
    expect(first.contentHash).toBe(second.contentHash);
  });

  it('createDefaultProvenanceAdapter returns local adapter', () => {
    // Create the default adapter
    const adapter = createDefaultProvenanceAdapter();
    expect(adapter.name).toBe('local');
  });
});
