<script setup>
import { ref } from 'vue';

defineProps({
  errorMessage: {
    type: String,
    default: '',
  },
  noticeMessage: {
    type: String,
    default: '',
  },
  isSubmitting: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['sign-in', 'sign-up']);
const mode = ref('sign-in');
const email = ref('');
const password = ref('');

function submit() {
  emit(mode.value, {
    email: email.value.trim(),
    password: password.value,
  });
}
</script>

<template>
  <main class="login-page">
    <section class="login-card" aria-labelledby="login-title">
      <div class="login-brand">vitals<span>.</span></div>
      <div class="panel-kicker">YOUR VITALS TRACKER</div>
      <h1 id="login-title">{{ mode === 'sign-in' ? 'Welcome back' : 'Create your account' }}</h1>
      <p class="login-intro">
        {{ mode === 'sign-in' ? 'Sign in to see your account’s health journal.' : 'Create an account to save your journal across devices.' }}
      </p>

      <form class="login-form" @submit.prevent="submit">
        <label class="field-label">
          Email
          <input
            v-model="email"
            class="form-control"
            type="email"
            name="email"
            autocomplete="email"
            required
            :disabled="isSubmitting"
          />
        </label>
        <label class="field-label">
          Password
          <input
            v-model="password"
            class="form-control"
            type="password"
            name="password"
            :autocomplete="mode === 'sign-in' ? 'current-password' : 'new-password'"
            :minlength="mode === 'sign-up' ? 8 : undefined"
            required
            :disabled="isSubmitting"
          />
        </label>
        <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
        <p v-if="noticeMessage" class="login-notice" role="status">{{ noticeMessage }}</p>
        <button class="button button-primary login-submit" type="submit" :disabled="isSubmitting">
          {{ isSubmitting ? 'Please wait…' : mode === 'sign-in' ? 'Sign in' : 'Create account' }}
        </button>
        <button
          class="login-mode-toggle"
          type="button"
          :disabled="isSubmitting"
          @click="mode = mode === 'sign-in' ? 'sign-up' : 'sign-in'"
        >
          {{ mode === 'sign-in' ? 'New here? Create an account' : 'Already have an account? Sign in' }}
        </button>
      </form>

      <p class="login-note">Demo records are synthetic. Do not enter real health information.</p>
    </section>
  </main>
</template>

<style scoped>
.login-page {
  display: grid;
  min-height: 100vh;
  place-items: center;
  padding: 24px;
  background: #f6f7f5;
}

.login-card {
  width: min(100%, 410px);
  padding: 34px;
  border: 1px solid #e9ece8;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 15px 50px #253c3010;
}

.login-brand {
  margin-bottom: 32px;
  color: #242a27;
  font: 800 29px/1 'Avenir Next', Avenir, sans-serif;
  letter-spacing: -1.8px;
}

.login-brand span {
  color: #528574;
}

.login-card h1 {
  margin: 10px 0 7px;
  font-size: 27px;
  font-weight: 600;
}

.login-intro {
  margin-bottom: 24px;
  color: #8a918c;
  font-size: 11px;
  line-height: 1.5;
}

.login-form {
  display: grid;
  gap: 14px;
}

.login-form .field-label {
  display: grid;
  gap: 7px;
  color: #555e58;
  font-size: 10px;
  font-weight: 600;
}

.login-submit {
  width: 100%;
  margin-top: 2px;
}

.login-mode-toggle {
  padding: 2px 0;
  border: 0;
  background: none;
  color: #477761;
  font: inherit;
  font-size: 10px;
  cursor: pointer;
}

.login-mode-toggle:disabled {
  cursor: default;
  opacity: .6;
}

.login-notice {
  margin: 0;
  color: #477761;
  font-size: 10px;
  line-height: 1.5;
}

.login-note {
  margin: 20px 0 0;
  padding-top: 14px;
  border-top: 1px solid #f0f2ef;
  color: #9aa19b;
  font-size: 9px;
  line-height: 1.5;
}

@media (max-width: 480px) {
  .login-card {
    padding: 26px 22px;
  }
}
</style>
