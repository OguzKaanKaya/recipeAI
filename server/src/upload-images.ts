import { parseArgs } from 'node:util';
import { createPool } from './db.ts';
import { createImageUploader } from './images.ts';
import { uploadImages } from './uploader.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { 'dry-run': { type: 'boolean' }, force: { type: 'boolean' } },
});
const dir = positionals[0];
if (!dir) {
  console.error('Usage: npm run upload-images -- <folder> [--dry-run] [--force]');
  process.exit(1);
}

const dryRun = values['dry-run'] ?? false;
const put = dryRun ? null : createImageUploader();
if (!dryRun && !put) {
  console.error('The bucket variables are missing; see .env.example.');
  process.exit(1);
}

const { db, close } = createPool();
try {
  const result = await uploadImages(db, dir, put, values.force);
  console.log(
    `${dryRun ? 'Dry run, nothing uploaded. ' : ''}Uploaded: ${result.uploaded}, ` +
      `already there: ${result.skipped}, missing: ${result.missing.length}`
  );
  if (result.missing.length > 0) console.log(result.missing.join('\n'));
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await close();
}
