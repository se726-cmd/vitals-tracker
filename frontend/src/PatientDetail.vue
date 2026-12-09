<script setup>
import { computed, ref, watch } from 'vue';
import { getReadingFlags } from './flags.js';
import {
  filterReadingsByDate,
  formatReadingTimestamp,
  isInvalidDateRange,
} from './reading-dates.js';
import { buildPatientReadingsCsv, patientReadingsCsvFilename } from './readings-csv.js';
import { getSupabaseClient } from './supabase.js';
import TrendChart from './TrendChart.vue';

const props = defineProps({
  patient: {
    type: Object,
    default: null,
  },
  refreshKey: {
    type: Number,
    default: 0,
  },
});

const readings = ref([]);
const startDate = ref('');
const endDate = ref('');
const invalidDateRange = computed(() => isInvalidDateRange(startDate.value, endDate.value));
const filteredReadings = computed(() =>
  filterReadingsByDate(readings.value, startDate.value, endDate.value),
);
const flaggedReadings = computed(() =>
  filteredReadings.value.map((reading) => ({
    ...reading,
    flags: getReadingFlags(reading),
  })),
);
const flaggedCount = computed(
  () => flaggedReadings.value.filter((reading) => reading.flags.length > 0).length,
);
const isLoading = ref(false);
const errorMessage = ref('');
const retryCount = ref(0);
const isSaving = ref(false);
const formError = ref('');
const form = ref(createReadingForm());

function createReadingForm() {
  return {
    systolic: '',
    diastolic: '',
    heart_rate: '',
    glucose_mg_dl: '',
    note: '',
  };
}

function clearDateRange() {
  startDate.value = '';
  endDate.value = '';
}

