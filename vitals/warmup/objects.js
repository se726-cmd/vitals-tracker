import { readFile, writeFile } from 'node:fs/promises'; // Import helpers for saving and reading files asynchronously.

const patients = [ // Create an array containing five fictional patients.
  { // Start the first patient's object.
    id: 1, // Give this fictional patient a unique ID.
    name: 'Avery Chen', // Store the fictional patient's name.
    birthYear: 1985, // Store the fictional patient's birth year.
    condition: 'Seasonal allergies', // Store the fictional patient's condition.
    readings: [ // Start this patient's blood pressure and heart-rate readings.
      { systolic: 128, diastolic: 82, heartRate: 72 }, // Add one fictional reading.
      { systolic: 142, diastolic: 88, heartRate: 76 }, // Add another fictional reading.
    ], // Finish this patient's readings.
  }, // Finish the first patient's object.
  { // Start the second patient's object.
    id: 2, // Give this fictional patient a unique ID.
    name: 'Jordan Rivera', // Store the fictional patient's name.
    birthYear: 1992, // Store the fictional patient's birth year.
    condition: 'Asthma', // Store the fictional patient's condition.
    readings: [ // Start this patient's blood pressure and heart-rate readings.
      { systolic: 118, diastolic: 76, heartRate: 68 }, // Add one fictional reading.
      { systolic: 122, diastolic: 78, heartRate: 70 }, // Add another fictional reading.
    ], // Finish this patient's readings.
  }, // Finish the second patient's object.
  { // Start the third patient's object.
    id: 3, // Give this fictional patient a unique ID.
    name: 'Morgan Patel', // Store the fictional patient's name.
    birthYear: 1978, // Store the fictional patient's birth year.
    condition: 'Migraine', // Store the fictional patient's condition.
    readings: [ // Start this patient's blood pressure and heart-rate readings.
      { systolic: 145, diastolic: 91, heartRate: 84 }, // Add one fictional reading.
      { systolic: 138, diastolic: 86, heartRate: 80 }, // Add another fictional reading.
    ], // Finish this patient's readings.
  }, // Finish the third patient's object.
  { // Start the fourth patient's object.
    id: 4, // Give this fictional patient a unique ID.
    name: 'Riley Thompson', // Store the fictional patient's name.
    birthYear: 2001, // Store the fictional patient's birth year.
    condition: 'Eczema', // Store the fictional patient's condition.
    readings: [ // Start this patient's blood pressure and heart-rate readings.
      { systolic: 110, diastolic: 70, heartRate: 64 }, // Add one fictional reading.
      { systolic: 114, diastolic: 72, heartRate: 66 }, // Add another fictional reading.
    ], // Finish this patient's readings.
  }, // Finish the fourth patient's object.
  { // Start the fifth patient's object.
    id: 5, // Give this fictional patient a unique ID.
    name: 'Casey Brooks', // Store the fictional patient's name.
    birthYear: 1969, // Store the fictional patient's birth year.
    condition: 'Arthritis', // Store the fictional patient's condition.
    readings: [ // Start this patient's blood pressure and heart-rate readings.
      { systolic: 136, diastolic: 84, heartRate: 78 }, // Add one fictional reading.
      { systolic: 140, diastolic: 88, heartRate: 82 }, // Add another fictional reading.
    ], // Finish this patient's readings.
  }, // Finish the fifth patient's object.
]; // Finish the array of fictional patients.

const patientsWithHighSystolic = patients.filter(({ readings }) => // Keep patients whose readings include a high systolic value.
  readings.some(({ systolic }) => systolic >= 140), // Check whether at least one systolic reading is 140 or higher.
); // Finish filtering the patients.
console.log('Patients with a systolic reading of 140 or more:', patientsWithHighSystolic.map(({ name }) => name).join(', ')); // Print the matching patients' names.

const averageHeartRates = patients.map(({ name, readings }) => { // Create one average heart-rate result per patient using destructuring.
  const totalHeartRate = readings.reduce((total, { heartRate }) => total + heartRate, 0); // Add the patient's heart rates together.
  return { name, averageHeartRate: totalHeartRate / readings.length }; // Return the patient's name and average heart rate.
}); // Finish mapping patients to their average heart rates.
console.log('Average heart rates (bpm):'); // Label the table and identify the units.
console.table(averageHeartRates); // Print each patient's name and average heart rate in a table.

const patientsJson = JSON.stringify(patients, null, 2); // Convert the array to readable JSON text.
const jsonFile = new URL('./patients.json', import.meta.url); // Locate patients.json beside this script.
await writeFile(jsonFile, patientsJson, 'utf8'); // Save the JSON text to patients.json.
const savedJson = await readFile(jsonFile, 'utf8'); // Read the saved JSON text back from the file.
const patientsFromJson = JSON.parse(savedJson); // Parse the JSON text back into a JavaScript array.
console.log(`Read ${patientsFromJson.length} patients back from patients.json.`); // Confirm how many patients were read back.
