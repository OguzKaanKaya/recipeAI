import { rm } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { assertValid, type SourceRecipe } from './source.ts';

const SCHEMA = `
  CREATE TABLE cuisines (id TEXT PRIMARY KEY, name TEXT NOT NULL);
  CREATE TABLE recipes (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL,
    calories INTEGER NOT NULL, prep_time INTEGER NOT NULL,
    protein REAL NOT NULL, carbs REAL NOT NULL, fat REAL NOT NULL,
    thumbnail TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('yemek', 'icecek')),
    popularity INTEGER NOT NULL DEFAULT 0,
    original_name TEXT, cuisine TEXT NOT NULL REFERENCES cuisines(id),
    servings INTEGER NOT NULL, source TEXT NOT NULL, source_url TEXT
  );
  CREATE TABLE recipe_tags (
    recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE, tag TEXT NOT NULL,
    PRIMARY KEY (recipe_id, tag)
  ) WITHOUT ROWID;
  CREATE TABLE recipe_contains (
    recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE, item TEXT NOT NULL,
    PRIMARY KEY (recipe_id, item)
  ) WITHOUT ROWID;
  CREATE TABLE recipe_ingredients (
    recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    position INTEGER NOT NULL, text TEXT NOT NULL,
    PRIMARY KEY (recipe_id, position)
  ) WITHOUT ROWID;
  CREATE TABLE recipe_steps (
    recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    position INTEGER NOT NULL, text TEXT NOT NULL,
    PRIMARY KEY (recipe_id, position)
  ) WITHOUT ROWID;
  CREATE INDEX idx_recipe_tags_tag ON recipe_tags(tag);
  CREATE TABLE schema_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE VIRTUAL TABLE recipes_fts USING fts5(
    name, description, ingredients_text, content='', tokenize='unicode61'
  );`;

/** Writes the offline database that is bundled with the app, replacing `file`. */
export async function buildAppDb(file: string, recipes: SourceRecipe[]): Promise<void> {
  assertValid(recipes);
  // Side files of the previous database must not be applied to the new one.
  for (const suffix of ['', '-wal', '-shm', '-journal']) await rm(file + suffix, { force: true });

  const db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA foreign_keys = ON; BEGIN');
    db.exec(SCHEMA);
    const insert = (table: string, columns: string) => {
      const marks = columns.split(',').map(() => '?').join(', ');
      return db.prepare(`INSERT INTO ${table} (${columns}) VALUES (${marks})`);
    };

    const cuisine = insert('cuisines', 'id, name');
    for (const [id, name] of new Map(recipes.map((r) => [r.cuisine, r.cuisine_name]))) {
      cuisine.run(id, name);
    }
    const recipe = insert(
      'recipes',
      'id, name, description, calories, prep_time, protein, carbs, fat, thumbnail, category, ' +
        'popularity, original_name, cuisine, servings, source, source_url'
    );
    const tag = insert('recipe_tags', 'recipe_id, tag');
    const contains = insert('recipe_contains', 'recipe_id, item');
    const ingredient = insert('recipe_ingredients', 'recipe_id, position, text');
    const step = insert('recipe_steps', 'recipe_id, position, text');
    const fts = insert('recipes_fts', 'rowid, name, description, ingredients_text');

    for (const r of recipes) {
      const { lastInsertRowid } = recipe.run(
        r.id, r.name, r.description, r.calories, r.prep_time, r.protein, r.carbs, r.fat, r.thumbnail,
        r.category, r.popularity, r.original_name, r.cuisine, r.servings, r.source, r.source_url
      );
      r.tags.forEach((text) => tag.run(r.id, text));
      r.contains.forEach((text) => contains.run(r.id, text));
      r.ingredients.forEach((text, i) => ingredient.run(r.id, i + 1, text));
      r.steps.forEach((text, i) => step.run(r.id, i + 1, text));
      fts.run(lastInsertRowid, r.name, r.description, r.ingredients.join(' '));
    }

    const meta = insert('schema_meta', 'key, value');
    meta.run('version', '2');
    meta.run('recipe_count', String(recipes.length));
    meta.run('sources', [...new Set(recipes.map((r) => r.source))].join(', '));
    db.exec("INSERT INTO recipes_fts(recipes_fts) VALUES ('optimize'); COMMIT; VACUUM;");
  } finally {
    db.close();
  }
}
