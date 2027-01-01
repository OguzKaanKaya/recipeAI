import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Db } from './db.ts';
import { cleanText, normalizeForSearch } from './text.ts';

export interface SourceRecipe {
  id: string;
  name: string;
  description: string;
  calories: number;
  prep_time: number;
  protein: number;
  carbs: number;
  fat: number;
  thumbnail: string;
  category: string;
  popularity: number;
  tags: string[];
  ingredients: string[];
  steps: string[];
}

/** Reads recipes from a SQLite file with the app's schema. Works on a copy; the source is never opened. */
export async function readSqliteRecipes(file: string): Promise<SourceRecipe[]> {
  const dir = await mkdtemp(join(tmpdir(), 'recipeai-import-'));
  try {
    const copy = join(dir, 'source.db');
    await copyFile(file, copy);
    // Recent edits may still be in the write-ahead log.
    if (existsSync(`${file}-wal`)) await copyFile(`${file}-wal`, `${copy}-wal`);

    const sqlite = new DatabaseSync(copy);
    try {
      const texts = (sql: string) => {
        const byRecipe = new Map<string, string[]>();
        for (const row of sqlite.prepare(sql).all() as { recipe_id: string; text: string }[]) {
          const list = byRecipe.get(row.recipe_id) ?? [];
          list.push(cleanText(String(row.text ?? '')));
          byRecipe.set(row.recipe_id, list);
        }
        return byRecipe;
      };
      const tags = texts('SELECT recipe_id, tag AS text FROM recipe_tags ORDER BY recipe_id, tag');
      const ingredients = texts(
        'SELECT recipe_id, text FROM recipe_ingredients ORDER BY recipe_id, position'
      );
      const steps = texts('SELECT recipe_id, text FROM recipe_steps ORDER BY recipe_id, position');
      const rows = sqlite
        .prepare(
          `SELECT id, name, description, calories, prep_time, protein, carbs, fat,
                  thumbnail, category, popularity
           FROM recipes ORDER BY id`
        )
        .all() as unknown as Omit<SourceRecipe, 'tags' | 'ingredients' | 'steps'>[];

      return rows.map((row) => ({
        ...row,
        name: cleanText(String(row.name ?? '')),
        description: cleanText(String(row.description ?? '')),
        tags: [...new Set(tags.get(row.id) ?? [])],
        ingredients: ingredients.get(row.id) ?? [],
        steps: steps.get(row.id) ?? [],
      }));
    } finally {
      sqlite.close();
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Lists everything that would make a recipe unusable in the app. */
export function findProblems(recipes: SourceRecipe[]): string[] {
  const problems: string[] = [];
  if (recipes.length === 0) problems.push('The source has no recipes.');
  for (const r of recipes) {
    const add = (message: string) => problems.push(`${r.id}: ${message}`);
    if (typeof r.id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(r.id)) add('invalid id');
    if (!r.name) add('empty name');
    if (!r.description) add('empty description');
    if (!r.thumbnail) add('empty thumbnail');
    if (r.category !== 'yemek' && r.category !== 'icecek') add(`unknown category "${r.category}"`);
    for (const field of ['calories', 'prep_time', 'popularity'] as const) {
      if (!Number.isInteger(r[field]) || r[field] < 0) add(`invalid ${field}: ${r[field]}`);
    }
    for (const field of ['protein', 'carbs', 'fat'] as const) {
      if (!Number.isFinite(r[field]) || r[field] < 0) add(`invalid ${field}: ${r[field]}`);
    }
    if (r.ingredients.length === 0 || r.ingredients.includes('')) add('missing ingredient text');
    if (r.steps.length === 0 || r.steps.includes('')) add('missing step text');
    if (r.tags.includes('')) add('empty tag');
  }
  return problems;
}

export interface ImportResult {
  added: number;
  updated: number;
  total: number;
}

/**
 * Inserts or updates recipes by ID in one transaction. Recipes missing from the source are kept,
 * and `image_key` is never touched. An ID that already belongs to another recipe stops the import.
 */
export async function importRecipes(
  db: Db,
  recipes: SourceRecipe[],
  options: { dryRun?: boolean; allowRename?: boolean } = {}
): Promise<ImportResult> {
  const problems = findProblems(recipes);
  if (problems.length > 0) throw new Error(`Import stopped:\n${problems.join('\n')}`);

  const ids = recipes.map((r) => r.id);
  const children = (key: 'tags' | 'ingredients' | 'steps') =>
    JSON.stringify(
      recipes.flatMap((r) => r[key].map((text, i) => ({ recipe_id: r.id, position: i + 1, text })))
    );

  await db.exec('BEGIN');
  try {
    const existing = await db.query<{ id: string; name: string }>(
      'SELECT id, name FROM recipes WHERE id = ANY($1::text[])',
      [ids]
    );
    const names = new Map(recipes.map((r) => [r.id, r.name]));
    const renamed = existing.rows.filter((row) => names.get(row.id) !== row.name);
    if (renamed.length > 0 && !options.allowRename) {
      const list = renamed.map((r) => `${r.id}: "${r.name}" -> "${names.get(r.id)}"`);
      throw new Error(`Import stopped; these IDs already belong to other recipes:\n${list.join('\n')}`);
    }

    const rows = recipes.map(({ tags: _tags, ingredients, steps: _steps, ...row }) => ({
      ...row,
      search_text: normalizeForSearch([row.name, row.description, ...ingredients].join(' ')),
    }));
    await db.query(
      `INSERT INTO recipes (id, name, description, calories, prep_time, protein, carbs, fat,
                            thumbnail, category, popularity, search_text)
       SELECT id, name, description, calories, prep_time, protein, carbs, fat,
              thumbnail, category, popularity, search_text
       FROM jsonb_to_recordset($1::text::jsonb) AS s(
         id text, name text, description text, calories integer, prep_time integer,
         protein double precision, carbs double precision, fat double precision,
         thumbnail text, category text, popularity integer, search_text text)
       ON CONFLICT (id) DO UPDATE SET
         name = excluded.name, description = excluded.description, calories = excluded.calories,
         prep_time = excluded.prep_time, protein = excluded.protein, carbs = excluded.carbs,
         fat = excluded.fat, thumbnail = excluded.thumbnail, category = excluded.category,
         popularity = excluded.popularity, search_text = excluded.search_text, updated_at = now()`,
      [JSON.stringify(rows)]
    );

    for (const table of ['recipe_tags', 'recipe_ingredients', 'recipe_steps']) {
      await db.query(`DELETE FROM ${table} WHERE recipe_id = ANY($1::text[])`, [ids]);
    }
    await db.query(
      `INSERT INTO recipe_tags (recipe_id, tag)
       SELECT recipe_id, text FROM jsonb_to_recordset($1::text::jsonb) AS s(recipe_id text, text text)`,
      [children('tags')]
    );
    for (const key of ['ingredients', 'steps'] as const) {
      await db.query(
        `INSERT INTO recipe_${key} (recipe_id, position, text)
         SELECT recipe_id, position, text
         FROM jsonb_to_recordset($1::text::jsonb) AS s(recipe_id text, position integer, text text)`,
        [children(key)]
      );
    }

    await verify(db, recipes);
    const count = await db.query<{ total: number }>('SELECT count(*)::int AS total FROM recipes');
    await db.exec(options.dryRun ? 'ROLLBACK' : 'COMMIT');
    return {
      added: recipes.length - existing.rows.length,
      updated: existing.rows.length,
      total: count.rows[0]?.total ?? 0,
    };
  } catch (err) {
    await db.exec('ROLLBACK');
    throw err;
  }
}

/** Reads the recipes back and compares IDs and child row counts with the source. */
async function verify(db: Db, recipes: SourceRecipe[]): Promise<void> {
  const { rows } = await db.query<{ id: string; tags: number; ingredients: number; steps: number }>(
    `SELECT id,
            (SELECT count(*)::int FROM recipe_tags WHERE recipe_id = r.id) AS tags,
            (SELECT count(*)::int FROM recipe_ingredients WHERE recipe_id = r.id) AS ingredients,
            (SELECT count(*)::int FROM recipe_steps WHERE recipe_id = r.id) AS steps
     FROM recipes r WHERE id = ANY($1::text[])`,
    [recipes.map((r) => r.id)]
  );
  const found = new Map(rows.map((r) => [r.id, r]));
  for (const r of recipes) {
    const row = found.get(r.id);
    if (
      row?.tags !== r.tags.length ||
      row.ingredients !== r.ingredients.length ||
      row.steps !== r.steps.length
    ) {
      throw new Error(`Verification failed for ${r.id}; nothing was saved.`);
    }
  }
}
