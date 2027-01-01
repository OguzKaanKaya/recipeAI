import type { Db } from './db.ts';
import { normalizeForSearch } from './text.ts';

export const PAGE_SIZE = 20;

export type Category = 'yemek' | 'icecek';
export type Sort = 'popular' | 'quick';

/** `Recipe` in the app (types/recipe.ts) plus the fields from `servings` on. */
export interface Recipe {
  id: string;
  name: string;
  description: string;
  calories: number;
  prepTime: number;
  protein: number;
  carbs: number;
  fat: number;
  tags: string[];
  thumbnail: string;
  ingredients: string[];
  steps: string[];
  category: Category;
  /** Nutrition values are per serving; ingredients are for all servings. */
  servings: number;
  /** Turkish name, such as "Yunan". */
  cuisine: string;
  /** Allergens and other notable contents, such as "gluten". */
  contains: string[];
  originalName: string | null;
  source: string;
  sourceUrl: string | null;
  /** Path on this server, or null when the recipe has no image. */
  imageUrl: string | null;
}

export interface RecipePage {
  items: Recipe[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

export interface RecipeFilters {
  page: number;
  sort: Sort;
  q?: string;
  category?: Category;
  tag?: string;
  maxPrepTime?: number;
}

type RecipeRow = Omit<Recipe, 'imageUrl'> & { imageKey: string | null };

const SELECT_RECIPE = `
  SELECT r.id, r.name, r.description, r.calories, r.prep_time AS "prepTime",
         r.protein, r.carbs, r.fat, r.thumbnail, r.category, r.servings, r.cuisine,
         r.original_name AS "originalName", r.source, r.source_url AS "sourceUrl",
         r.image_key AS "imageKey",
         ARRAY(SELECT tag FROM recipe_tags WHERE recipe_id = r.id ORDER BY tag COLLATE "C") AS tags,
         ARRAY(SELECT item FROM recipe_contains WHERE recipe_id = r.id ORDER BY item COLLATE "C") AS contains,
         ARRAY(SELECT text FROM recipe_ingredients WHERE recipe_id = r.id ORDER BY position) AS ingredients,
         ARRAY(SELECT text FROM recipe_steps WHERE recipe_id = r.id ORDER BY position) AS steps
  FROM recipes r`;

const ORDER_BY: Record<Sort, string> = {
  popular: 'r.popularity DESC, r.id',
  quick: 'r.prep_time, r.popularity DESC, r.id',
};

function toRecipe({ imageKey, ...recipe }: RecipeRow): Recipe {
  return { ...recipe, imageUrl: imageKey ? `/images/${encodeURIComponent(imageKey)}` : null };
}

export async function listRecipes(db: Db, filters: RecipeFilters): Promise<RecipePage> {
  const params: unknown[] = [];
  const bind = (value: unknown) => `$${params.push(value)}`;
  const where: string[] = [];

  if (filters.category) where.push(`r.category = ${bind(filters.category)}`);
  if (filters.maxPrepTime !== undefined) where.push(`r.prep_time <= ${bind(filters.maxPrepTime)}`);
  if (filters.tag) {
    where.push(
      `EXISTS (SELECT 1 FROM recipe_tags t WHERE t.recipe_id = r.id AND t.tag = ${bind(filters.tag)})`
    );
  }
  // Every word must appear somewhere in the name, description or ingredients.
  for (const word of normalizeForSearch(filters.q ?? '').split(' ').filter(Boolean)) {
    where.push(`r.search_text LIKE ${bind(`%${word.replace(/[\\%_]/g, '\\$&')}%`)}`);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const count = await db.query<{ total: number }>(
    `SELECT count(*)::int AS total FROM recipes r ${whereSql}`,
    [...params]
  );
  const total = count.rows[0]?.total ?? 0;

  const offset = (filters.page - 1) * PAGE_SIZE;
  const { rows } = await db.query<RecipeRow>(
    `${SELECT_RECIPE} ${whereSql} ORDER BY ${ORDER_BY[filters.sort]} LIMIT ${bind(PAGE_SIZE)} OFFSET ${bind(offset)}`,
    params
  );
  return {
    items: rows.map(toRecipe),
    page: filters.page,
    pageSize: PAGE_SIZE,
    total,
    hasMore: offset + rows.length < total,
  };
}

/** Returns the recipes in the order of `ids`; unknown IDs are left out. */
export async function getRecipesByIds(db: Db, ids: string[]): Promise<Recipe[]> {
  if (ids.length === 0) return [];
  const { rows } = await db.query<RecipeRow>(
    `${SELECT_RECIPE} WHERE r.id = ANY($1::text[]) ORDER BY array_position($1::text[], r.id)`,
    [ids]
  );
  return rows.map(toRecipe);
}

export async function getRandomRecipes(db: Db, limit: number): Promise<Recipe[]> {
  const { rows } = await db.query<RecipeRow>(`${SELECT_RECIPE} ORDER BY random() LIMIT $1`, [limit]);
  return rows.map(toRecipe);
}

export async function imageExists(db: Db, key: string): Promise<boolean> {
  const { rows } = await db.query('SELECT 1 FROM recipes WHERE image_key = $1', [key]);
  return rows.length > 0;
}
