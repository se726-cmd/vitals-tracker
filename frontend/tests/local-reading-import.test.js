import assert from 'node:assert/strict';
import test from 'node:test';
import { findUnimportedLocalReadings, parseLocalReadingsExport } from '../src/local-reading-import.js';

const sample = {
  patient_id: 1,
  time_taken: '2026-12-09T08:00:00.000Z',
  systolic: 120,
  diastolic: 80,
  heart_rate: 72,
  glucose_mg_dl: null,
  note: '',
};

test('parses supported exports and rejects readings for unknown patients', () => {
  const imported = parseLocalReadingsExport(JSON.stringify({ version: 1, readings: [sample] }), [1]);
  assert.deepEqual(imported, [sample]);
  assert.throws(
    () => parseLocalReadingsExport(JSON.stringify({ version: 1, readings: [sample] }), [2]),
    /unknown patient/,
  );
});

test('rejects invalid reading values and unsupported export formats', () => {
  assert.throws(() => parseLocalReadingsExport('not json', [1]), /valid JSON/);
  assert.throws(() => parseLocalReadingsExport(JSON.stringify({ readings: [] }), [1]), /not a supported/);
  assert.throws(
    () => parseLocalReadingsExport(JSON.stringify({ version: 1, readings: [{ ...sample, systolic: 50 }] }), [1]),
    /supported ranges/,
  );
  assert.throws(
    () => parseLocalReadingsExport(JSON.stringify({ version: 1, readings: [null] }), [1]),
    /invalid format/,
  );
});

test('filters existing readings and repeated rows from an import', () => {
  const duplicateWithOffset = { ...sample, time_taken: '2026-12-09T03:00:00.000-05:00' };
  const another = { ...sample, time_taken: '2026-12-10T08:00:00.000Z' };
  assert.deepEqual(
    findUnimportedLocalReadings([sample, duplicateWithOffset, another], [sample]),
    [another],
  );
});
