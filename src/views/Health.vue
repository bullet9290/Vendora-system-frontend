<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { health } from '../api'
import { when } from '../utils'

const loading = ref(false)
const error = ref('')
const checkedAt = ref('')
const response = ref(null)
let requestId = 0

async function check() {
  const currentRequest = ++requestId
  loading.value = true
  error.value = ''
  try {
    response.value = await health()
    checkedAt.value = new Date().toISOString()
  } catch (e) {
    if (currentRequest === requestId) error.value = e.message
  } finally {
    if (currentRequest === requestId) loading.value = false
  }
}

let timer
onMounted(() => {
  check()
  timer = setInterval(check, 60000)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <div class="page-head">
    <div>
      <h1>System health</h1>
      <p class="muted">Check whether the configured backend health endpoint is responding.</p>
    </div>
    <button class="btn ghost" :disabled="loading" @click="check">{{ loading ? 'Checking…' : 'Check again' }}</button>
  </div>

  <section class="panel health-panel" aria-live="polite">
    <p class="eyebrow">BACKEND API</p>
    <h2 :class="{ 'health-down': error, 'health-up': !error && response !== null }">
      {{ loading && response === null ? 'Checking connection…' : error ? 'Unavailable' : 'Available' }}
    </h2>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <p v-else-if="response && typeof response === 'object' && response.status" class="muted">
      Reported status: {{ response.status }}
    </p>
    <p class="muted">Last successful check: {{ checkedAt ? when(checkedAt) : 'Not checked yet' }}</p>
  </section>
</template>

<style scoped>
.health-panel { max-width:42rem; }
.health-panel h2 { margin:.35rem 0 1rem; }
.health-up { color:#347c61; }
.health-down { color:#a8414d; }
</style>
