<script setup>
defineProps({
  patients: {
    type: Array,
    default: () => [],
  },
  selectedPatient: {
    type: Object,
    default: null,
  },
  isLoading: {
    type: Boolean,
    default: false,
  },
  errorMessage: {
    type: String,
    default: '',
  },
});

const emit = defineEmits(['select', 'retry']);
</script>

<template>
  <section class="panel patient-list-panel" aria-labelledby="patients-title">
    <header class="panel-header patient-list-header">
      <div>
        <div class="panel-kicker">SYNTHETIC DEMO DATA</div>
        <h2 id="patients-title">Patients</h2>
      </div>
      <span v-if="!isLoading && !errorMessage" class="patient-list-total">
        {{ patients.length }} patients
      </span>
    </header>

    <p v-if="isLoading" class="patient-list-message" role="status">Loading patients…</p>

    <div v-else-if="errorMessage" class="patient-list-error" role="alert">
      <p>{{ errorMessage }}</p>
      <button class="patient-list-retry" type="button" @click="emit('retry')">Try again</button>
    </div>

    <ul v-else-if="patients.length" class="patient-list-items">
      <li v-for="patient in patients" :key="patient.id">
        <button
          class="patient-list-item"
          :class="{ 'patient-list-item-selected': selectedPatient?.id === patient.id }"
          type="button"
          :aria-pressed="selectedPatient?.id === patient.id"
          @click="emit('select', patient)"
        >
          <span class="patient-list-item-name">{{ patient.name }}</span>
          <span class="patient-list-item-condition">{{ patient.condition }} · Born {{ patient.birth_year }}</span>
          <span class="patient-list-item-count">{{ patient.reading_count }} readings</span>
        </button>
      </li>
    </ul>

    <p v-else class="patient-list-message">No patients found.</p>
  </section>
</template>

<style scoped>
.patient-list-panel {
  min-width: 0;
  overflow: hidden;
}

.patient-list-header {
  padding: 17px 18px 14px;
}

.patient-list-header h2 {
  margin: 6px 0 0;
  font-size: 16px;
}

.patient-list-total {
  color: #8c958e;
  font-size: 10px;
}

.patient-list-message {
  margin: 0;
  padding: 24px 18px;
  color: #929a94;
  font-size: 11px;
  text-align: center;
}

.patient-list-error {
  padding: 14px 18px;
  background: #fbf1ef;
  color: #96584e;
  font-size: 11px;
}

.patient-list-error p {
  margin: 0 0 8px;
}

.patient-list-retry {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
}

.patient-list-items {
  margin: 0;
  padding: 0;
  list-style: none;
}

.patient-list-items li {
  border-top: 1px solid #f0f2ef;
}

.patient-list-item {
  width: 100%;
  display: grid;
  gap: 5px;
  padding: 13px 18px;
  border: 0;
  background: #fff;
  color: inherit;
  text-align: left;
  transition: background .15s, box-shadow .15s;
}

.patient-list-item:hover {
  background: #f8faf8;
}

.patient-list-item-selected {
  background: #eff5f1;
  box-shadow: inset 3px 0 #528574;
}

.patient-list-item-name {
  color: #39413b;
  font-size: 12px;
  font-weight: 600;
}

.patient-list-item-condition,
.patient-list-item-count {
  color: #8b938d;
  font-size: 10px;
}

.patient-list-item-count {
  color: #708176;
}
</style>
