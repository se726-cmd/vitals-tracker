import assert from 'node:assert/strict';
import test from 'node:test';
import { getReadingFlags } from '../src/flags.js';

const normalReading = {
  systolic: 120,
  diastolic: 80,
  heart_rate: 75,
  glucose_mg_dl: 100,
};

test('high blood pressure uses inclusive thresholds for either value', () => {
  assert.deepEqual(getReadingFlags({ ...normalReading, systolic: 140 }), ['High BP']);
  assert.deepEqual(getReadingFlags({ ...normalReading, diastolic: 90 }), ['High BP']);
  assert.deepEqual(getReadingFlags({ ...normalReading, systolic: 139, diastolic: 89 }), []);
});

test('low blood pressure flags either value below its threshold', () => {
  assert.deepEqual(getReadingFlags({ ...normalReading, systolic: 89 }), ['Low BP']);
  assert.deepEqual(getReadingFlags({ ...normalReading, diastolic: 59 }), ['Low BP']);
  assert.deepEqual(getReadingFlags({ ...normalReading, systolic: 90, diastolic: 60 }), []);
});

test('pulse flags only values strictly above or below the thresholds', () => {
  assert.deepEqual(getReadingFlags({ ...normalReading, heart_rate: 101 }), ['Fast pulse']);
  assert.deepEqual(getReadingFlags({ ...normalReading, heart_rate: 49 }), ['Slow pulse']);
  assert.deepEqual(getReadingFlags({ ...normalReading, heart_rate: 100 }), []);
  assert.deepEqual(getReadingFlags({ ...normalReading, heart_rate: 50 }), []);
});

test('glucose flags strict thresholds and ignores an absent value', () => {
  assert.deepEqual(getReadingFlags({ ...normalReading, glucose_mg_dl: 181 }), ['High glucose']);
  assert.deepEqual(getReadingFlags({ ...normalReading, glucose_mg_dl: 69 }), ['Low glucose']);
  assert.deepEqual(getReadingFlags({ ...normalReading, glucose_mg_dl: 180 }), []);
  assert.deepEqual(getReadingFlags({ ...normalReading, glucose_mg_dl: 70 }), []);
  assert.deepEqual(getReadingFlags({ ...normalReading, glucose_mg_dl: null }), []);
});
