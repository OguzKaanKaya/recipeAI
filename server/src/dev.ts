import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { readAiOptions } from './aiConfig.ts';
import { createApp } from './app.ts';
import { createMemoryDb } from './memoryDb.ts';
import { readRecipes } from './source.ts';

const port = Number(process.env.PORT) || 3000;
const recipes = await readRecipes(fileURLToPath(new URL('../../data/recipes.db', import.meta.url)));
const app = createApp(await createMemoryDb(recipes), null, readAiOptions());
serve({ fetch: app.fetch, port }, () =>
  console.log(`[dev] http://localhost:${port} (in-memory database, ${recipes.length} recipes)`)
);
