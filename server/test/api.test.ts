import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.ts';
import { buildAppDb } from '../src/appDb.ts';
import type { Db } from '../src/db.ts';
import { importRecipes } from '../src/importer.ts';
import { createMemoryDb } from '../src/memoryDb.ts';
import { runMigrations } from '../src/migrations.ts';
import type { Recipe, RecipePage } from '../src/recipes.ts';
import { readRecipes } from '../src/source.ts';
import { uploadImages } from '../src/uploader.ts';
import { fixture } from './fixture.ts';

const first = fixture[0]!;
let db: Db;
let dir: string;
let app: ReturnType<typeof createApp>;

const ids = (body: { items: Recipe[] }) => body.items.map((r) => r.id);

async function get<T>(path: string, status = 200): Promise<T> {
  const res = await app.request(path);
  assert.equal(res.status, status, `${path} -> ${res.status}`);
  return (await res.json()) as T;
}
const list = (query: string) => get<RecipePage>(`/recipes${query}`);

before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'recipeai-test-'));
  db = await createMemoryDb(fixture);
  app = createApp(db, null);
});
after(() => rm(dir, { recursive: true, force: true }));

test('the API returns every field of every recipe', async () => {
  for (const s of fixture) {
    const { prep_time, popularity: _p, cuisine: _c, cuisine_name, original_name, source_url, ...rest } = s;
    assert.deepEqual(await get<Recipe>(`/recipes/${s.id}`), {
      ...rest,
      prepTime: prep_time,
      cuisine: cuisine_name,
      originalName: original_name,
      sourceUrl: source_url,
      imageUrl: null,
    });
  }
});

test('lists are sorted and limited', async () => {
  const popular = await list('');
  assert.deepEqual(ids(popular).slice(0, 4), ['t001', 't002', 't003', 't100']);
  const quick = await list('?sort=quick&maxPrepTime=20');
  assert.deepEqual(ids(quick), ['t003', 't002']);
  assert.equal(new Set(ids(await get('/recipes/random?limit=5'))).size, 5);
});

test('pagination covers every recipe exactly once', async () => {
  const pages = [await list('?page=1'), await list('?page=2'), await list('?page=3')];
  assert.deepEqual(pages.map((p) => p.items.length), [20, 20, 5]);
  assert.deepEqual(pages.map((p) => p.hasMore), [true, true, false]);
  assert.equal(new Set(pages.flatMap(ids)).size, fixture.length);
  assert.deepEqual((await list('?page=99')).items, []);
});

test('search ignores case and Turkish accents, and treats wildcards as text', async () => {
  for (const q of ['corba', 'ÇORBA', 'çorbası mercimek']) {
    assert.deepEqual(ids(await list(`?q=${encodeURIComponent(q)}`)), ['t001'], q);
  }
  for (const q of ['ızgara', 'IZGARA', 'İzgara', 'kofte']) {
    assert.deepEqual(ids(await list(`?q=${encodeURIComponent(q)}`)), ['t002'], q);
  }
  assert.equal((await list('?q=%25')).total, 0);
  assert.equal((await list(`?q=${encodeURIComponent("' OR 1=1 --")}`)).total, 0);
});

test('filters by category and tag', async () => {
  assert.equal((await list('?category=yemek')).total, fixture.length - 1);
  assert.deepEqual(ids(await list('?category=icecek')), ['t003']);
  assert.deepEqual(ids(await list('?tag=vegan')), ['t001', 't003']);
});

test('ids keep their order, drop duplicates and skip unknown recipes', async () => {
  assert.deepEqual(ids(await list('?ids=t003,r001,ai_1_0,t001,t003')), ['t003', 't001']);
  assert.deepEqual(ids(await list('?ids=')), []);
  await get(`/recipes?ids=${Array.from({ length: 101 }, (_, i) => `x${i}`).join(',')}`, 400);
});

