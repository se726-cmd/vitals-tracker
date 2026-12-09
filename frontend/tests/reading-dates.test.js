import assert from 'node:assert/strict';
import test from 'node:test';
import dayjs from 'dayjs';
import { filterReadingsByDate, isInvalidDateRange } from '../src/reading-dates.js';

const readings = [
  { id: 1, time_taken: dayjs('2026-12-08').endOf('day').toISOString() },
  { id: 2, time_taken: dayjs('2026-12-09').startOf('day').toISOString() },
  { id: 3, time_taken: dayjs('2026-12-09').endOf('day').toISOString() },
  { id: 4, time_taken: dayjs('2026-12-10').startOf('day').toISOString() },
];

test('date filters include both endpoints and their entire days', () => {
  assert.deepEqual(
    filterReadingsByDate(readings, '2026-12-09', '2026-12-09').map(({ id }) => id),
    [2, 3],
  );
});

test('either date bound can be used alone and blank bounds preserve all readings', () => {
  assert.deepEqual(filterReadingsByDate(readings, '2026-12-09', '').map(({ id }) => id), [2, 3, 4]);
  assert.deepEqual(filterReadingsByDate(readings, '', '2026-12-09').map(({ id }) => id), [1, 2, 3]);
  assert.deepEqual(filterReadingsByDate(readings, '', '').map(({ id }) => id), [1, 2, 3, 4]);
});

test('an inverted date range is invalid and returns no readings', () => {
  assert.equal(isInvalidDateRange('2026-12-10', '2026-12-09'), true);
  assert.deepEqual(filterReadingsByDate(readings, '2026-12-10', '2026-12-09'), []);
});
