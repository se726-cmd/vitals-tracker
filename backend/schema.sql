PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS readings;
DROP TABLE IF EXISTS patients;

CREATE TABLE patients (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
  birth_year INTEGER NOT NULL CHECK (birth_year BETWEEN 1900 AND 2026),
  condition TEXT NOT NULL CHECK (length(trim(condition)) BETWEEN 1 AND 100)
);

CREATE TABLE readings (
  id INTEGER PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  time_taken TEXT NOT NULL CHECK (
    time_taken GLOB '????-??-??T??:??:??.???Z'
    AND strftime('%Y-%m-%dT%H:%M:%fZ', time_taken) IS NOT NULL
  ),
  systolic INTEGER NOT NULL CHECK (systolic BETWEEN 60 AND 260),
  diastolic INTEGER NOT NULL CHECK (diastolic BETWEEN 30 AND 160),
  heart_rate INTEGER NOT NULL CHECK (heart_rate BETWEEN 25 AND 240),
  glucose_mg_dl REAL CHECK (glucose_mg_dl IS NULL OR glucose_mg_dl BETWEEN 20 AND 600),
  note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 500),
  CHECK (systolic > diastolic)
);

CREATE INDEX readings_patient_time_idx ON readings(patient_id, time_taken DESC);

INSERT INTO patients (id, name, birth_year, condition) VALUES
  (1, 'Morgan Lee', 1985, 'Seasonal asthma'),
  (2, 'Jamie Carter', 1974, 'Hypertension'),
  (3, 'Taylor Singh', 1992, 'Migraine'),
  (4, 'Alex Rivera', 1968, 'Type 2 diabetes'),
  (5, 'Rory Bennett', 2001, 'Asthma'),
  (6, 'Casey Okafor', 1959, 'High cholesterol');

INSERT INTO readings (
  patient_id, time_taken, systolic, diastolic, heart_rate, glucose_mg_dl, note
) VALUES
  (1, '2026-12-01T08:00:00.000Z', 118, 76, 72, NULL, ''),
  (1, '2026-12-02T08:00:00.000Z', 122, 79, 74, NULL, ''),
  (1, '2026-12-03T08:00:00.000Z', 120, 78, 70, NULL, ''),
  (1, '2026-12-04T08:00:00.000Z', 124, 80, 73, NULL, ''),
  (1, '2026-12-05T08:00:00.000Z', 126, 81, 75, NULL, ''),
  (1, '2026-12-06T08:00:00.000Z', 121, 77, 71, NULL, ''),
  (1, '2026-12-07T08:00:00.000Z', 148, 92, 88, NULL, 'Synthetic elevated reading'),
  (1, '2026-12-08T08:00:00.000Z', 125, 80, 74, NULL, ''),
  (2, '2026-12-01T08:15:00.000Z', 132, 84, 76, NULL, ''),
  (2, '2026-12-02T08:15:00.000Z', 135, 86, 78, NULL, ''),
  (2, '2026-12-03T08:15:00.000Z', 130, 82, 75, NULL, ''),
  (2, '2026-12-04T08:15:00.000Z', 138, 88, 80, NULL, ''),
  (2, '2026-12-05T08:15:00.000Z', 134, 85, 77, NULL, ''),
  (2, '2026-12-06T08:15:00.000Z', 160, 100, 104, NULL, 'Synthetic elevated reading'),
  (2, '2026-12-07T08:15:00.000Z', 136, 86, 79, NULL, ''),
  (2, '2026-12-08T08:15:00.000Z', 139, 88, 81, NULL, ''),
  (3, '2026-12-01T08:30:00.000Z', 116, 74, 68, NULL, ''),
  (3, '2026-12-02T08:30:00.000Z', 119, 76, 70, NULL, ''),
  (3, '2026-12-03T08:30:00.000Z', 117, 75, 72, NULL, ''),
  (3, '2026-12-04T08:30:00.000Z', 121, 78, 118, NULL, 'Synthetic elevated heart rate'),
  (3, '2026-12-05T08:30:00.000Z', 115, 73, 69, NULL, ''),
  (3, '2026-12-06T08:30:00.000Z', 118, 76, 71, NULL, ''),
  (3, '2026-12-07T08:30:00.000Z', 120, 77, 73, NULL, ''),
  (3, '2026-12-08T08:30:00.000Z', 117, 74, 70, NULL, ''),
  (4, '2026-12-01T08:45:00.000Z', 128, 80, 74, 112, ''),
  (4, '2026-12-02T08:45:00.000Z', 130, 82, 76, 118, ''),
  (4, '2026-12-03T08:45:00.000Z', 126, 79, 72, 124, ''),
  (4, '2026-12-04T08:45:00.000Z', 132, 84, 78, 198, 'Synthetic elevated glucose'),
  (4, '2026-12-05T08:45:00.000Z', 129, 81, 75, 135, ''),
  (4, '2026-12-06T08:45:00.000Z', 127, 80, 73, 142, ''),
  (4, '2026-12-07T08:45:00.000Z', 131, 83, 77, 205, 'Synthetic elevated glucose'),
  (4, '2026-12-08T08:45:00.000Z', 128, 80, 74, 121, ''),
  (5, '2026-12-01T09:00:00.000Z', 110, 70, 66, NULL, ''),
  (5, '2026-12-02T09:00:00.000Z', 112, 72, 68, NULL, ''),
  (5, '2026-12-03T09:00:00.000Z', 108, 68, 64, NULL, ''),
  (5, '2026-12-04T09:00:00.000Z', 114, 73, 70, NULL, ''),
  (5, '2026-12-05T09:00:00.000Z', 111, 71, 67, NULL, ''),
  (5, '2026-12-06T09:00:00.000Z', 113, 72, 69, NULL, ''),
  (5, '2026-12-07T09:00:00.000Z', 109, 69, 65, NULL, ''),
  (5, '2026-12-08T09:00:00.000Z', 112, 70, 68, NULL, ''),
  (6, '2026-12-01T09:15:00.000Z', 134, 82, 72, NULL, ''),
  (6, '2026-12-02T09:15:00.000Z', 138, 85, 74, NULL, ''),
  (6, '2026-12-03T09:15:00.000Z', 132, 80, 70, NULL, ''),
  (6, '2026-12-04T09:15:00.000Z', 145, 90, 82, NULL, 'Synthetic elevated reading'),
  (6, '2026-12-05T09:15:00.000Z', 136, 83, 73, NULL, ''),
  (6, '2026-12-06T09:15:00.000Z', 139, 86, 76, NULL, ''),
  (6, '2026-12-07T09:15:00.000Z', 133, 81, 71, NULL, ''),
  (6, '2026-12-08T09:15:00.000Z', 137, 84, 75, NULL, '');
