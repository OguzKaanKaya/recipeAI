import { Hono } from 'hono';
import type { Db } from './db.ts';
import { SIGNED_URL_SECONDS, type SignImage } from './images.ts';
import {
  getRandomRecipes,
  getRecipesByIds,
  imageExists,
  listRecipes,
  type Category,
  type Sort,
} from './recipes.ts';

const MAX_IDS = 100;
const MAX_TEXT_LENGTH = 100;

class RequestError extends Error {
  readonly status: 400 | 404 | 503;
  readonly code: string;

  constructor(status: 400 | 404 | 503, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const invalid = (message: string) => new RequestError(400, 'invalid_request', message);

/** Reads a whole number from the query string and checks its range. */
function parseInteger(value: string | undefined, name: string, min: number, max: number) {
  if (value === undefined) return undefined;
  const number = /^\d{1,9}$/.test(value) ? Number(value) : NaN;
  if (!(number >= min && number <= max)) {
    throw invalid(`"${name}" ${min} ile ${max} arasında bir tam sayı olmalı.`);
  }
  return number;
}

function parseText(value: string | undefined, name: string) {
  if (value !== undefined && (value.length > MAX_TEXT_LENGTH || value.includes('\0'))) {
    throw invalid(`"${name}" geçersiz veya ${MAX_TEXT_LENGTH} karakterden uzun.`);
  }
  return value?.trim() || undefined;
}

function parseChoice<T extends string>(
  value: string | undefined,
  name: string,
  choices: readonly T[]
): T | undefined {
  if (value === undefined) return undefined;
  const choice = choices.find((c) => c === value);
  if (!choice) throw invalid(`"${name}" şunlardan biri olmalı: ${choices.join(', ')}.`);
  return choice;
}

export function createApp(db: Db, signImage: SignImage | null): Hono {
  const app = new Hono();

  app.get('/health', async (c) => {
    await db.query('SELECT 1');
    return c.json({ status: 'ok' });
  });

  app.get('/recipes', async (c) => {
    const idsParam = c.req.query('ids');
    if (idsParam !== undefined) {
      const ids = [...new Set(idsParam.split(',').map((id) => id.trim()).filter(Boolean))];
      if (ids.length > MAX_IDS) throw invalid(`En fazla ${MAX_IDS} tarif istenebilir.`);
      if (idsParam.includes('\0')) throw invalid('"ids" geçersiz.');
      const items = await getRecipesByIds(db, ids);
      return c.json({ items, page: 1, pageSize: MAX_IDS, total: items.length, hasMore: false });
    }

    return c.json(
      await listRecipes(db, {
        page: parseInteger(c.req.query('page'), 'page', 1, 100_000) ?? 1,
        sort: parseChoice<Sort>(c.req.query('sort'), 'sort', ['popular', 'quick']) ?? 'popular',
        q: parseText(c.req.query('q'), 'q'),
        category: parseChoice<Category>(c.req.query('category'), 'category', ['yemek', 'icecek']),
        tag: parseText(c.req.query('tag'), 'tag'),
        maxPrepTime: parseInteger(c.req.query('maxPrepTime'), 'maxPrepTime', 1, 10_000),
      })
    );
  });

  // Must stay above /recipes/:id.
  app.get('/recipes/random', async (c) => {
    const limit = parseInteger(c.req.query('limit'), 'limit', 1, 20) ?? 5;
    return c.json({ items: await getRandomRecipes(db, limit) });
  });

  app.get('/recipes/:id', async (c) => {
    const id = parseText(c.req.param('id'), 'id');
    const [recipe] = id ? await getRecipesByIds(db, [id]) : [];
    if (!recipe) throw new RequestError(404, 'not_found', 'Tarif bulunamadı.');
    return c.json(recipe);
  });

  app.get('/images/:key', async (c) => {
    const key = parseText(c.req.param('key'), 'key');
    if (!key || !(await imageExists(db, key))) {
      throw new RequestError(404, 'not_found', 'Resim bulunamadı.');
    }
    if (!signImage) throw new RequestError(503, 'images_unavailable', 'Resimler şu anda kullanılamıyor.');
    // Cached for less time than the link is valid, so a cached redirect never points to a dead link.
    c.header('Cache-Control', `private, max-age=${SIGNED_URL_SECONDS / 2}`);
    return c.redirect(await signImage(key), 302);
  });

  app.notFound((c) =>
    c.json({ error: { code: 'not_found', message: 'Sayfa bulunamadı.' } }, 404)
  );

  app.onError((err, c) => {
    if (err instanceof RequestError) {
      return c.json({ error: { code: err.code, message: err.message } }, err.status);
    }
    console.error(`[api] ${c.req.method} ${c.req.path}:`, err);
    return c.json(
      { error: { code: 'server_error', message: 'Bir sorun oluştu. Lütfen tekrar deneyin.' } },
      500
    );
  });

  return app;
}
