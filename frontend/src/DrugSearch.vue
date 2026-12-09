<script setup>
import { ref } from 'vue';

const drugName = ref('');
const searchedName = ref('');
const brands = ref([]);
const isSearching = ref(false);
const errorMessage = ref('');
const hasSearched = ref(false);

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function searchDrugs() {
  const name = drugName.value.trim();
  if (!name) return;

  isSearching.value = true;
  errorMessage.value = '';
  brands.value = [];
  searchedName.value = name;
  hasSearched.value = false;

  try {
    if (name.length > 100 || !/^[a-z0-9][a-z0-9 .'/-]*$/i.test(name)) {
      throw new Error('Enter a valid drug name using letters, numbers, spaces, or hyphens.');
    }

    const url = new URL('https://api.fda.gov/drug/label.json');
    url.searchParams.set('search', `openfda.generic_name:${name}`);
    url.searchParams.set('limit', '5');
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });

    if (response.status === 404) {
      brands.value = [];
      hasSearched.value = true;
      return;
    }
    if (!response.ok) {
      throw new Error('openFDA is temporarily unavailable. Please try again.');
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error('openFDA returned an invalid response. Please try again.');
    }
    if (!Array.isArray(payload.results)) {
      throw new Error('openFDA returned an unexpected response. Please try again.');
    }

    const genericNamePattern = new RegExp(
      `(^|[^a-z0-9])${escapeRegExp(name)}([^a-z0-9]|$)`,
      'i',
    );
    brands.value = [...new Set(payload.results
      .filter(({ openfda }) => {
        const genericNames = Array.isArray(openfda?.generic_name)
          ? openfda.generic_name
          : [openfda?.generic_name];
        return genericNames.some(
          (genericName) => typeof genericName === 'string' && genericNamePattern.test(genericName),
        );
      })
      .flatMap(({ openfda }) => (
        Array.isArray(openfda?.brand_name)
          ? openfda.brand_name
          : [openfda?.brand_name]
      ))
      .filter((brand) => typeof brand === 'string' && brand.trim())
      .map((brand) => brand.trim()))];
    hasSearched.value = true;
  } catch (error) {
    errorMessage.value = error.name === 'TimeoutError'
      ? 'openFDA search timed out. Please try again.'
      : error.message || 'Could not reach openFDA. Please try again.';
  } finally {
    isSearching.value = false;
  }
}
</script>

<template>
  <section class="panel drug-search-panel" aria-labelledby="drug-search-title">
    <div class="drug-search-heading">
      <div>
        <div class="panel-kicker">MEDICATION REFERENCE</div>
        <h2 id="drug-search-title">Drug lookup</h2>
      </div>
      <p>Search generic names with openFDA. Searches are not saved.</p>
    </div>

    <form class="drug-search-form" @submit.prevent="searchDrugs">
      <label>
        Generic drug name
        <input
          v-model="drugName"
          class="form-control"
          type="search"
          name="drug-name"
          maxlength="100"
          placeholder="e.g. lisinopril"
          required
          :disabled="isSearching"
        />
      </label>
      <button class="button button-primary" type="submit" :disabled="isSearching || !drugName.trim()">
        {{ isSearching ? 'Searching…' : 'Search' }}
      </button>
    </form>

    <p v-if="isSearching" class="drug-search-message" role="status">Searching openFDA…</p>
    <p v-else-if="errorMessage" class="drug-search-error" role="alert">{{ errorMessage }}</p>
    <div v-else-if="hasSearched && brands.length" class="drug-search-results" role="status">
      <h3>Brand names for “{{ searchedName }}”</h3>
      <ul>
        <li v-for="brand in brands" :key="brand">{{ brand }}</li>
      </ul>
    </div>
    <p v-else-if="hasSearched" class="drug-search-message" role="status">
      No brand names found for “{{ searchedName }}”. Try another drug name.
    </p>
  </section>
</template>

<style scoped>
.drug-search-panel {
  margin-bottom: 17px;
  padding: 17px 21px;
}

.drug-search-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.drug-search-heading h2 {
  margin: 6px 0 0;
  font-size: 16px;
  font-weight: 600;
}

.drug-search-heading > p {
  margin: 0;
  color: #929a94;
  font-size: 9px;
}

.drug-search-form {
  display: grid;
  max-width: 560px;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 10px;
  margin-top: 14px;
}

.drug-search-form label {
  display: grid;
  gap: 6px;
  color: #555e58;
  font-size: 9px;
  font-weight: 600;
}

.drug-search-form .form-control {
  height: 35px;
  font-size: 10px;
}

.drug-search-form .button {
  height: 35px;
}

.drug-search-results,
.drug-search-message,
.drug-search-error {
  margin: 13px 0 0;
  font-size: 10px;
}

.drug-search-results h3 {
  margin: 0 0 8px;
  color: #59645d;
  font-size: 10px;
  font-weight: 600;
}

.drug-search-results ul {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.drug-search-results li {
  padding: 5px 8px;
  border: 1px solid #e8eee8;
  border-radius: 999px;
  background: #f8faf8;
  color: #536258;
  font-size: 9px;
}

.drug-search-message {
  color: #8c958e;
}

.drug-search-error {
  color: #96584e;
}

@media (max-width: 620px) {
  .drug-search-panel {
    padding: 15px 14px;
  }

  .drug-search-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: 6px;
  }
}
</style>
