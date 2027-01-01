import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Db } from './db.ts';
import type { PutImage } from './images.ts';

const PARALLEL_UPLOADS = 8;

export interface UploadResult {
  uploaded: number;
  /** Recipes that already had an image. */
  skipped: number;
  /** Recipe IDs without a usable JPEG in the folder. */
  missing: string[];
}

/**
 * Uploads `<recipe id>.jpg` files and stores their keys. A key is saved only after its upload
 * succeeds, so an interrupted run can simply be started again. `put` is null for a dry run.
 */
export async function uploadImages(
  db: Db,
  dir: string,
  put: PutImage | null,
  force = false
): Promise<UploadResult> {
  const files = new Set(await readdir(dir));
  const { rows } = await db.query<{ id: string; image_key: string | null }>(
    'SELECT id, image_key FROM recipes ORDER BY id'
  );
  const queue = rows.filter((r) => force || !r.image_key);
  const result: UploadResult = { uploaded: 0, skipped: rows.length - queue.length, missing: [] };

  const worker = async () => {
    for (let row = queue.shift(); row; row = queue.shift()) {
      const key = `${row.id}.jpg`;
      const body = files.has(key) ? await readFile(join(dir, key)) : null;
      if (!body || body[0] !== 0xff || body[1] !== 0xd8) {
        result.missing.push(row.id);
        continue;
      }
      if (put) {
        await put(key, body);
        await db.query('UPDATE recipes SET image_key = $1 WHERE id = $2', [key, row.id]);
      }
      result.uploaded++;
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_UPLOADS }, worker));
  result.missing.sort();
  return result;
}
