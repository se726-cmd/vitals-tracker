function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (/^[\t\r\n ]*[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replaceAll('"', '""')}"`;
}

export function buildPatientReadingsCsv(patient, readings) {
  const rows = [
    ['patient_name', 'patient_id', 'time_taken', 'systolic', 'diastolic', 'heart_rate', 'glucose_mg_dl', 'note'],
    ...readings.map((reading) => [
      patient.name,
      patient.id,
      reading.time_taken,
      reading.systolic,
      reading.diastolic,
      reading.heart_rate,
      reading.glucose_mg_dl,
      reading.note,
    ]),
  ];

  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
}

export function patientReadingsCsvFilename(patient) {
  const name = patient.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${name || 'patient'}-${patient.id}-readings.csv`;
}
