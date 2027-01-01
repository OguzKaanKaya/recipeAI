import pg from 'pg';

/** The small database surface the server needs; implemented by pg and, in tests, by PGlite. */
export interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  /** Runs one or more statements without parameters. */
  exec(sql: string): Promise<unknown>;
}

function connectionConfig(): pg.ClientConfig {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set.');
  const host = new URL(connectionString).hostname;
  const isPrivate =
    host === 'localhost' || host === '127.0.0.1' || host.endsWith('.railway.internal');
  // Railway's public proxy uses a self-signed certificate: encrypt, but don't verify the issuer.
  return { connectionString, ssl: isPrivate ? false : { rejectUnauthorized: false } };
}

function wrap(client: pg.Pool | pg.Client): Db {
  return {
    query: async <T>(sql: string, params: unknown[] = []) => {
      const result = await client.query(sql, params);
      return { rows: result.rows as T[] };
    },
    exec: (sql) => client.query(sql),
  };
}

export function createPool(): { db: Db; close: () => Promise<void> } {
  const pool = new pg.Pool({ ...connectionConfig(), max: 5, connectionTimeoutMillis: 10_000 });
  // Without a listener, a dropped idle connection would crash the process.
  pool.on('error', (err) => console.error('[db] idle connection error:', err.message));
  return { db: wrap(pool), close: () => pool.end() };
}

/** A single connection, so that BEGIN/COMMIT apply to every query. */
export async function withClient<T>(run: (db: Db) => Promise<T>): Promise<T> {
  const client = new pg.Client({ ...connectionConfig(), connectionTimeoutMillis: 10_000 });
  await client.connect();
  try {
    return await run(wrap(client));
  } finally {
    await client.end();
  }
}
