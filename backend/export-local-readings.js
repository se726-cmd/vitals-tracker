import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const databasePath = process.argv[2];
if (!databasePath) {
  throw new Error('Usage: node backend/export-local-readings.js <path-to-vitals.db>');
}

const local = new DatabaseSync(resolve(databasePath), { readOnly: true });
const seed = new DatabaseSync(':memory:');
seed.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));

const patientColumns = 'id, name, birth_year, condition';
const localPatients = local.prepare(`SELECT ${patientColumns} FROM patients ORDER BY id`).all();
const seedPatients = seed.prepare(`SELECT ${patientColumns} FROM patients ORDER BY id`).all();
if (JSON.stringify(localPatients) !== JSON.stringify(seedPatients)) {
  throw new Error('The local patient list differs from the starter data; export cancelled to avoid mislabeling readings.');
}

const readingColumns = 'patient_id, time_taken, systolic, diastolic, heart_rate, glucose_mg_dl, note';
const localReadings = local.prepare(`SELECT ${readingColumns} FROM readings ORDER BY id`).all();
const seedReadings = seed.prepare(`SELECT ${readingColumns} FROM readings`).all();
const readingKey = (reading) => JSON.stringify([
  reading.patient_id,
  reading.time_taken,
  reading.systolic,
  reading.diastolic,
  reading.heart_rate,
  reading.glucose_mg_dl,
  reading.note,
]);
const seedKeys = new Set(seedReadings.map(readingKey));
const additionalReadings = localReadings.filter((reading) => !seedKeys.has(readingKey(reading)));
const patientIds = new Set(seedPatients.map(({ id }) => id));

if (additionalReadings.some(({ patient_id }) => !patientIds.has(patient_id))) {
  throw new Error('A local reading refers to a patient not present in the cloud starter data; export cancelled.');
}

process.stdout.write(`${JSON.stringify({ version: 1, readings: additionalReadings }, null, 2)}\n`);
process.stderr.write(
  `Exported ${additionalReadings.length} additional reading(s); skipped ${localReadings.length - additionalReadings.length} starter reading(s).\n`,
);

local.close();
seed.close();
