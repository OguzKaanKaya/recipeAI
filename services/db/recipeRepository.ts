import * as SQLite from 'expo-sqlite';
import { Recipe } from '../../types/recipe';
import { apiUrl } from '../apiClient';
import { getDatabase } from './database';

// Flat row shape returned by the `recipes` table
type RecipeRow = {
  id: string;
  name: string;
  description: string;
  calories: number;
  prep_time: number;
  protein: number;
  carbs: number;
  fat: number;
  thumbnail: string;
  category: 'yemek' | 'icecek';
  popularity: number;
  servings: number;
};

// Fetches related tags/ingredients/steps and assembles full Recipe objects.
// Uses 3 IN-queries regardless of result set size to avoid N+1.
async function hydrateRecipes(
  db: SQLite.SQLiteDatabase,
  rows: RecipeRow[]
): Promise<Recipe[]> {
  if (rows.length === 0) return [];

  const ids = rows.map(r => r.id);
  const placeholders = ids.map(() => '?').join(',');

  const [tagRows, ingredientRows, stepRows] = await Promise.all([
    db.getAllAsync<{ recipe_id: string; tag: string }>(
      `SELECT recipe_id, tag FROM recipe_tags WHERE recipe_id IN (${placeholders})`,
      ids
    ),
    db.getAllAsync<{ recipe_id: string; text: string }>(
      `SELECT recipe_id, text FROM recipe_ingredients WHERE recipe_id IN (${placeholders}) ORDER BY position ASC`,
      ids
    ),
    db.getAllAsync<{ recipe_id: string; text: string }>(
      `SELECT recipe_id, text FROM recipe_steps WHERE recipe_id IN (${placeholders}) ORDER BY position ASC`,
      ids
    ),
  ]);

  const tagMap = new Map<string, string[]>();
  const ingredientMap = new Map<string, string[]>();
  const stepMap = new Map<string, string[]>();

  for (const t of tagRows) {
    if (!tagMap.has(t.recipe_id)) tagMap.set(t.recipe_id, []);
    tagMap.get(t.recipe_id)!.push(t.tag);
  }
  for (const i of ingredientRows) {
    if (!ingredientMap.has(i.recipe_id)) ingredientMap.set(i.recipe_id, []);
    ingredientMap.get(i.recipe_id)!.push(i.text);
  }
  for (const s of stepRows) {
    if (!stepMap.has(s.recipe_id)) stepMap.set(s.recipe_id, []);
    stepMap.get(s.recipe_id)!.push(s.text);
  }

  return rows.map(row => ({
    id: row.id,
    name: row.name,
    description: row.description,
    calories: row.calories,
    prepTime: row.prep_time,
    protein: row.protein,
    carbs: row.carbs,
    fat: row.fat,
    thumbnail: row.thumbnail,
    category: row.category,
    servings: row.servings,
    // Same address as from the server, so images seen before are found in the cache offline.
    imageUrl: apiUrl(`/images/${encodeURIComponent(row.id)}.jpg`),
    tags: tagMap.get(row.id) ?? [],
    ingredients: ingredientMap.get(row.id) ?? [],
    steps: stepMap.get(row.id) ?? [],
  }));
}

// ─── Public DAO API ───────────────────────────────────────────────────────────
// All functions reject when the database is unavailable; callers show the error.

export async function getRecipeById(id: string): Promise<Recipe | null> {
  const db = await getDatabase();

  const row = await db.getFirstAsync<RecipeRow>(
    'SELECT * FROM recipes WHERE id = ?',
    [id]
  );
  if (!row) return null;
  const results = await hydrateRecipes(db, [row]);
  return results[0] ?? null;
}

/** Returns the recipes in the order of `ids`; IDs that no longer exist are left out. */
export async function getRecipesByIds(ids: string[]): Promise<Recipe[]> {
  if (ids.length === 0) return [];
  const db = await getDatabase();

  const placeholders = ids.map(() => '?').join(',');
  const rows = await db.getAllAsync<RecipeRow>(
    `SELECT * FROM recipes WHERE id IN (${placeholders})`,
    ids
  );
  const hydrated = await hydrateRecipes(db, rows);
  const byId = new Map(hydrated.map(r => [r.id, r]));
  return ids.flatMap(id => (byId.has(id) ? [byId.get(id)!] : []));
}

export async function getAllRecipes(limit?: number, offset?: number): Promise<Recipe[]> {
  const db = await getDatabase();

  const rows = await db.getAllAsync<RecipeRow>(
    'SELECT * FROM recipes LIMIT ? OFFSET ?',
    [limit ?? -1, offset ?? 0]
  );
  return hydrateRecipes(db, rows);
}

