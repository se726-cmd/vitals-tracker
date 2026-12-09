import express from 'express';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const app = express();
const port = Number(process.env.PORT) || 3000;
const demoUsername = process.env.DEMO_USERNAME;
const demoPassword = process.env.DEMO_PASSWORD;
if (!demoUsername || !demoPassword) {
  throw new Error('Set DEMO_USERNAME and DEMO_PASSWORD in backend/.env before starting the API.');
}

const here = dirname(fileURLToPath(import.meta.url));
const databasePath = process.env.DATABASE_PATH || join(here, 'vitals.db');
const sessionCookieName = 'vitals_session';
const sessionLifetimeSeconds = 8 * 60 * 60;
const sessions = new Map();

mkdirSync(dirname(databasePath), { recursive: true });

const database = new DatabaseSync(databasePath);
database.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS measurements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL CHECK (type IN ('blood_pressure', 'heart_rate', 'weight', 'temperature')),
    value REAL NOT NULL,
    secondary_value REAL,
    unit TEXT NOT NULL,
    recorded_at TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS measurements_recorded_at_idx
    ON measurements(recorded_at DESC);
`);

function seedMeasurements() {
  const count = database.prepare('SELECT COUNT(*) AS count FROM measurements').get().count;
  if (count > 0) return;

  const insert = database.prepare(`
    INSERT INTO measurements (type, value, secondary_value, unit, recorded_at, note)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const now = new Date();

  for (let daysAgo = 20; daysAgo >= 0; daysAgo -= 1) {
    const date = new Date(now);
    date.setDate(now.getDate() - daysAgo);
    date.setHours(8 + (daysAgo % 2) * 4, (daysAgo * 13) % 60, 0, 0);
    const drift = Math.sin(daysAgo * 0.8);
    const minute = date.toISOString();

    insert.run('blood_pressure', Math.round(119 + drift * 5), Math.round(77 + drift * 4), 'mmHg', minute, '');
    insert.run('heart_rate', Math.round(70 + Math.cos(daysAgo * 0.62) * 6), null, 'bpm', minute, '');
    insert.run('weight', Number((70.4 + Math.sin(daysAgo * 0.28) * 0.55).toFixed(1)), null, 'kg', minute, '');
    insert.run('temperature', Number((36.7 + Math.cos(daysAgo * 0.45) * 0.2).toFixed(1)), null, '°C', minute, '');
  }
}

seedMeasurements();

app.use(express.json({ limit: '16kb' }));

function getSessionToken(request) {
  const cookiePrefix = `${sessionCookieName}=`;
  const cookie = request.headers.cookie
    ?.split(';')
    .map((value) => value.trim())
    .find((value) => value.startsWith(cookiePrefix));
  return cookie?.slice(cookiePrefix.length) || null;
}

function getSession(request) {
  const token = getSessionToken(request);
  const session = token ? sessions.get(token) : null;
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  return session;
}

function setSessionCookie(request, response, token, maxAge) {
  const secure = request.secure ? '; Secure' : '';
  response.setHeader(
    'Set-Cookie',
    `${sessionCookieName}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`,
  );
}

function matchesCredential(candidate, expected) {
  const candidateHash = createHash('sha256').update(candidate).digest();
  const expectedHash = createHash('sha256').update(expected).digest();
  return timingSafeEqual(candidateHash, expectedHash);
}

function requireAuthentication(request, response, next) {
  if (!getSession(request)) {
    return response.status(401).json({ error: 'Please sign in to use the API.' });
  }
  next();
}

app.get('/api/auth/session', (request, response) => {
  const session = getSession(request);
  response.json(session
    ? { authenticated: true, username: session.username }
    : { authenticated: false });
});

app.post('/api/auth/login', (request, response) => {
  const username = typeof request.body?.username === 'string' ? request.body.username : '';
  const password = typeof request.body?.password === 'string' ? request.body.password : '';
  const usernameMatches = matchesCredential(username, demoUsername);
  const passwordMatches = matchesCredential(password, demoPassword);

  if (!usernameMatches || !passwordMatches) {
    return response.status(401).json({ error: 'Username or password is incorrect.' });
  }

  const token = randomBytes(32).toString('base64url');
  sessions.set(token, {
    username: demoUsername,
    expiresAt: Date.now() + sessionLifetimeSeconds * 1000,
  });
  setSessionCookie(request, response, token, sessionLifetimeSeconds);
  response.json({ authenticated: true, username: demoUsername });
});