test('bad input returns 400 and missing things return 404, with Turkish messages', async () => {
  for (const q of ['page=0', 'page=abc', 'sort=x', 'category=x', 'maxPrepTime=-1', `q=${'a'.repeat(101)}`, 'q=%00']) {
    const body = await get<{ error: { code: string; message: string } }>(`/recipes?${q}`, 400);
    assert.equal(body.error.code, 'invalid_request');
  }
  const missing = await get<{ error: { message: string } }>('/recipes/r001', 404);
  assert.equal(missing.error.message, 'Tarif bulunamadı.');
  await get('/images/none.jpg', 404);
  await get('/nope', 404);
});

test('import is repeatable, protects IDs and saves nothing on failure', async () => {
  const memory = await createMemoryDb(fixture);
  const total = fixture.length;
  assert.deepEqual(await importRecipes(memory, fixture), { added: 0, updated: total, total });
  assert.deepEqual(await runMigrations(memory), []);

  await assert.rejects(importRecipes(memory, [{ ...first, name: 'Başka' }]), /already belong/);
  const broken = { ...first, id: 'n1' };
  await assert.rejects(importRecipes(memory, [{ ...broken, steps: [] }]), /missing step/);
  await assert.rejects(importRecipes(memory, [{ ...broken, servings: 0 }]), /servings/);
  await assert.rejects(importRecipes(memory, [{ ...broken, steps: ['sıkı وفي'] }]), /unexpected/);
  await importRecipes(memory, [broken], { dryRun: true });
  const { rows } = await memory.query<{ n: number }>('SELECT count(*)::int AS n FROM recipes');
  assert.equal(rows[0]?.n, total);
});

test('the app database round-trips, and broken source sentences are corrected', async () => {
  const file = join(dir, 'recipes.db');
  await writeFile(`${file}-wal`, 'left over from an older database');
  await buildAppDb(file, fixture);
  const bytes = await readFile(file);
  assert.deepEqual(await readRecipes(file), fixture);
  assert.deepEqual(await readFile(file), bytes, 'reading must not change the source');

  // The real source stores this "í" as two characters.
  const sentence = { ...first, id: 'mealdb-53025' };
  const broken = 'Suya kırmızı mercimek at díğer.'.normalize('NFD');
  await buildAppDb(file, [{ ...sentence, steps: ['Suya kırmızı mercimek atmaktır.'] }]);
  const sqlite = new DatabaseSync(file);
  sqlite.prepare('UPDATE recipe_steps SET text = ?').run(broken);
  sqlite.close();
  assert.deepEqual((await readRecipes(file))[0]?.steps, ['Suya kırmızı mercimek atmaktır.']);
  await assert.rejects(buildAppDb(file, [{ ...sentence, steps: ['Başka.'] }]), /not applied/);
});

test('images are uploaded once, and served through a signed link', async () => {
  const memory = await createMemoryDb(fixture.slice(0, 3));
  const images = join(dir, 'images');
  await mkdir(images);
  await writeFile(join(images, 't001.jpg'), Uint8Array.of(0xff, 0xd8, 0xff));
  await writeFile(join(images, 't002.jpg'), 'not a jpeg');

  const keys: string[] = [];
  const put = async (key: string) => void keys.push(key);
  const missing = ['t002', 't003'];
  assert.deepEqual(await uploadImages(memory, images, null), { uploaded: 1, skipped: 0, missing });
  assert.deepEqual(await uploadImages(memory, images, put), { uploaded: 1, skipped: 0, missing });
  assert.deepEqual(await uploadImages(memory, images, put), { uploaded: 0, skipped: 1, missing });
  assert.deepEqual(keys, ['t001.jpg']);

  await importRecipes(memory, fixture.slice(0, 3)); // must keep image_key
  const withBucket = createApp(memory, async (key) => `https://bucket.test/${key}?signed`);
  const recipe = (await (await withBucket.request('/recipes/t001')).json()) as Recipe;
  assert.equal(recipe.imageUrl, '/images/t001.jpg');
  const res = await withBucket.request('/images/t001.jpg');
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), 'https://bucket.test/t001.jpg?signed');
  assert.equal((await createApp(memory, null).request('/images/t001.jpg')).status, 503);
});
