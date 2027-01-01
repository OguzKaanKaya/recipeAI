import { parseArgs } from 'node:util';
import { withClient } from './db.ts';
import { importRecipes } from './importer.ts';
import { readRecipes } from './source.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { 'dry-run': { type: 'boolean' }, 'allow-rename': { type: 'boolean' } },
});
const file = positionals[0];
if (!file) {
  console.error('Usage: npm run import -- <file.db> [--dry-run] [--allow-rename]');
  process.exit(1);
}

try {
  const recipes = await readRecipes(file);
  const dryRun = values['dry-run'] ?? false;
  const result = await withClient((db) =>
    importRecipes(db, recipes, { dryRun, allowRename: values['allow-rename'] })
  );
  console.log(
    `${dryRun ? 'Dry run, nothing saved. ' : ''}Read: ${recipes.length}, added: ${result.added}, ` +
      `updated: ${result.updated}, total in database: ${result.total}`
  );
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
