import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { STEP_CORRECTIONS } from './corrections.ts';
import { cleanText } from './text.ts';

/** A recipe as stored in the SQLite source (data/full/) and in the app's bundled recipes.db. */
export interface SourceRecipe {
  id: string;
  name: string;
  original_name: string | null;
  description: string;
  calories: number;
  prep_time: number;
  servings: number;
  protein: number;
  carbs: number;
  fat: number;
  thumbnail: string;
  category: string;
  popularity: number;
  cuisine: string;
  cuisine_name: string;
  source: string;
  source_url: string | null;
  tags: string[];
  contains: string[];
  ingredients: string[];
  steps: string[];
}

function correctStep(recipeId: string, step: string): string {
  return (STEP_CORRECTIONS[recipeId] ?? []).reduce((text, c) => text.replace(c.from, c.to), step);
}

/** Reads and cleans all recipes. Works on a temporary copy; the source file is never opened. */
export async function readRecipes(file: string): Promise<SourceRecipe[]> {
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
      const contains = texts(
        'SELECT recipe_id, item AS text FROM recipe_contains ORDER BY recipe_id, item'
      );
      const ingredients = texts(
        'SELECT recipe_id, text FROM recipe_ingredients ORDER BY recipe_id, position'
      );
      const steps = texts('SELECT recipe_id, text FROM recipe_steps ORDER BY recipe_id, position');
      const rows = sqlite
        .prepare(
          `SELECT r.id, r.name, r.original_name, r.description, r.calories, r.prep_time, r.servings,
                  r.protein, r.carbs, r.fat, r.thumbnail, r.category, r.popularity,
                  r.cuisine, c.name AS cuisine_name, r.source, r.source_url
           FROM recipes r LEFT JOIN cuisines c ON c.id = r.cuisine ORDER BY r.id`
        )
        .all() as unknown as Omit<SourceRecipe, 'tags' | 'contains' | 'ingredients' | 'steps'>[];

      return rows.map((row) => ({
        ...row,
        name: cleanText(String(row.name ?? '')),
        original_name: cleanText(String(row.original_name ?? '')) || null,
        description: cleanText(String(row.description ?? '')),
        tags: tags.get(row.id) ?? [],
        contains: contains.get(row.id) ?? [],
        ingredients: ingredients.get(row.id) ?? [],
        steps: (steps.get(row.id) ?? []).map((step) => correctStep(row.id, step)),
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
    for (const field of ['name', 'description', 'thumbnail', 'cuisine', 'cuisine_name', 'source'] as const) {
      if (!r[field]) add(`empty ${field}`);
    }
    if (r.category !== 'yemek' && r.category !== 'icecek') add(`unknown category "${r.category}"`);
    for (const field of ['calories', 'prep_time', 'popularity', 'servings'] as const) {
      if (!Number.isInteger(r[field]) || r[field] < 0) add(`invalid ${field}: ${r[field]}`);
    }
    if (r.servings === 0) add('servings is 0');
    for (const field of ['protein', 'carbs', 'fat'] as const) {
      if (!Number.isFinite(r[field]) || r[field] < 0) add(`invalid ${field}: ${r[field]}`);
    }
    if (r.ingredients.length === 0 || r.ingredients.includes('')) add('missing ingredient text');
    if (r.steps.length === 0 || r.steps.includes('')) add('missing step text');
    if (r.tags.includes('') || r.contains.includes('')) add('empty tag');
    for (const { to } of STEP_CORRECTIONS[r.id] ?? []) {
      if (!r.steps.some((step) => step.includes(to))) add(`correction was not applied: "${to}"`);
    }
    const text = [r.name, r.description, ...r.ingredients, ...r.steps].join(' ');
    const foreign = text.match(/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]+/u);
    if (foreign) add(`unexpected characters "${foreign[0]}"`);
  }
  return problems;
}

export function assertValid(recipes: SourceRecipe[]): void {
  const problems = findProblems(recipes);
  if (problems.length > 0) throw new Error(`Stopped, the data has problems:\n${problems.join('\n')}`);
}