function exportReadingsCsv() {
  if (!props.patient || !filteredReadings.value.length) return;

  const csv = buildPatientReadingsCsv(props.patient, filteredReadings.value);
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = patientReadingsCsvFilename(props.patient);
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

watch(
  () => [props.patient?.id, props.refreshKey, retryCount.value],
  async ([patientId], previousValue, onCleanup) => {
    readings.value = [];
    errorMessage.value = '';

    if (patientId !== previousValue?.[0]) {
      form.value = createReadingForm();
      formError.value = '';
    }

    if (!patientId) {
      isLoading.value = false;
      return;
    }

    const controller = new AbortController();
    onCleanup(() => controller.abort());
    isLoading.value = true;

    try {
      const { data, error } = await getSupabaseClient()
        .from('readings')
        .select('id, patient_id, time_taken, systolic, diastolic, heart_rate, glucose_mg_dl, note')
        .eq('patient_id', patientId)
        .order('time_taken', { ascending: false })
        .order('id', { ascending: false })
        .abortSignal(controller.signal);
      if (error) throw error;
      if (!Array.isArray(data)) {
        throw new Error('Supabase returned readings in an unexpected format.');
      }

      readings.value = data;
    } catch (error) {
      if (error.name !== 'AbortError') {
        errorMessage.value = error.message || 'Could not load patient readings from Supabase.';
      }
    } finally {
      if (!controller.signal.aborted) {
        isLoading.value = false;
      }
    }
  },
  { immediate: true },
);

async function saveReading() {
  const patientId = props.patient?.id;
  if (!patientId) return;

  isSaving.value = true;
  formError.value = '';

  try {
    const { data, error } = await getSupabaseClient()
      .from('readings')
      .insert({
        patient_id: patientId,
        systolic: Number(form.value.systolic),
        diastolic: Number(form.value.diastolic),
        heart_rate: Number(form.value.heart_rate),
        glucose_mg_dl: form.value.glucose_mg_dl === '' ? null : Number(form.value.glucose_mg_dl),
        note: form.value.note.trim(),
      })
      .select('id, patient_id, time_taken, systolic, diastolic, heart_rate, glucose_mg_dl, note')
      .single();
    if (error) throw error;
    if (!data || typeof data.id !== 'number') {
      throw new Error('Supabase did not return the saved reading.');
    }

    if (props.patient?.id === patientId) {
      readings.value = [data, ...readings.value].sort(
        (a, b) => new Date(b.time_taken) - new Date(a.time_taken) || b.id - a.id,
      );
      clearDateRange();
      form.value = createReadingForm();
    }
  } catch (error) {
    if (props.patient?.id === patientId) {
      formError.value = error.message || 'Could not save the reading.';
    }
  } finally {
    isSaving.value = false;
  }
}

function formatTimeTaken(value) {
  return formatReadingTimestamp(value);
}
</script>

<template>
  <section class="panel patient-detail-panel" aria-labelledby="patient-detail-title">
    <header class="patient-detail-header">
      <div>
        <div class="panel-kicker">READING HISTORY</div>
        <h2 id="patient-detail-title">{{ patient ? patient.name : 'Patient details' }}</h2>
        <p v-if="patient" class="patient-detail-subtitle">
          {{ patient.condition }} · Born {{ patient.birth_year }}
        </p>
      </div>
      <span v-if="patient && !isLoading && !errorMessage" class="patient-detail-total">
        {{ readings.length }} readings
      </span>
    </header>

    <p v-if="!patient" class="patient-detail-message" role="status">
      Select a patient to view their readings.
    </p>
    <p v-else-if="isLoading" class="patient-detail-message" role="status">Loading readings…</p>
    <div v-else-if="errorMessage" class="patient-detail-error" role="alert">
      <p>{{ errorMessage }}</p>
      <button type="button" @click="retryCount += 1">Try again</button>
    </div>
    <p v-else-if="!readings.length" class="patient-detail-message">No readings for this patient.</p>
    <div v-else class="patient-detail-content">
      <section class="reading-date-filter" aria-labelledby="reading-date-filter-title">
        <div class="reading-date-filter-heading">
          <h3 id="reading-date-filter-title">Filter by date</h3>
          <div class="reading-date-filter-actions">
            <button
              class="button button-secondary reading-export-button"
              type="button"
              :disabled="!filteredReadings.length"
              aria-label="Export currently filtered readings as CSV"
              :title="`Export ${filteredReadings.length} currently shown readings`"
              @click="exportReadingsCsv"
            >
              Export CSV
            </button>
            <button
              class="reading-date-filter-clear"
              type="button"
              :disabled="!startDate && !endDate"
              @click="clearDateRange"
            >
              Clear
            </button>
          </div>
        </div>
        <div class="reading-date-filter-fields">
          <label>
            From
            <input v-model="startDate" class="form-control" type="date" :max="endDate || undefined" />
          </label>
          <label>
            To
            <input v-model="endDate" class="form-control" type="date" :min="startDate || undefined" />
          </label>
        </div>
        <p v-if="invalidDateRange" class="reading-date-filter-error" role="alert">
          The start date must be on or before the end date.
        </p>
        <p v-else class="reading-date-filter-count">
          Showing {{ filteredReadings.length }} of {{ readings.length }} readings
        </p>
      </section>
      <TrendChart :readings="filteredReadings" />
      <div class="patient-detail-table-wrap">
        <p class="reading-flag-summary" role="status">
          {{ flaggedCount }} of {{ filteredReadings.length }} readings flagged
        </p>
        <table v-if="filteredReadings.length" class="patient-detail-table">
          <thead>
            <tr>
              <th scope="col">TIME TAKEN</th>
              <th scope="col">BLOOD PRESSURE</th>
              <th scope="col">HEART RATE</th>
              <th scope="col">GLUCOSE</th>
              <th scope="col">FLAGS</th>
              <th scope="col">NOTE</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="reading in flaggedReadings" :key="reading.id">
              <td><time :datetime="reading.time_taken">{{ formatTimeTaken(reading.time_taken) }}</time></td>
              <td>{{ reading.systolic }}/{{ reading.diastolic }} mmHg</td>
              <td>{{ reading.heart_rate }} bpm</td>
              <td>{{ reading.glucose_mg_dl == null ? '—' : `${reading.glucose_mg_dl} mg/dL` }}</td>
              <td>
                <div v-if="reading.flags.length" class="patient-detail-flags">
                  <span v-for="flag in reading.flags" :key="flag" class="reading-flag-badge">
                    {{ flag }}
                  </span>
                </div>
                <span v-else>—</span>
              </td>
              <td>{{ reading.note || '—' }}</td>
            </tr>
          </tbody>
        </table>
        <p v-else class="patient-detail-message">No readings match this date range.</p>
      </div>
    </div>

    <form v-if="patient" class="reading-form" @submit.prevent="saveReading">
      <div class="reading-form-heading">
        <h3>Add a reading</h3>
        <span>Time recorded automatically</span>
      </div>
      <fieldset class="reading-form-fields" :disabled="isSaving">
        <label>
          Systolic (mmHg)
          <input v-model="form.systolic" class="form-control" type="number" min="60" max="260" step="1" required />
        </label>
        <label>
          Diastolic (mmHg)
          <input v-model="form.diastolic" class="form-control" type="number" min="30" max="160" step="1" required />
        </label>
        <label>
          Heart rate (bpm)
          <input v-model="form.heart_rate" class="form-control" type="number" min="25" max="240" step="1" required />
        </label>
        <label>
          Glucose (mg/dL) <span class="reading-form-optional">Optional</span>
          <input v-model="form.glucose_mg_dl" class="form-control" type="number" min="20" max="600" step="any" />
        </label>
        <label class="reading-form-note">
          Note <span class="reading-form-optional">Optional</span>
          <input v-model="form.note" class="form-control" type="text" maxlength="500" />
        </label>
      </fieldset>
      <p v-if="formError" class="reading-form-error" role="alert">{{ formError }}</p>
      <div class="reading-form-actions">
        <button class="button button-primary" type="submit" :disabled="isSaving">
          {{ isSaving ? 'Saving…' : 'Save reading' }}
        </button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.patient-detail-panel {
  min-width: 0;
  overflow: hidden;
}

.patient-detail-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 17px 20px 14px;
}

