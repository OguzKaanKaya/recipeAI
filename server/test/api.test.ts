import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { before, test } from 'node:test';
import { createApp } from '../src/app.ts';
import type { Db } from '../src/db.ts';
import { importRecipes, readSqliteRecipes, type SourceRecipe } from '../src/importer.ts';
import { BUNDLED_DB, createMemoryDb } from '../src/memoryDb.ts';
import { runMigrations } from '../src/migrations.ts';
import type { Recipe, RecipePage } from '../src/recipes.ts';

let db: Db;
let source: SourceRecipe[];
let app: ReturnType<typeof createApp>;

const ids = (body: { items: Recipe[] }) => body.items.map((r) => r.id);

async function get<T>(path: string, status = 200): Promise<T> {
  const res = await app.request(path);
  assert.equal(res.status, status, `${path} -> ${res.status}`);
  return (await res.json()) as T;
}
const list = (query: string) => get<RecipePage>(`/recipes${query}`);

before(async () => {
  db = await createMemoryDb();
  source = await readSqliteRecipes(BUNDLED_DB);
  app = createApp(db, async (key) => `https://bucket.test/${key}?signed`);
});

test('every imported recipe matches the SQLite source', async () => {
  assert.equal(source.length, 8);
  for (const s of source) {
    const { prep_time, popularity: _popularity, ...rest } = s;
    assert.deepEqual(await get<Recipe>(`/recipes/${s.id}`), { ...rest, prepTime: prep_time, imageUrl: null });
    assert.doesNotMatch([s.name, s.description, ...s.ingredients, ...s.steps].join('|'), /\n| {2}/);
  }
});

test('lists match the current widgets', async () => {
  const popular = [...source].sort((a, b) => b.popularity - a.popularity).map((r) => r.id);
  assert.deepEqual(ids(await list('')), popular);
  const quick = await list('?sort=quick&maxPrepTime=20');
  assert.equal(quick.total, source.filter((r) => r.prep_time <= 20).length);
  const times = quick.items.map((r) => r.prepTime);
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
  assert.equal(new Set(ids(await get('/recipes/random?limit=5'))).size, 5);
});

test('search ignores case and Turkish accents, and treats wildcards as text', async () => {
  for (const q of ['corba', 'ÇORBA', 'çorbası mercimek']) {
    assert.deepEqual(ids(await list(`?q=${encodeURIComponent(q)}`)), ['r001'], q);
  }
  for (const q of ['ızgara', 'IZGARA', 'İzgara']) {
    assert.ok(ids(await list(`?q=${encodeURIComponent(q)}`)).includes('r006'), q);
  }
  assert.equal((await list('?q=%25')).total, 0);
  assert.equal((await list(`?q=${encodeURIComponent("' OR 1=1 --")}`)).total, 0);
});

test('filters by category and tag', async () => {
  assert.equal((await list('?category=yemek')).total, 8);
  assert.equal((await list('?category=icecek')).total, 0);
  assert.deepEqual(ids(await list('?tag=vegan')).sort(), ['r005', 'r007']);
});

test('ids keep their order, drop duplicates and skip unknown recipes', async () => {
  assert.deepEqual(ids(await list('?ids=r003,ai_1_0,r001,r003')), ['r003', 'r001']);
  assert.deepEqual(ids(await list('?ids=')), []);
  await get(`/recipes?ids=${Array.from({ length: 101 }, (_, i) => `x${i}`).join(',')}`, 400);
});

test('bad input returns 400 and missing things return 404, with Turkish messages', async () => {
  for (const q of ['page=0', 'page=abc', 'sort=x', 'category=x', 'maxPrepTime=-1', `q=${'a'.repeat(101)}`, 'q=%00']) {
    const body = await get<{ error: { code: string; message: string } }>(`/recipes?${q}`, 400);
    assert.equal(body.error.code, 'invalid_request');
  }
  const missing = await get<{ error: { message: string } }>('/recipes/r999', 404);
  assert.equal(missing.error.message, 'Tarif bulunamadı.');
  await get('/images/none.jpg', 404);
  await get('/nope', 404);
});

test('images redirect to a signed link; re-import keeps image_key', async () => {
  const memory = await createMemoryDb();
  await memory.query("UPDATE recipes SET image_key = 'r001.jpg' WHERE id = 'r001'");
  await importRecipes(memory, source);
  const withBucket = createApp(memory, async (key) => `https://bucket.test/${key}?signed`);
  const recipe = (await (await withBucket.request('/recipes/r001')).json()) as Recipe;
  assert.equal(recipe.imageUrl, '/images/r001.jpg');
  const res = await withBucket.request('/images/r001.jpg');
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), 'https://bucket.test/r001.jpg?signed');
  assert.equal((await createApp(memory, null).request('/images/r001.jpg')).status, 503);
});

test('import is repeatable, protects IDs and saves nothing on failure', async () => {
  const memory = await createMemoryDb();
  assert.deepEqual(await importRecipes(memory, source), { added: 0, updated: 8, total: 8 });
  assert.deepEqual(await runMigrations(memory), []);

  const first = source[0]!;
  await assert.rejects(importRecipes(memory, [{ ...first, name: 'Başka' }]), /already belong/);
  await assert.rejects(importRecipes(memory, [{ ...first, id: 'n1', steps: [] }]), /missing step/);
  await importRecipes(memory, [{ ...first, id: 'n1' }], { dryRun: true });
  const { rows } = await memory.query<{ n: number }>('SELECT count(*)::int AS n FROM recipes');
  assert.equal(rows[0]?.n, 8);
});

test('pagination covers every recipe exactly once', async () => {
  const memory = await createMemoryDb();
  const many = Array.from({ length: 700 }, (_, i) => ({
    ...source[i % 8]!,
    id: `t${i}`,
    popularity: 50,
  }));
  await importRecipes(memory, many);
  const paged = createApp(memory, null);
  const seen: string[] = [];
  for (let page = 1; ; page++) {
    const body = (await (await paged.request(`/recipes?page=${page}`)).json()) as RecipePage;
    seen.push(...ids(body));
    if (!body.hasMore) break;
    assert.equal(body.items.length, 20);
  }
  assert.equal(seen.length, 708);
  assert.equal(new Set(seen).size, 708);
});

test('reading the source does not change it', async () => {
  const hash = async () => createHash('sha256').update(await readFile(BUNDLED_DB)).digest('hex');
  const beforeRead = await hash();
  await readSqliteRecipes(BUNDLED_DB);
  assert.equal(await hash(), beforeRead);
});
