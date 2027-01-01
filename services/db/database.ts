import * as FileSystem from 'expo-file-system/legacy';
import * as SQLite from 'expo-sqlite';
import { Asset } from 'expo-asset';

// Always passed to expo-sqlite: in Expo Go its default directory is a different one.
const DB_DIR = `${FileSystem.documentDirectory}SQLite/`;

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/** Deletes databases left by earlier app versions. A failure here only wastes space. */
async function deleteOldDatabases(currentName: string): Promise<void> {
  try {
    const files = await FileSystem.readDirectoryAsync(DB_DIR);
    const old = files.filter(f => /^recipes.*\.db/.test(f) && !f.startsWith(currentName));
    await Promise.all(
      old.map(f => FileSystem.deleteAsync(`${DB_DIR}${f}`, { idempotent: true }))
    );
  } catch (err) {
    console.warn('[db] Old databases could not be deleted:', err);
  }
}

/**
 * Copies the bundled database to the device and opens it. The file name contains the hash of the
 * bundled file, so an app update with new recipes installs the new database by itself.
 */
async function openBundledDatabase(): Promise<SQLite.SQLiteDatabase> {
  const asset = Asset.fromModule(require('../../data/recipes.db'));
  const name = `recipes-${asset.hash ?? 'bundled'}.db`;
  const path = `${DB_DIR}${name}`;

  const fileInfo = await FileSystem.getInfoAsync(path);
  if (!fileInfo.exists) {
    await FileSystem.makeDirectoryAsync(DB_DIR, { intermediates: true });
    await asset.downloadAsync();
    if (!asset.localUri) throw new Error('The bundled database could not be read.');
    // Copy under another name first, so an interrupted copy is never taken for a finished one.
    const partial = `${path}.partial`;
    await FileSystem.deleteAsync(partial, { idempotent: true });
    await FileSystem.copyAsync({ from: asset.localUri, to: partial });
    await FileSystem.moveAsync({ from: partial, to: path });
  }

  const db = await SQLite.openDatabaseAsync(name, undefined, DB_DIR);
  try {
    const meta = await db.getFirstAsync<{ value: string }>(
      "SELECT value FROM schema_meta WHERE key = 'version'"
    );
    if (!meta) throw new Error('The database has no version.');
  } catch (err) {
    // Remove the unusable file so that the next attempt copies it again.
    await db.closeAsync();
    await FileSystem.deleteAsync(path, { idempotent: true });
    throw err;
  }

  await deleteOldDatabases(name);
  return db;
}

/** Returns the shared connection. Rejects when the database can't be opened; the next call retries. */
export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = openBundledDatabase().catch(err => {
      dbPromise = null;
      console.error('[db] The database could not be opened:', err);
      throw err;
    });
  }
  return dbPromise;
}
