import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { createMemoryDb } from './memoryDb.ts';

const port = Number(process.env.PORT) || 3000;
const app = createApp(await createMemoryDb(), null);
serve({ fetch: app.fetch, port }, () =>
  console.log(`[dev] http://localhost:${port} (in-memory database, 8 recipes)`)
);
