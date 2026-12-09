<script setup>
import { computed, onMounted, ref } from 'vue';
import DrugSearch from './DrugSearch.vue';
import LoginPage from './LoginPage.vue';
import PatientDetail from './PatientDetail.vue';
import PatientList from './PatientList.vue';
import { findUnimportedLocalReadings, parseLocalReadingsExport } from './local-reading-import.js';
import { getSupabaseClient } from './supabase.js';

const types = [
  { id: 'blood_pressure', label: 'Blood pressure', short: 'Blood pressure', unit: 'mmHg', color: '#427a6c', icon: 'pressure' },
  { id: 'heart_rate', label: 'Heart rate', short: 'Heart rate', unit: 'bpm', color: '#c77468', icon: 'heart' },
  { id: 'weight', label: 'Weight', short: 'Weight', unit: 'kg', color: '#7c79b6', icon: 'weight' },
  { id: 'temperature', label: 'Temperature', short: 'Temperature', unit: '°C', color: '#d49a53', icon: 'temperature' },
];

const measurements = ref([]);
const patients = ref([]);
const selectedPatient = ref(null);
const isAuthenticated = ref(false);
const isCheckingSession = ref(true);
const isLoggingIn = ref(false);
const currentUsername = ref('');
const loginError = ref('');
const loginNotice = ref('');
const selectedType = ref('blood_pressure');
const selectedRange = ref(7);
const isModalOpen = ref(false);
const isLoading = ref(true);
const isPatientsLoading = ref(true);
const errorMessage = ref('');
const patientsError = ref('');
const formError = ref('');
const isSaving = ref(false);
const deletingId = ref(null);
const localImportInput = ref(null);
const isImportingLocalReadings = ref(false);
const localImportMessage = ref('');
const localImportError = ref('');
const localImportRefreshKey = ref(0);
const form = ref({ type: 'blood_pressure', value: '', secondaryValue: '', recordedAt: toLocalDateTime(), note: '' });
const userInitials = computed(() =>
  currentUsername.value
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join(''),
);

