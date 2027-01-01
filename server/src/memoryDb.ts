import { PGlite } from '@electric-sql/pglite';
import type { Db } from './db.ts';
import { importRecipes } from './importer.ts';
import { runMigrations } from './migrations.ts';
import type { SourceRecipe } from './source.ts';

/** An in-memory Postgres for tests and `npm run dev`. */
export async function createMemoryDb(recipes: SourceRecipe[]): Promise<Db> {
  const pglite = new PGlite();
  const db: Db = {
    query: async <T>(sql: string, params: unknown[] = []) => {
      const result = await pglite.query<T>(sql, params);
      return { rows: result.rows };
    },
    exec: (sql) => pglite.exec(sql),
  };
  await runMigrations(db);
  await importRecipes(db, recipes);
  return db;
}
