import { serve } from '@hono/node-server';
import { readAiOptions } from './aiConfig.ts';
import { createApp } from './app.ts';
import { createPool } from './db.ts';
import { createImageSigner } from './images.ts';

const { db, close } = createPool();
const port = Number(process.env.PORT) || 3000;
const app = createApp(db, createImageSigner(), readAiOptions());
const server = serve({ fetch: app.fetch, port }, () =>
  console.log(`[api] listening on port ${port}`)
);

process.on('SIGTERM', () => {
  server.close(() => void close().then(() => process.exit(0)));
});