function toLocalDateTime(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function formatDate(value, options = { month: 'short', day: 'numeric' }) {
  return new Intl.DateTimeFormat('en', options).format(new Date(value));
}

function formatTime(value) {
  return new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(new Date(value));
}

function typeFor(id) {
  return types.find((type) => type.id === id);
}

const visibleMeasurements = computed(() => {
  const since = Date.now() - selectedRange.value * 24 * 60 * 60 * 1000;
  return measurements.value
    .filter((entry) => entry.type === selectedType.value && new Date(entry.recorded_at).getTime() >= since)
    .sort((a, b) => new Date(a.recorded_at) - new Date(b.recorded_at));
});

const latestForType = (type) => measurements.value
  .filter((entry) => entry.type === type.id)
  .sort((a, b) => new Date(b.recorded_at) - new Date(a.recorded_at))[0];
const recentMeasurements = computed(() => [...measurements.value]
  .sort((a, b) => new Date(b.recorded_at) - new Date(a.recorded_at)));
const latest = computed(() => latestForType(typeFor(selectedType.value)));

const stats = computed(() => {
  const type = typeFor(selectedType.value);
  const entries = visibleMeasurements.value;
  if (!entries.length) return null;
  const average = entries.reduce((sum, entry) => sum + entry.value, 0) / entries.length;
  const previous = entries.length > 1 ? entries.at(-2).value : entries[0].value;
  const delta = entries.at(-1).value - previous;
  return { average, delta, count: entries.length, unit: type.unit };
});

const chart = computed(() => {
  const entries = visibleMeasurements.value;
  if (!entries.length) return { points: '', area: '', labels: [] };
  const values = entries.map((entry) => entry.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = max - min || 1;
  const points = entries.map((entry, index) => {
    const x = entries.length === 1 ? 50 : 8 + (index / (entries.length - 1)) * 84;
    const y = 82 - ((entry.value - min) / spread) * 64;
    return `${x},${y}`;
  });
  const first = points[0].split(',')[0];
  const last = points.at(-1).split(',')[0];
  const labels = [entries[0], entries[Math.floor((entries.length - 1) / 2)], entries.at(-1)]
    .filter((entry, index, list) => list.findIndex((candidate) => candidate.id === entry.id) === index)
    .map((entry) => formatDate(entry.recorded_at));
  return { points: points.join(' '), area: `${first},88 ${points.join(' ')} ${last},88`, labels };
});

const typeOptions = computed(() => types.map((type) => ({ ...type, latest: latestForType(type) })));
const selected = computed(() => typeFor(selectedType.value));
const displayLatest = computed(() => {
  if (!latest.value) return '—';
  return selectedType.value === 'blood_pressure'
    ? `${Math.round(latest.value.value)}/${Math.round(latest.value.secondary_value)}`
    : `${latest.value.value}`;
});
const rangeOptions = [
  { value: 7, label: '7 days' },
  { value: 14, label: '14 days' },
  { value: 30, label: '30 days' },
];

async function loadMeasurements() {
  isLoading.value = true;
  errorMessage.value = '';
  try {
    const { data, error } = await getSupabaseClient()
      .from('measurements')
      .select('id, type, value, secondary_value, unit, recorded_at, note, owner_id')
      .order('recorded_at', { ascending: false })
      .order('id', { ascending: false });
    if (error) throw error;
    measurements.value = data ?? [];
  } catch (error) {
    errorMessage.value = error.message || 'Could not load measurements from your account.';
  } finally {
    isLoading.value = false;
  }
}

async function loadPatients() {
  isPatientsLoading.value = true;
  patientsError.value = '';
  try {
    const client = getSupabaseClient();
    const [patientResult, readingResult] = await Promise.all([
      client
        .from('patients')
        .select('id, name, birth_year, condition')
        .order('name', { ascending: true })
        .order('id', { ascending: true }),
      client
        .from('readings')
        .select('id, patient_id, time_taken')
        .order('time_taken', { ascending: false })
        .order('id', { ascending: false }),
    ]);
    if (patientResult.error) throw patientResult.error;
    if (readingResult.error) throw readingResult.error;
    if (!Array.isArray(patientResult.data) || !Array.isArray(readingResult.data)) {
      throw new Error('Supabase returned patient data in an unexpected format.');
    }

    const readingSummary = new Map();
    for (const reading of readingResult.data) {
      const summary = readingSummary.get(reading.patient_id) ?? {
        reading_count: 0,
        latest_reading_time: reading.time_taken,
      };
      summary.reading_count += 1;
      readingSummary.set(reading.patient_id, summary);
    }
    patients.value = patientResult.data.map((patient) => ({
      ...patient,
      ...(readingSummary.get(patient.id) ?? { reading_count: 0, latest_reading_time: null }),
    }));
    selectedPatient.value = patients.value.find(({ id }) => id === selectedPatient.value?.id) ?? null;
  } catch (error) {
    patientsError.value = error.message || 'Could not load patients from Supabase.';
  } finally {
    isPatientsLoading.value = false;
  }
}

function openLocalReadingsImport() {
  localImportMessage.value = '';
  localImportError.value = '';
  localImportInput.value?.click();
}

async function importLocalReadings(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;

  isImportingLocalReadings.value = true;
  localImportMessage.value = '';
  localImportError.value = '';
  try {
    if (file.size > 1_000_000) {
      throw new Error('The export file is larger than 1 MB.');
    }

    const readings = parseLocalReadingsExport(
      await file.text(),
      patients.value.map(({ id }) => id),
    );
    const { data: existingReadings, error: existingError } = await getSupabaseClient()
      .from('readings')
      .select('patient_id, time_taken, systolic, diastolic, heart_rate, glucose_mg_dl, note');
    if (existingError) throw existingError;
    if (!Array.isArray(existingReadings)) {
      throw new Error('Supabase returned readings in an unexpected format.');
    }

    const newReadings = findUnimportedLocalReadings(readings, existingReadings);
    if (!newReadings.length) {
      localImportMessage.value = 'There are no new readings to import; matching entries are already in your account.';
      return;
    }

    const { error } = await getSupabaseClient().from('readings').insert(newReadings);
    if (error) throw error;

    await loadPatients();
    localImportRefreshKey.value += 1;
    localImportMessage.value = `Imported ${newReadings.length} reading${newReadings.length === 1 ? '' : 's'} into ${currentUsername.value}.`;
  } catch (error) {
    localImportError.value = error.message || 'Could not import the local readings.';
  } finally {
    isImportingLocalReadings.value = false;
  }
}

function selectPatient(patient) {
  selectedPatient.value = patient;
}

function loadDashboardData() {
  loadMeasurements();
  loadPatients();
}

async function checkSession() {
  loginError.value = '';
  try {
    const { data, error } = await getSupabaseClient().auth.getSession();
    if (error) throw error;
    if (data.session?.user) {
      currentUsername.value = data.session.user.email ?? 'Your account';
      isAuthenticated.value = true;
      loadDashboardData();
    }
  } catch (error) {
    loginError.value = error.message || 'Could not check your account session.';
  } finally {
    isCheckingSession.value = false;
  }
}

async function signIn(credentials) {
  isLoggingIn.value = true;
  loginError.value = '';
  loginNotice.value = '';
  try {
    const { data, error } = await getSupabaseClient().auth.signInWithPassword(credentials);
    if (error) throw error;
    if (!data.session?.user) throw new Error('Supabase did not return a signed-in account.');
    currentUsername.value = data.session.user.email ?? 'Your account';
    isAuthenticated.value = true;
    loadDashboardData();
  } catch (error) {
    loginError.value = error.message || 'Could not sign in to your account.';
  } finally {
    isLoggingIn.value = false;
  }
}

async function signUp(credentials) {
  isLoggingIn.value = true;
  loginError.value = '';
  loginNotice.value = '';
  try {
    const redirectTo = new URL(import.meta.env.BASE_URL, window.location.origin).toString();
    const { data, error } = await getSupabaseClient().auth.signUp({
      email: credentials.email,
      password: credentials.password,
      options: { emailRedirectTo: redirectTo },
    });
    if (error) throw error;
    if (data.session?.user) {
      currentUsername.value = data.session.user.email ?? 'Your account';
      isAuthenticated.value = true;
      loadDashboardData();
    } else {
      loginNotice.value = 'Account created. Check your email to confirm it, then sign in.';
    }
  } catch (error) {
    loginError.value = error.message || 'Could not create your account.';
  } finally {
    isLoggingIn.value = false;
  }
}

async function logout() {
  errorMessage.value = '';
  try {
    const { error } = await getSupabaseClient().auth.signOut();
    if (error) throw error;
  } catch (error) {
    errorMessage.value = error.message || 'Could not sign out of your account.';
    return;
  }

  measurements.value = [];
  patients.value = [];
  selectedPatient.value = null;
  localImportMessage.value = '';
  localImportError.value = '';
  isModalOpen.value = false;
  currentUsername.value = '';
  isAuthenticated.value = false;
  loginError.value = '';
  loginNotice.value = '';
}

function openModal() {
  formError.value = '';
  form.value = { type: selectedType.value, value: '', secondaryValue: '', recordedAt: toLocalDateTime(), note: '' };
  isModalOpen.value = true;
}

async function saveMeasurement() {
  formError.value = '';
  isSaving.value = true;
  try {
    const type = typeFor(form.value.type);
    const value = Number(form.value.value);
    const secondaryValue = form.value.secondaryValue === '' ? null : Number(form.value.secondaryValue);
    const recordedAt = new Date(form.value.recordedAt);
    const note = form.value.note.trim();

    if (!type) throw new Error('Choose a supported measurement type.');
    if (!Number.isFinite(value) || value <= 0 || value > 1000) {
      throw new Error('Enter a valid measurement value.');
    }
    if (form.value.type === 'blood_pressure' && (
      !Number.isFinite(secondaryValue) || secondaryValue <= 0 || secondaryValue > 400
    )) {
      throw new Error('Enter a valid diastolic value.');
    }
    if (form.value.type !== 'blood_pressure' && secondaryValue !== null) {
      throw new Error('Only blood pressure accepts a second value.');
    }
    if (!form.value.recordedAt || Number.isNaN(recordedAt.getTime()) || recordedAt.getTime() > Date.now() + 60_000) {
      throw new Error('Enter a valid date and time that is not in the future.');
    }
    if (note.length > 200) throw new Error('Notes must be 200 characters or fewer.');

    const { data, error } = await getSupabaseClient()
      .from('measurements')
      .insert({
        type: form.value.type,
        value,
        secondary_value: secondaryValue,
        unit: type.unit,
        recorded_at: recordedAt.toISOString(),
        note,
      })
      .select('id, type, value, secondary_value, unit, recorded_at, note, owner_id')
      .single();
    if (error) throw error;
    if (!data) throw new Error('Supabase did not return the saved measurement.');

    measurements.value = [data, ...measurements.value];
    selectedType.value = form.value.type;
    selectedRange.value = 30;
    isModalOpen.value = false;
  } catch (error) {
    formError.value = error.message || 'Could not save this measurement to your account.';
  } finally {
    isSaving.value = false;
  }
}

async function deleteMeasurement(entry) {
  deletingId.value = entry.id;
  errorMessage.value = '';
  try {
    const { error } = await getSupabaseClient()
      .from('measurements')
      .delete()
      .eq('id', entry.id);
    if (error) throw error;
    measurements.value = measurements.value.filter((measurement) => measurement.id !== entry.id);
  } catch (error) {
    errorMessage.value = error.message || 'Could not remove this measurement from your account.';
  } finally {
    deletingId.value = null;
  }
}

onMounted(checkSession);
</script>

<template>
  <LoginPage
    v-if="!isCheckingSession && !isAuthenticated"
    :error-message="loginError"
    :notice-message="loginNotice"
    :is-submitting="isLoggingIn"
    @sign-in="signIn"
    @sign-up="signUp"
  />
  <div v-else-if="isCheckingSession" class="auth-loading" role="status">
    Checking your sign-in session…
  </div>
  <template v-else>
  <div class="app-shell">
    <aside class="sidebar">
      <a class="brand" href="#" aria-label="Vitals home">
        <span class="brand-mark"><span></span><span></span><span></span></span>
        <span>vitals<span class="brand-period">.</span></span>
      </a>
      <div class="sidebar-label">YOUR SPACE</div>
      <nav class="side-nav" aria-label="Main navigation">
        <a class="nav-link active" href="#overview" aria-current="page">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>
          Overview
        </a>
        <a class="nav-link" href="#measurements">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h3l2.2-6 4.1 12 2.2-6H20"/></svg>
          Measurements
        </a>
      </nav>
      <div class="sidebar-bottom">
        <div class="privacy-card">
          <span class="privacy-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span>
          <strong>Private by design</strong>
          <p>Your entries follow your account across devices. Demo records are synthetic.</p>
        </div>
        <div class="profile">
          <div class="avatar">{{ userInitials }}</div>
          <div><strong>{{ currentUsername }}</strong><span>Account</span></div>
          <span class="profile-menu" aria-hidden="true">···</span>
        </div>
      </div>
    </aside>

    <main id="overview" class="main-content">
      <header class="topbar">
        <div class="breadcrumb"><span>My health</span><span class="breadcrumb-slash">/</span><strong>Overview</strong></div>
        <div class="topbar-actions">
          <span class="today-label">{{ formatDate(new Date(), { weekday: 'short', month: 'short', day: 'numeric' }) }}</span>
          <button
            class="button button-secondary"
            type="button"
            :disabled="isImportingLocalReadings || isPatientsLoading || Boolean(patientsError)"
            :title="`Import readings into ${currentUsername}`"
            @click="openLocalReadingsImport"
          >
            {{ isImportingLocalReadings ? 'Importing…' : 'Import local readings' }}
          </button>
          <input
            ref="localImportInput"
            class="sr-only"
            type="file"
            accept=".json,application/json"
            aria-label="Choose a Vitals Tracker local readings export"
            @change="importLocalReadings"
          />
          <button class="button button-secondary" type="button" @click="logout">Sign out</button>
          <button class="button button-primary" type="button" @click="openModal">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
            Add measurement
          </button>
        </div>
      </header>

      <div class="page-content">
        <section class="page-heading">
          <div>
            <div class="eyebrow"><span class="eyebrow-dot"></span> YOUR PERSONAL DASHBOARD</div>
            <h1>A clearer picture<br class="mobile-break" /> of your health.</h1>
            <p class="heading-copy">Small check-ins add up. Here’s how you’re doing.</p>
          </div>
          <div class="date-pill">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>
            <span>Last 30 days</span>
            <span class="date-pill-dot"></span>
          </div>
        </section>

        <div v-if="errorMessage" class="notice notice-error" role="alert">
          <span>{{ errorMessage }}</span>
          <button type="button" @click="loadMeasurements">Try again</button>
        </div>
        <div v-if="localImportError" class="notice notice-error" role="alert">
          <span>{{ localImportError }}</span>
          <button type="button" @click="localImportError = ''">Dismiss</button>
        </div>
        <div v-if="localImportMessage" class="notice notice-success" role="status">
          <span>{{ localImportMessage }}</span>
          <button type="button" @click="localImportMessage = ''">Dismiss</button>
        </div>

        <section class="metric-grid" aria-label="Latest vital measurements">
          <button
            v-for="type in typeOptions"
            :key="type.id"
            class="metric-card"
            :class="{ 'metric-card-selected': selectedType === type.id }"
            type="button"
            @click="selectedType = type.id"
          >
            <span class="metric-card-top">
              <span class="metric-icon" :class="`metric-icon-${type.icon}`">
                <svg v-if="type.icon === 'pressure'" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h3l2-5 4 10 2-5h5"/><circle cx="12" cy="12" r="9"/></svg>
                <svg v-else-if="type.icon === 'heart'" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.7c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10A4.6 4.6 0 0 1 12 6.1a4.6 4.6 0 0 1 8.8 2.6Z"/></svg>
                <svg v-else-if="type.icon === 'weight'" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14l2 14H3L5 7Z"/><path d="M9 10a3 3 0 0 1 6 0"/></svg>
                <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M14 14.8V5a3 3 0 0 0-6 0v9.8a5 5 0 1 0 6 0Z"/><path d="M11 12v6"/></svg>
              </span>
              <span class="metric-arrow" aria-hidden="true">↗</span>
            </span>
            <span class="metric-label">{{ type.label }}</span>
            <span class="metric-value">
              <template v-if="type.latest">
                <template v-if="type.id === 'blood_pressure'">
                  {{ Math.round(type.latest.value) }}<span class="value-divider">/</span>{{ Math.round(type.latest.secondary_value) }}
                </template>
                <template v-else>{{ type.latest.value }}</template>
                <small>{{ type.unit }}</small>
              </template>
              <template v-else>—<small>{{ type.unit }}</small></template>
            </span>
            <span class="metric-caption">{{ type.latest ? `Last checked ${formatDate(type.latest.recorded_at)}` : 'No measurements yet' }}</span>
          </button>
        </section>

        <DrugSearch />

        <section class="content-grid">
          <article class="panel trend-panel">
            <div class="panel-header">
              <div>
                <div class="panel-kicker">YOUR TRENDS</div>
                <h2>{{ selected.short }} <span class="title-muted">over time</span></h2>
              </div>
              <label class="select-wrap">
                <span class="sr-only">Chart time range</span>
                <select v-model.number="selectedRange" aria-label="Chart time range">
                  <option v-for="range in rangeOptions" :key="range.value" :value="range.value">{{ range.label }}</option>
                </select>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>
              </label>
            </div>
            <div class="chart-summary">
              <div>
                <span class="chart-current">{{ displayLatest }}</span>
                <span class="chart-unit">{{ selected.unit }}</span>
              </div>
              <span class="chart-updated">{{ latest ? `Updated ${formatDate(latest.recorded_at, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}` : 'No readings yet' }}</span>
            </div>
            <div class="chart-wrap" :class="{ 'chart-empty': !visibleMeasurements.length }">
              <div v-if="isLoading" class="chart-message">Loading your measurements…</div>
              <div v-else-if="!visibleMeasurements.length" class="chart-message">Add a measurement to start seeing your trends.</div>
              <svg v-else class="trend-chart" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" :aria-label="`${selected.label} trend chart`">
                <defs>
                  <linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" :stop-color="selected.color" stop-opacity=".16"/>
                    <stop offset="100%" :stop-color="selected.color" stop-opacity="0"/>
                  </linearGradient>
                </defs>
                <line v-for="y in [18, 40, 62, 84]" :key="y" x1="0" :y1="y" x2="100" :y2="y" class="chart-gridline"/>
                <polygon :points="chart.area" fill="url(#chartFill)"/>
                <polyline :points="chart.points" fill="none" :stroke="selected.color" stroke-width=".8" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>
                <circle v-for="point in chart.points.split(' ')" :key="point" :cx="point.split(',')[0]" :cy="point.split(',')[1]" r="1.2" :fill="selected.color" stroke="#fff" stroke-width=".55" vector-effect="non-scaling-stroke"/>
              </svg>
            </div>
            <div class="chart-axis"><span v-for="(label, index) in chart.labels" :key="`${label}-${index}`">{{ label }}</span></div>
            <div class="chart-footer">
              <div class="avg-stat"><span class="avg-dot" :style="{ backgroundColor: selected.color }"></span><span>Period average</span><strong>{{ stats ? `${stats.average.toFixed(selectedType === 'weight' || selectedType === 'temperature' ? 1 : 0)} ${selected.unit}` : '—' }}</strong></div>
              <span class="reading-count">{{ stats ? `${stats.count} readings` : '0 readings' }}</span>
            </div>
          </article>

          <article class="panel insight-panel">
            <div class="panel-kicker">A LITTLE CONTEXT</div>
            <h2>Steady habits,<br />helpful insights.</h2>
            <p>Your measurements are personal. Look for patterns over time and bring questions to a healthcare professional.</p>
            <div class="insight-rule"></div>
            <div class="insight-detail">
              <span class="insight-spark">✳</span>
              <span>
                <strong>{{ stats ? `${stats.count} check-ins` : 'Your first check-in' }}</strong>
                <small>{{ stats ? `in the last ${selectedRange} days` : 'is just one tap away' }}</small>
              </span>
            </div>
            <button type="button" class="text-button" @click="openModal">Log a measurement <span aria-hidden="true">→</span></button>
            <div class="plant-illustration" aria-hidden="true">
              <svg viewBox="0 0 160 110"><path d="M79 103c1-21-3-39-18-54M82 103c1-18 6-37 23-53M80 89c-18-9-33-9-45-3 9 15 26 19 45 12M87 73c10-20 24-27 40-27-4 18-19 30-40 32M72 57C66 39 52 28 34 27c1 19 14 33 37 37M97 51c2-19 14-32 31-37 3 19-8 35-30 43M56 100h54l-7 10H63l-7-10Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </div>
          </article>
        </section>

        <section id="measurements" class="panel history-panel">
          <div class="panel-header history-header">
            <div>
              <div class="panel-kicker">MEASUREMENT LOG</div>
              <h2>Recent measurements</h2>
            </div>
            <button type="button" class="button button-secondary" @click="openModal">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
              Add new
            </button>
          </div>
          <div v-if="isLoading" class="table-message">Loading measurements…</div>
          <div v-else-if="!measurements.length" class="table-message">No measurements yet. Add one to get started.</div>
          <div v-else class="table-scroll">
            <table>
              <thead>
                <tr><th>MEASUREMENT</th><th>VALUE</th><th>DATE &amp; TIME</th><th>NOTE</th><th><span class="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                <tr v-for="entry in recentMeasurements.slice(0, 8)" :key="entry.id">
                  <td><span class="table-type"><span class="table-dot" :style="{ backgroundColor: typeFor(entry.type).color }"></span>{{ typeFor(entry.type).label }}</span></td>
                  <td class="table-value">{{ entry.type === 'blood_pressure' ? `${Math.round(entry.value)}/${Math.round(entry.secondary_value)} ${entry.unit}` : `${entry.value} ${entry.unit}` }}</td>
                  <td class="table-date">{{ formatDate(entry.recorded_at, { month: 'short', day: 'numeric', year: 'numeric' }) }} <span>·</span> {{ formatTime(entry.recorded_at) }}</td>
                  <td class="table-note">{{ entry.note || '—' }}</td>
                  <td class="table-action">
                    <button v-if="entry.owner_id" class="icon-button delete-button" type="button" :aria-label="`Delete ${typeFor(entry.type).label} measurement from ${formatDate(entry.recorded_at)}`" :disabled="deletingId === entry.id" @click="deleteMeasurement(entry)">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3"/></svg>
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="history-footer"><span>Showing {{ Math.min(measurements.length, 8) }} of {{ measurements.length }} measurements</span><span class="synthetic-tag"><span></span> Synthetic demo data</span></div>
        </section>
        <section class="patient-workspace" aria-label="Patient records">
          <PatientList
            :patients="patients"
            :selected-patient="selectedPatient"
            :is-loading="isPatientsLoading"
            :error-message="patientsError"
            @select="selectPatient"
            @retry="loadPatients"
          />
          <PatientDetail :patient="selectedPatient" :refresh-key="localImportRefreshKey" />
        </section>
        <footer class="page-footer"><span>This demo uses synthetic data only and is not medical advice.</span><span>Made for your peace of mind <span class="footer-heart">♥</span></span></footer>
      </div>
    </main>
  </div>

  <div v-if="isModalOpen" class="modal-backdrop" @click.self="isModalOpen = false">
    <section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div class="modal-header">
        <div><div class="panel-kicker">YOUR HEALTH JOURNAL</div><h2 id="modal-title">Add a measurement</h2></div>
        <button class="icon-button close-button" type="button" aria-label="Close dialog" @click="isModalOpen = false">×</button>
      </div>
      <p class="modal-intro">Keep a small record of how you’re feeling. It will be available when you sign in elsewhere.</p>
      <form class="measurement-form" @submit.prevent="saveMeasurement">
        <label class="field-label">Measurement type
          <select v-model="form.type" class="form-control">
            <option v-for="type in types" :key="type.id" :value="type.id">{{ type.label }}</option>
          </select>
        </label>
        <div class="field-row">
          <label class="field-label">{{ form.type === 'blood_pressure' ? 'Systolic' : 'Value' }}
            <span class="input-with-unit"><input v-model="form.value" class="form-control" type="number" step="any" min="0.1" max="1000" required placeholder="e.g. 120" /><span>{{ typeFor(form.type).unit }}</span></span>
          </label>
          <label v-if="form.type === 'blood_pressure'" class="field-label">Diastolic
            <span class="input-with-unit"><input v-model="form.secondaryValue" class="form-control" type="number" step="any" min="1" max="400" required placeholder="e.g. 80" /><span>mmHg</span></span>
          </label>
        </div>
        <label class="field-label">Date and time
          <input v-model="form.recordedAt" class="form-control" type="datetime-local" required />
        </label>
        <label class="field-label">Note <span class="optional-label">Optional</span>
          <input v-model="form.note" class="form-control" type="text" maxlength="200" placeholder="How were you feeling?" />
        </label>
        <div v-if="formError" class="form-error" role="alert">{{ formError }}</div>
        <div class="modal-actions">
          <button type="button" class="button button-secondary" @click="isModalOpen = false">Cancel</button>
          <button type="submit" class="button button-primary" :disabled="isSaving">{{ isSaving ? 'Saving…' : 'Save measurement' }}</button>
        </div>
        <p class="modal-disclaimer"><span>ⓘ</span> For personal tracking only. Not a substitute for medical care.</p>
      </form>
    </section>
  </div>
  </template>
</template>
