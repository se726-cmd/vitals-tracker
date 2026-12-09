import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const here = dirname(fileURLToPath(import.meta.url));
const databasePath = process.env.DATABASE_PATH || join(here, 'vitals.db');
const schemaPath = join(here, 'schema.sql');

mkdirSync(dirname(databasePath), { recursive: true });

const database = new DatabaseSync(databasePath);

try {
  database.exec(readFileSync(schemaPath, 'utf8'));
  const { patientCount } = database.prepare('SELECT COUNT(*) AS patientCount FROM patients').get();
  const { readingCount } = database.prepare('SELECT COUNT(*) AS readingCount FROM readings').get();
  console.log(`Reset ${databasePath}: seeded ${patientCount} patients and ${readingCount} readings.`);
} finally {
  database.close();
}
