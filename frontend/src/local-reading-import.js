function readingKey(reading) {
  return JSON.stringify([
    Number(reading.patient_id),
    new Date(reading.time_taken).toISOString(),
    Number(reading.systolic),
    Number(reading.diastolic),
    Number(reading.heart_rate),
    reading.glucose_mg_dl == null ? null : Number(reading.glucose_mg_dl),
    reading.note ?? '',
  ]);
}

export function parseLocalReadingsExport(contents, patientIds) {
  let payload;
  try {
    payload = JSON.parse(contents);
  } catch {
    throw new Error('That file is not valid JSON.');
  }

  if (payload?.version !== 1 || !Array.isArray(payload.readings)) {
    throw new Error('That file is not a supported Vitals Tracker export.');
  }
  if (payload.readings.length > 500) {
    throw new Error('The export contains too many readings to import at once.');
  }

  const knownPatientIds = new Set(patientIds);
  return payload.readings.map((reading, index) => {
    const row = index + 1;
    if (!reading || typeof reading !== 'object' || Array.isArray(reading)) {
      throw new Error(`Reading ${row} has an invalid format.`);
    }
    if (!Number.isInteger(reading.patient_id) || !knownPatientIds.has(reading.patient_id)) {
      throw new Error(`Reading ${row} refers to an unknown patient.`);
    }
    if (typeof reading.time_taken !== 'string' || Number.isNaN(Date.parse(reading.time_taken))) {
      throw new Error(`Reading ${row} has an invalid date.`);
    }
    const values = ['systolic', 'diastolic', 'heart_rate'];
    if (values.some((field) => !Number.isInteger(reading[field]))) {
      throw new Error(`Reading ${row} has an invalid vital value.`);
    }
    if (
      reading.systolic < 60 || reading.systolic > 260
      || reading.diastolic < 30 || reading.diastolic > 160
      || reading.heart_rate < 25 || reading.heart_rate > 240
      || reading.systolic <= reading.diastolic
    ) {
      throw new Error(`Reading ${row} has values outside the supported ranges.`);
    }
    if (
      reading.glucose_mg_dl !== null
      && (!Number.isFinite(reading.glucose_mg_dl) || reading.glucose_mg_dl < 20 || reading.glucose_mg_dl > 600)
    ) {
      throw new Error(`Reading ${row} has an invalid glucose value.`);
    }
    if (typeof reading.note !== 'string' || reading.note.length > 500) {
      throw new Error(`Reading ${row} has an invalid note.`);
    }

    return {
      patient_id: reading.patient_id,
      time_taken: new Date(reading.time_taken).toISOString(),
      systolic: reading.systolic,
      diastolic: reading.diastolic,
      heart_rate: reading.heart_rate,
      glucose_mg_dl: reading.glucose_mg_dl,
      note: reading.note,
    };
  });
}

export function findUnimportedLocalReadings(importedReadings, existingReadings) {
  const existingKeys = new Set(existingReadings.map(readingKey));
  const newReadings = [];

  for (const reading of importedReadings) {
    const key = readingKey(reading);
    if (!existingKeys.has(key)) {
      newReadings.push(reading);
      existingKeys.add(key);
    }
  }

  return newReadings;
}
