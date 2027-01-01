import { PGlite } from '@electric-sql/pglite';
import type { Db } from './db.ts';
import { importRecipes, readSqliteRecipes } from './importer.ts';
import { runMigrations } from './migrations.ts';
import { fileURLToPath } from 'node:url';

export const BUNDLED_DB = fileURLToPath(new URL('../../data/recipes.db', import.meta.url));

/** An in-memory Postgres for tests and `npm run dev`, filled with the 8 bundled recipes. */
export async function createMemoryDb(): Promise<Db> {
  const pglite = new PGlite();
  const db: Db = {
    query: async <T>(sql: string, params: unknown[] = []) => {
      const result = await pglite.query<T>(sql, params);
      return { rows: result.rows };
    },
    exec: (sql) => pglite.exec(sql),
  };
  await runMigrations(db);
  await importRecipes(db, await readSqliteRecipes(BUNDLED_DB));
  return db;
}
