export function getReadingFlags(reading) {
  const flags = [];

  if (reading.systolic >= 140 || reading.diastolic >= 90) {
    flags.push('High BP');
  }
  if (reading.systolic < 90 || reading.diastolic < 60) {
    flags.push('Low BP');
  }
  if (reading.heart_rate > 100) {
    flags.push('Fast pulse');
  }
  if (reading.heart_rate < 50) {
    flags.push('Slow pulse');
  }
  if (reading.glucose_mg_dl != null && reading.glucose_mg_dl > 180) {
    flags.push('High glucose');
  }
  if (reading.glucose_mg_dl != null && reading.glucose_mg_dl < 70) {
    flags.push('Low glucose');
  }

  return flags;
}