.patient-detail-header h2 {
  margin: 6px 0 0;
  color: #39413b;
  font-size: 16px;
  font-weight: 600;
}

.patient-detail-subtitle {
  margin: 5px 0 0;
  color: #8b938d;
  font-size: 10px;
}

.patient-detail-total {
  flex: 0 0 auto;
  color: #8c958e;
  font-size: 10px;
}

.patient-detail-message {
  margin: 0;
  padding: 35px 20px;
  color: #929a94;
  font-size: 11px;
  text-align: center;
}

.patient-detail-error {
  padding: 15px 20px;
  background: #fbf1ef;
  color: #96584e;
  font-size: 11px;
}

.patient-detail-error p {
  margin: 0 0 8px;
}

.patient-detail-error button {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
}

.patient-detail-table-wrap {
  overflow-x: auto;
}

.patient-detail-content {
  min-width: 0;
}

.reading-date-filter {
  padding: 14px 20px;
  border-bottom: 1px solid #f0f2ef;
}

.reading-date-filter-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.reading-date-filter-heading h3 {
  margin: 0;
  color: #536258;
  font-size: 11px;
  font-weight: 600;
}

.reading-date-filter-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.reading-date-filter-clear {
  padding: 0;
  border: 0;
  background: none;
  color: #477761;
  font-size: 9px;
  font-weight: 600;
  text-decoration: underline;
}

.reading-date-filter-clear:disabled {
  color: #aab1ab;
  cursor: default;
}

.reading-export-button {
  height: 29px;
  padding: 0 9px;
  font-size: 9px;
}

.reading-date-filter-fields {
  display: grid;
  max-width: 420px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.reading-date-filter-fields label {
  display: grid;
  gap: 5px;
  color: #68716b;
  font-size: 9px;
  font-weight: 600;
}

.reading-date-filter-fields .form-control {
  height: 32px;
  font-size: 10px;
}

.reading-date-filter-count,
.reading-date-filter-error {
  margin: 9px 0 0;
  font-size: 9px;
}

.reading-date-filter-count {
  color: #9aa19b;
}

.reading-date-filter-error {
  color: #96584e;
}

.patient-detail-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  white-space: nowrap;
}

.patient-detail-table thead {
  background: #fafbfa;
}

.patient-detail-table th {
  height: 32px;
  padding: 0 12px;
  color: #9aa19b;
  font-size: 8px;
  font-weight: 600;
  letter-spacing: .7px;
}

.patient-detail-table td {
  height: 42px;
  padding: 0 12px;
  border-top: 1px solid #f0f2ef;
  color: #66706a;
  font-size: 10px;
}

.patient-detail-table th:first-child,
.patient-detail-table td:first-child {
  padding-left: 20px;
}

.patient-detail-table th:last-child,
.patient-detail-table td:last-child {
  padding-right: 20px;
}

.reading-flag-summary {
  margin: 0;
  padding: 0 20px 10px;
  color: #8c958e;
  font-size: 10px;
}

.patient-detail-flags {
  display: flex;
  min-width: 120px;
  flex-wrap: wrap;
  gap: 4px;
  padding: 6px 0;
  white-space: normal;
}

.reading-flag-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 6px;
  border-radius: 999px;
  background: #fbefed;
  color: #9d4c43;
  font-size: 8px;
  font-weight: 600;
  line-height: 1;
}

.reading-form {
  padding: 16px 20px 20px;
  border-top: 1px solid #f0f2ef;
}

.reading-form-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.reading-form-heading h3 {
  margin: 0;
  color: #536258;
  font-size: 12px;
  font-weight: 600;
}

.reading-form-heading > span,
.reading-form-optional {
  color: #9aa19b;
  font-size: 9px;
  font-weight: 400;
}

.reading-form-fields {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 11px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.reading-form-fields label {
  display: grid;
  gap: 6px;
  color: #555e58;
  font-size: 9px;
  font-weight: 600;
}

.reading-form-fields .form-control {
  height: 35px;
  font-size: 10px;
}

.reading-form-note {
  grid-column: span 2;
}

.reading-form-error {
  margin: 11px 0 0;
  padding: 9px 10px;
  border-radius: 6px;
  background: #fbf1ef;
  color: #96584e;
  font-size: 10px;
}

.reading-form-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.reading-form-actions .button {
  height: 34px;
  font-size: 9px;
}

@media (max-width: 620px) {
  .patient-detail-header {
    padding: 15px 14px 12px;
  }

  .reading-form {
    padding: 14px;
  }

  .reading-form-fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .reading-form-note {
    grid-column: span 2;
  }

  .patient-detail-table th:first-child,
  .patient-detail-table td:first-child {
    padding-left: 14px;
  }

  .patient-detail-table th:last-child,
  .patient-detail-table td:last-child {
    padding-right: 14px;
  }

  .reading-date-filter {
    padding-right: 14px;
    padding-left: 14px;
  }

  .reading-flag-summary {
    padding-right: 14px;
    padding-left: 14px;
  }
}
</style>
