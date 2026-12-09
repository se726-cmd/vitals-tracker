import assert from 'node:assert/strict';
import test from 'node:test';
import { buildPatientReadingsCsv, patientReadingsCsvFilename } from '../src/readings-csv.js';

test('CSV export includes the patient and selected readings with escaped fields', () => {
  const csv = buildPatientReadingsCsv(
    { id: 4, name: 'Alex "A", Rivera' },
    [{
      time_taken: '2026-12-09T15:00:00.000Z',
      systolic: 120,
      diastolic: 80,
      heart_rate: 72,
      glucose_mg_dl: null,
      note: 'follow-up, "check"',
    }],
  );

  assert.equal(
    csv,
    '"patient_name","patient_id","time_taken","systolic","diastolic","heart_rate","glucose_mg_dl","note"\r\n' +
      '"Alex ""A"", Rivera","4","2026-12-09T15:00:00.000Z","120","80","72","","follow-up, ""check"""',
  );
});

test('CSV export protects spreadsheet formula-like text and creates a safe filename', () => {
  const csv = buildPatientReadingsCsv(
    { id: 4, name: 'Alex Rivera' },
    [{
      time_taken: '2026-12-09T15:00:00.000Z',
      systolic: 120,
      diastolic: 80,
      heart_rate: 72,
      glucose_mg_dl: null,
      note: ' =HYPERLINK("https://example.test")',
    }],
  );

  assert.match(csv, /"' =HYPERLINK\(""https:\/\/example\.test""\)"/);
  assert.equal(patientReadingsCsvFilename({ id: 4, name: 'Alex Rivera' }), 'alex-rivera-4-readings.csv');
});
