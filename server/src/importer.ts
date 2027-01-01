import type { Db } from './db.ts';
import { assertValid, type SourceRecipe } from './source.ts';
import { normalizeForSearch } from './text.ts';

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
  assertValid(recipes);

  const ids = recipes.map((r) => r.id);
  const children = (key: 'tags' | 'contains' | 'ingredients' | 'steps') =>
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

    const rows = recipes.map(({ tags: _t, contains: _c, steps: _s, ingredients, cuisine_name, ...row }) => ({
      ...row,
      cuisine: cuisine_name,
      search_text: normalizeForSearch([row.name, row.description, ...ingredients].join(' ')),
    }));
    await db.query(
      `INSERT INTO recipes (id, name, description, calories, prep_time, protein, carbs, fat,
                            thumbnail, category, popularity, search_text,
                            servings, cuisine, original_name, source, source_url)
       SELECT id, name, description, calories, prep_time, protein, carbs, fat,
              thumbnail, category, popularity, search_text,
              servings, cuisine, original_name, source, source_url
       FROM jsonb_to_recordset($1::text::jsonb) AS s(
         id text, name text, description text, calories integer, prep_time integer,
         protein double precision, carbs double precision, fat double precision,
         thumbnail text, category text, popularity integer, search_text text,
         servings integer, cuisine text, original_name text, source text, source_url text)
       ON CONFLICT (id) DO UPDATE SET
         name = excluded.name, description = excluded.description, calories = excluded.calories,
         prep_time = excluded.prep_time, protein = excluded.protein, carbs = excluded.carbs,
         fat = excluded.fat, thumbnail = excluded.thumbnail, category = excluded.category,
         popularity = excluded.popularity, search_text = excluded.search_text,
         servings = excluded.servings, cuisine = excluded.cuisine,
         original_name = excluded.original_name, source = excluded.source,
         source_url = excluded.source_url, updated_at = now()`,
      [JSON.stringify(rows)]
    );

    for (const table of ['recipe_tags', 'recipe_contains', 'recipe_ingredients', 'recipe_steps']) {
      await db.query(`DELETE FROM ${table} WHERE recipe_id = ANY($1::text[])`, [ids]);
    }
    for (const [key, column] of [['tags', 'tag'], ['contains', 'item']] as const) {
      await db.query(
        `INSERT INTO recipe_${key} (recipe_id, ${column})
         SELECT recipe_id, text FROM jsonb_to_recordset($1::text::jsonb) AS s(recipe_id text, text text)`,
        [children(key)]
      );
    }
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
  const { rows } = await db.query<{ id: string; tags: number; contains: number; ingredients: number; steps: number }>(
    `SELECT id,
            (SELECT count(*)::int FROM recipe_tags WHERE recipe_id = r.id) AS tags,
            (SELECT count(*)::int FROM recipe_contains WHERE recipe_id = r.id) AS contains,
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
      row.contains !== r.contains.length ||
      row.ingredients !== r.ingredients.length ||
      row.steps !== r.steps.length
    ) {
      throw new Error(`Verification failed for ${r.id}; nothing was saved.`);
    }
  }
}