export async function getPopularRecipes(limit: number, offset = 0): Promise<Recipe[]> {
  const db = await getDatabase();

  const rows = await db.getAllAsync<RecipeRow>(
    'SELECT * FROM recipes ORDER BY popularity DESC, id LIMIT ? OFFSET ?',
    [limit, offset]
  );
  return hydrateRecipes(db, rows);
}

export async function getRecipesByTag(tag: string, limit?: number): Promise<Recipe[]> {
  const db = await getDatabase();

  const rows = await db.getAllAsync<RecipeRow>(
    `SELECT r.* FROM recipes r
     JOIN recipe_tags rt ON r.id = rt.recipe_id
     WHERE rt.tag = ?
     LIMIT ?`,
    [tag, limit ?? -1]
  );
  return hydrateRecipes(db, rows);
}

export async function getRecipesByTags(
  tags: string[],
  matchAll = false,
  limit?: number
): Promise<Recipe[]> {
  const db = await getDatabase();

  const placeholders = tags.map(() => '?').join(',');
  const rows = matchAll
    ? await db.getAllAsync<RecipeRow>(
        `SELECT r.* FROM recipes r
         JOIN recipe_tags rt ON r.id = rt.recipe_id
         WHERE rt.tag IN (${placeholders})
         GROUP BY r.id
         HAVING COUNT(DISTINCT rt.tag) = ?
         LIMIT ?`,
        [...tags, tags.length, limit ?? -1]
      )
    : await db.getAllAsync<RecipeRow>(
        `SELECT DISTINCT r.* FROM recipes r
         JOIN recipe_tags rt ON r.id = rt.recipe_id
         WHERE rt.tag IN (${placeholders})
         LIMIT ?`,
        [...tags, limit ?? -1]
      );
  return hydrateRecipes(db, rows);
}

export async function getRecipesByCategory(
  category: 'yemek' | 'icecek',
  limit?: number
): Promise<Recipe[]> {
  const db = await getDatabase();

  const rows = await db.getAllAsync<RecipeRow>(
    'SELECT * FROM recipes WHERE category = ? LIMIT ?',
    [category, limit ?? -1]
  );
  return hydrateRecipes(db, rows);
}

export async function getQuickRecipes(
  maxPrepTime: number,
  limit?: number,
  offset = 0
): Promise<Recipe[]> {
  const db = await getDatabase();

  const rows = await db.getAllAsync<RecipeRow>(
    'SELECT * FROM recipes WHERE prep_time <= ? ORDER BY prep_time ASC, popularity DESC, id LIMIT ? OFFSET ?',
    [maxPrepTime, limit ?? -1, offset]
  );
  return hydrateRecipes(db, rows);
}

export async function searchRecipes(query: string, limit?: number): Promise<Recipe[]> {
  const db = await getDatabase();

  // FTS5 search; falls back to LIKE if the virtual table is not yet populated
  try {
    const ftsQuery = query
      .trim()
      .split(/\s+/)
      .map(w => `"${w}"*`)
      .join(' ');
    const rows = await db.getAllAsync<RecipeRow>(
      `SELECT r.* FROM recipes r
       WHERE r.rowid IN (SELECT rowid FROM recipes_fts WHERE recipes_fts MATCH ?)
       LIMIT ?`,
      [ftsQuery, limit ?? 20]
    );
    return hydrateRecipes(db, rows);
  } catch {
    const pattern = `%${query}%`;
    const rows = await db.getAllAsync<RecipeRow>(
      'SELECT * FROM recipes WHERE name LIKE ? OR description LIKE ? LIMIT ?',
      [pattern, pattern, limit ?? 20]
    );
    return hydrateRecipes(db, rows);
  }
}

export async function getRandomRecipes(limit: number): Promise<Recipe[]> {
  const db = await getDatabase();

  const rows = await db.getAllAsync<RecipeRow>(
    'SELECT * FROM recipes ORDER BY RANDOM() LIMIT ?',
    [limit]
  );
  return hydrateRecipes(db, rows);
}

export async function getRecipesExcluding(
  excludeIds: string[],
  limit: number
): Promise<Recipe[]> {
  const db = await getDatabase();

  if (excludeIds.length === 0) {
    return getAllRecipes(limit);
  }

  const placeholders = excludeIds.map(() => '?').join(',');
  const rows = await db.getAllAsync<RecipeRow>(
    `SELECT * FROM recipes WHERE id NOT IN (${placeholders}) LIMIT ?`,
    [...excludeIds, limit]
  );
  return hydrateRecipes(db, rows);
}
