<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import Fields from '../components/Fields.vue'
import { payments } from '../api'
import { useToasts } from '../store'
import { setCurrency, shopName } from '../utils'

const toasts = useToasts()
const settings = ref(null)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const form = reactive({ secret_key: '', currency: 'GHS', callback_url: '' })
const fields = [
  { key: 'secret_key', label: 'Paystack secret key', type: 'password', required: true, wide: true, autocomplete: 'new-password', hint: 'Saved encrypted by the backend and never returned to this page.' },
  { key: 'currency', label: 'Settlement currency', type: 'select', required: true, options: ['GHS', 'NGN', 'ZAR', 'USD'].map((value) => ({ value, label: value })) },
  { key: 'callback_url', label: 'Payment callback URL', type: 'url', wide: true, hint: 'Optional URL Paystack redirects customers to after payment.' },
]
const statusMessage = computed(() => {
  if (!settings.value) return ''
  if (settings.value.configured && settings.value.is_active) return 'Paystack is configured and active for this shop.'
  if (settings.value.configured) return 'Credentials are saved, but Paystack is not active for this shop.'
  return 'Paystack has not been configured for this shop.'
})

async function load() {
  error.value = ''
  loading.value = true
  try {
    settings.value = await payments.paystackSettings()
    form.currency = settings.value.currency || 'GHS'
    form.callback_url = settings.value.callback_url || ''
    if (settings.value.currency) setCurrency(settings.value.currency)
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

async function save() {
  error.value = ''
  if (!form.secret_key.trim()) {
    error.value = 'Enter a Paystack secret key to save or rotate credentials.'
    return
  }
  saving.value = true
  try {
    settings.value = await payments.updatePaystackSettings({
      secret_key: form.secret_key.trim(),
      currency: form.currency,
      callback_url: form.callback_url.trim() || null,
    })
    if (settings.value.currency) setCurrency(settings.value.currency)
    form.secret_key = ''
    toasts.push('Paystack settings saved.')
  } catch (e) {
    error.value = e.message
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Payment settings</h1>
      <p class="muted">Configure online checkout for {{ shopName }}.</p>
    </div>
    <button class="btn ghost" type="button" :disabled="loading" @click="load">{{ loading ? 'Checking…' : 'Refresh status' }}</button>
  </div>
  <section class="panel payment-settings-panel">
    <div class="payment-provider-heading">
      <span class="payment-provider-mark" aria-hidden="true">P</span>
      <div>
        <h2>Paystack</h2>
        <p>Customers will complete card or mobile money payments on Paystack’s secure checkout.</p>
      </div>
    </div>
    <p v-if="statusMessage" class="notice" role="status">{{ statusMessage }}</p>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <form class="stack" @submit.prevent="save">
      <Fields :fields="fields" :model="form" />
      <button class="btn big" :disabled="saving || loading">{{ saving ? 'Saving securely…' : 'Save Paystack settings' }}</button>
    </form>
    <p class="muted payment-settings-note">Only shop administrators should manage provider credentials. The backend must enforce that permission on every settings request.</p>
  </section>
</template>
