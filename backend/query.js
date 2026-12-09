import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const here = dirname(fileURLToPath(import.meta.url));
const databasePath = process.env.DATABASE_PATH || join(here, 'vitals.db');
const sql = process.argv.slice(2).join(' ').trim();

if (!sql) {
  console.error('Usage: node query.js "<SQL query>"');
  process.exitCode = 1;
} else if (!existsSync(databasePath)) {
  console.error(`Database not found at ${databasePath}. Run node reset-db.js first.`);
  process.exitCode = 1;
} else {
  let database;

  try {
    database = new DatabaseSync(databasePath, { readOnly: true });
    console.table(database.prepare(sql).all());
  } catch (error) {
    console.error(`Query failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    database?.close();
  }
}