app.post('/api/auth/logout', (request, response) => {
  const token = getSessionToken(request);
  if (token) sessions.delete(token);
  setSessionCookie(request, response, '', 0);
  response.status(204).end();
});

app.use('/api', requireAuthentication);

const measurementTypes = new Set(['blood_pressure', 'heart_rate', 'weight', 'temperature']);

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

app.get('/api/drugs/search', async (request, response) => {
  const drugName = typeof request.query.name === 'string' ? request.query.name.trim() : '';
  if (!drugName || drugName.length > 100 || !/^[a-z0-9][a-z0-9 .'\/-]*$/i.test(drugName)) {
    return response.status(400).json({ error: 'Enter a valid drug name using letters, numbers, spaces, or hyphens.' });
  }

  const url = new URL('https://api.fda.gov/drug/label.json');
  url.searchParams.set('search', `openfda.generic_name:${drugName}`);
  url.searchParams.set('limit', '5');

  let fdaResponse;
  try {
    fdaResponse = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  } catch (error) {
    const message = error.name === 'TimeoutError'
      ? 'openFDA search timed out. Please try again.'
      : 'Could not reach openFDA. Please try again.';
    return response.status(502).json({ error: message });
  }

  if (fdaResponse.status === 404) {
    return response.json({ brands: [] });
  }
  if (!fdaResponse.ok) {
    return response.status(502).json({ error: 'openFDA is temporarily unavailable. Please try again.' });
  }

  let payload;
  try {
    payload = await fdaResponse.json();
  } catch {
    return response.status(502).json({ error: 'openFDA returned an invalid response. Please try again.' });
  }
  if (!Array.isArray(payload.results)) {
    return response.status(502).json({ error: 'openFDA returned an unexpected response. Please try again.' });
  }

  const genericNamePattern = new RegExp(
    `(^|[^a-z0-9])${escapeRegExp(drugName)}([^a-z0-9]|$)`,
    'i',
  );
  const brands = [...new Set(payload.results
    .filter(({ openfda }) => {
      const genericNames = Array.isArray(openfda?.generic_name)
        ? openfda.generic_name
        : [openfda?.generic_name];
      return genericNames.some(
        (name) => typeof name === 'string' && genericNamePattern.test(name),
      );
    })
    .flatMap(({ openfda }) => (
      Array.isArray(openfda?.brand_name)
        ? openfda.brand_name
        : [openfda?.brand_name]
    ))
    .filter((name) => typeof name === 'string' && name.trim())
    .map((name) => name.trim()))];

  response.json({ brands });
});

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', data: 'synthetic' });
});

app.get('/api/patients', (_request, response) => {
  const patients = database.prepare(`
    SELECT
      patients.id,
      patients.name,
      patients.birth_year,
      patients.condition,
      COUNT(readings.id) AS reading_count,
      MAX(readings.time_taken) AS latest_reading_time
    FROM patients
    LEFT JOIN readings ON readings.patient_id = patients.id
    GROUP BY patients.id
    ORDER BY patients.name COLLATE NOCASE, patients.id
  `).all();

  response.json({ patients });
});

app.get('/api/patients/:id/readings', (request, response) => {
  const patientId = Number(request.params.id);
  if (!Number.isSafeInteger(patientId) || patientId < 1) {
    return response.status(400).json({ error: 'Choose a valid patient.' });
  }

  const patient = database.prepare('SELECT id FROM patients WHERE id = ?').get(patientId);
  if (!patient) {
    return response.status(404).json({ error: 'Patient not found.' });
  }

  const readings = database.prepare(`
    SELECT id, patient_id, time_taken, systolic, diastolic, heart_rate, glucose_mg_dl, note
    FROM readings
    WHERE patient_id = ?
    ORDER BY time_taken DESC, id DESC
  `).all(patientId);

  response.json({ readings });
});

