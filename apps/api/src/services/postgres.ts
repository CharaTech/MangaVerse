import pg from 'pg';

const { Pool } = pg;

/** PostgreSQL connection handle. */
export interface PostgresClient {
  /**
   * Executes a SQL query.
   *
   * @param text - SQL text.
   * @param values - Query values.
   * @returns Query result.
   */
  query: (text: string, values?: unknown[]) => Promise<pg.QueryResult>;
  /**
   * Closes the pool.
   *
   * @returns Promise resolved when closed.
   */
  end: () => Promise<void>;
}

/**
 * Creates a PostgreSQL connection pool.
 *
 * @param databaseUrl - PostgreSQL connection URL.
 * @returns The connected pool.
 */
export function createPostgresClient(databaseUrl: string): PostgresClient {
  // Create a connection pool for PostgreSQL
  const pool = new Pool({ connectionString: databaseUrl });
  return {
    query: (text: string, values?: unknown[]) => pool.query(text, values),
    end: () => pool.end(),
  };
}

/**
 * Verifies PostgreSQL connectivity.
 *
 * @param client - PostgreSQL client.
 * @returns True when connected.
 */
export async function checkPostgres(client: PostgresClient): Promise<boolean> {
  // Run a trivial query to verify connectivity
  const queryResult = await client.query('SELECT 1 AS ok');
  return queryResult.rows.length > 0;
}
