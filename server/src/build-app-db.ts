import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { buildAppDb } from './appDb.ts';
import { readRecipes } from './source.ts';

const file = process.argv[2];
if (!file) {
  console.error('Usage: npm run build:app-db -- <source.db>');
  process.exit(1);
}
const output = fileURLToPath(new URL('../../data/recipes.db', import.meta.url));
const recipes = await readRecipes(file);
await buildAppDb(output, recipes);
console.log(`${output}: ${recipes.length} recipes, ${((await stat(output)).size / 1e6).toFixed(2)} MB`);