app.post('/api/patients/:id/readings', (request, response) => {
  const patientId = Number(request.params.id);
  if (!Number.isSafeInteger(patientId) || patientId < 1) {
    return response.status(400).json({ error: 'Choose a valid patient.' });
  }

  const patient = database.prepare('SELECT id FROM patients WHERE id = ?').get(patientId);
  if (!patient) {
    return response.status(404).json({ error: 'Patient not found.' });
  }

  const body = request.body ?? {};
  const systolic = Number(body.systolic);
  const diastolic = Number(body.diastolic);
  const heartRate = Number(body.heart_rate);
  const glucose = body.glucose_mg_dl === undefined || body.glucose_mg_dl === null || body.glucose_mg_dl === ''
    ? null
    : Number(body.glucose_mg_dl);
  const note = body.note ?? '';

  if (!Number.isInteger(systolic) || systolic < 60 || systolic > 260) {
    return response.status(400).json({ error: 'Systolic must be an integer from 60 to 260.' });
  }
  if (!Number.isInteger(diastolic) || diastolic < 30 || diastolic > 160) {
    return response.status(400).json({ error: 'Diastolic must be an integer from 30 to 160.' });
  }
  if (systolic <= diastolic) {
    return response.status(400).json({ error: 'Systolic must be higher than diastolic.' });
  }
  if (!Number.isInteger(heartRate) || heartRate < 25 || heartRate > 240) {
    return response.status(400).json({ error: 'Heart rate must be an integer from 25 to 240.' });
  }
  if (glucose !== null && (!Number.isFinite(glucose) || glucose < 20 || glucose > 600)) {
    return response.status(400).json({ error: 'Glucose must be between 20 and 600 mg/dL.' });
  }
  if (typeof note !== 'string' || note.trim().length > 500) {
    return response.status(400).json({ error: 'The note must be 500 characters or fewer.' });
  }

  const result = database.prepare(`
    INSERT INTO readings (
      patient_id, time_taken, systolic, diastolic, heart_rate, glucose_mg_dl, note
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(patientId, new Date().toISOString(), systolic, diastolic, heartRate, glucose, note.trim());
  const reading = database.prepare('SELECT * FROM readings WHERE id = ?').get(result.lastInsertRowid);
  response.status(201).json({ reading });
});

app.get('/api/measurements', (request, response) => {
  const { type } = request.query;
  if (type && (typeof type !== 'string' || !measurementTypes.has(type))) {
    return response.status(400).json({ error: 'Choose a supported measurement type.' });
  }

  const rows = type
    ? database.prepare('SELECT * FROM measurements WHERE type = ? ORDER BY recorded_at DESC, id DESC').all(type)
    : database.prepare('SELECT * FROM measurements ORDER BY recorded_at DESC, id DESC').all();
  response.json({ measurements: rows });
});

app.post('/api/measurements', (request, response) => {
  const { type, value, secondaryValue = null, recordedAt, note = '' } = request.body ?? {};
  const units = {
    blood_pressure: 'mmHg',
    heart_rate: 'bpm',
    weight: 'kg',
    temperature: '°C',
  };
  const primary = Number(value);
  const secondary = secondaryValue === null || secondaryValue === '' ? null : Number(secondaryValue);
  const date = new Date(recordedAt);

  if (!measurementTypes.has(type)) {
    return response.status(400).json({ error: 'Choose a supported measurement type.' });
  }
  if (!Number.isFinite(primary) || primary <= 0 || primary > 1000) {
    return response.status(400).json({ error: 'Enter a valid measurement value.' });
  }
  if (type === 'blood_pressure' && (!Number.isFinite(secondary) || secondary <= 0 || secondary > 400)) {
    return response.status(400).json({ error: 'Enter a valid diastolic value.' });
  }
  if (type !== 'blood_pressure' && secondary !== null) {
    return response.status(400).json({ error: 'Only blood pressure accepts a second value.' });
  }
  if (!recordedAt || Number.isNaN(date.getTime()) || date.getTime() > Date.now() + 60_000) {
    return response.status(400).json({ error: 'Enter a valid date and time that is not in the future.' });
  }
  if (typeof note !== 'string' || note.length > 200) {
    return response.status(400).json({ error: 'Notes must be 200 characters or fewer.' });
  }

  const result = database.prepare(`
    INSERT INTO measurements (type, value, secondary_value, unit, recorded_at, note)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(type, primary, secondary, units[type], date.toISOString(), note.trim());
  const measurement = database.prepare('SELECT * FROM measurements WHERE id = ?').get(result.lastInsertRowid);
  response.status(201).json({ measurement });
});

app.delete('/api/measurements/:id', (request, response) => {
  const id = Number(request.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return response.status(400).json({ error: 'Choose a valid measurement.' });
  }

  const result = database.prepare('DELETE FROM measurements WHERE id = ?').run(id);
  if (result.changes === 0) {
    return response.status(404).json({ error: 'Measurement not found.' });
  }
  response.status(204).end();
});

app.use((error, _request, response, _next) => {
  console.error(error);
  response.status(500).json({ error: 'Something went wrong while handling the request.' });
});

app.listen(port, '127.0.0.1', () => {
  console.log(`Vitals Tracker API listening on http://localhost:${port}`);
});
