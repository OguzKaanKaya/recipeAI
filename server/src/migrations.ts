import { readdir, readFile } from 'node:fs/promises';
import type { Db } from './db.ts';

const MIGRATIONS_DIR = new URL('../migrations/', import.meta.url);
const LOCK_ID = 727_001;

/** Applies new .sql files in name order, each in its own transaction. Needs a single connection. */
export async function runMigrations(db: Db): Promise<string[]> {
  await db.exec(`SELECT pg_advisory_lock(${LOCK_ID})`);
  try {
    await db.exec(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())'
    );
    const { rows } = await db.query<{ name: string }>('SELECT name FROM schema_migrations');
    const applied = new Set(rows.map((r) => r.name));
    const pending = (await readdir(MIGRATIONS_DIR))
      .filter((name) => name.endsWith('.sql') && !applied.has(name))
      .sort();

    for (const name of pending) {
      const sql = await readFile(new URL(name, MIGRATIONS_DIR), 'utf8');
      await db.exec('BEGIN');
      try {
        await db.exec(sql);
        await db.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
        await db.exec('COMMIT');
      } catch (err) {
        await db.exec('ROLLBACK');
        throw err;
      }
    }
    return pending;
  } finally {
    await db.exec(`SELECT pg_advisory_unlock(${LOCK_ID})`);
  }
}
