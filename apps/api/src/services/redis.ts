import Redis from 'ioredis';

/** Minimal Redis cache interface. */
export interface CacheClient {
  /**
   * Checks connectivity.
   *
   * @returns Pong response.
   */
  ping: () => Promise<string>;
  /**
   * Gets a string value.
   *
   * @param key - Cache key.
   * @returns The value or null.
   */
  get: (key: string) => Promise<string | null>;
  /**
   * Sets a string value with TTL seconds.
   *
   * @param key - Cache key.
   * @param ttlSeconds - Time to live in seconds.
   * @param value - Value to store.
   */
  setEx: (key: string, ttlSeconds: number, value: string) => Promise<void>;
  /**
   * Closes the connection.
   */
  quit: () => Promise<void>;
}

/**
 * In-memory cache fallback.
 */
export class MemoryCache implements CacheClient {
  /** Stored values with expiry timestamps. */
  private readonly store = new Map<string, { value: string; expiresAt: number }>();

  /**
   * Checks connectivity.
   *
   * @returns Pong response.
   */
  async ping(): Promise<string> {
    return 'PONG';
  }

  /**
   * Gets a string value.
   *
   * @param key - Cache key.
   * @returns The value or null.
   */
  async get(key: string): Promise<string | null> {
    // Read the cached entry
    const entry = this.store.get(key);
    if (!entry) {
      return null;
    }
    if (entry.expiresAt < Date.now()) {
      // Remove expired entries
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  /**
   * Sets a string value with TTL seconds.
   *
   * @param key - Cache key.
   * @param ttlSeconds - Time to live in seconds.
   * @param value - Value to store.
   */
  async setEx(key: string, ttlSeconds: number, value: string): Promise<void> {
    // Store the value with an expiry timestamp
    this.store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  /**
   * Closes the connection.
   */
  async quit(): Promise<void> {
    // Clear in-memory entries
    this.store.clear();
  }
}

/**
 * Redis-backed cache client.
 */
export class RedisCache implements CacheClient {
  /** ioredis client. */
  private readonly client: Redis;

  /**
   * Creates the client.
   *
   * @param url - Redis connection URL.
   */
  constructor(url: string) {
    // Create an ioredis client
    this.client = new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 1 });
  }

  /**
   * Connects to Redis.
   */
  async connect(): Promise<void> {
    // Establish the Redis connection
    await this.client.connect();
  }

  /**
   * Checks connectivity.
   *
   * @returns Pong response.
   */
  async ping(): Promise<string> {
    // Send PING
    return this.client.ping();
  }

  /**
   * Gets a string value.
   *
   * @param key - Cache key.
   * @returns The value or null.
   */
  async get(key: string): Promise<string | null> {
    // Read the cached value
    const value = await this.client.get(key);
    return value;
  }

  /**
   * Sets a string value with TTL seconds.
   *
   * @param key - Cache key.
   * @param ttlSeconds - Time to live in seconds.
   * @param value - Value to store.
   */
  async setEx(key: string, ttlSeconds: number, value: string): Promise<void> {
    // Store value with TTL
    await this.client.setex(key, ttlSeconds, value);
  }

  /**
   * Closes the connection.
   */
  async quit(): Promise<void> {
    // Close Redis connection
    await this.client.quit();
  }
}

/**
 * Creates a cache client from config.
 *
 * @param redisUrl - Redis URL or null.
 * @returns Cache client.
 */
export async function createCache(redisUrl: string | null): Promise<CacheClient> {
  if (redisUrl) {
    // Use real Redis when configured
    const cache = new RedisCache(redisUrl);
    // Connect to the Redis server
    await cache.connect();
    return cache;
  }
  // Fall back to in-memory cache
  return new MemoryCache();
}
