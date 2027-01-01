import { withClient } from './db.ts';
import { runMigrations } from './migrations.ts';

const applied = await withClient(runMigrations);
console.log(applied.length > 0 ? `Applied: ${applied.join(', ')}` : 'Database is up to date.');
