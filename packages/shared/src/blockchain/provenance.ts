/** Provenance lifecycle for a studio artifact. */
export type ProvenanceStatus = 'local' | 'hashed' | 'anchored' | 'minted';

/** Provenance metadata attached to a project/artifact. */
export interface ProvenanceRecord {
  /** SHA-256 content hash (hex), when computed. */
  contentHash: string | null;
  /** Current provenance lifecycle status. */
  provenanceStatus: ProvenanceStatus;
  /** Target chain identifier, when anchored/minted. */
  chainId: string | null;
  /** On-chain token id, when minted. */
  tokenId: string | null;
}

/** Adapter interface for provenance backends (local now, chain later). */
export interface ProvenanceAdapter {
  /** Adapter name for diagnostics. */
  name: string;
  /**
   * Computes provenance for the given content.
   *
   * @param content - Canonical content to hash/anchor.
   * @returns The resulting provenance record.
   */
  hash: (content: string) => Promise<ProvenanceRecord>;
}

/**
 * Computes a SHA-256 hex digest using Web Crypto when available.
 *
 * @param content - Content to hash.
 * @returns Hex-encoded SHA-256 digest.
 */
async function sha256Hex(content: string): Promise<string> {
  // Encode content as UTF-8 bytes
  const bytes = new TextEncoder().encode(content);
  // Hash via Web Crypto (available in Node 20+ and browsers)
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  // Convert digest bytes to hex
  return Array.from(new Uint8Array(digest))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Local provenance adapter: computes a real content hash but performs no chain write.
 */
export class LocalProvenanceAdapter implements ProvenanceAdapter {
  /** Adapter name for diagnostics. */
  public readonly name = 'local';

  /**
   * Computes a local hashed provenance record.
   *
   * @param content - Canonical content to hash.
   * @returns A hashed local provenance record.
   */
  async hash(content: string): Promise<ProvenanceRecord> {
    // Compute a real SHA-256 content hash
    const contentHash = await sha256Hex(content);
    return {
      contentHash,
      provenanceStatus: 'hashed',
      chainId: null,
      tokenId: null,
    };
  }
}

/**
 * Creates the default provenance adapter.
 *
 * @returns The local provenance adapter.
 */
export function createDefaultProvenanceAdapter(): ProvenanceAdapter {
  // Default to local hashing until a chain adapter is configured
  return new LocalProvenanceAdapter();
}
