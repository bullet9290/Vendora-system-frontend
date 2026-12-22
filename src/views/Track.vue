<script setup>
import { onMounted, ref } from 'vue'
import { sales, payments } from '../api'
import { useRoute } from 'vue-router'
import { money, when, label, saleTotal, receiptOf } from '../utils'
import { currentStorefrontPath } from '../storefront'

const route = useRoute()
const shopPath = (suffix = '') => currentStorefrontPath(route, suffix)
const by = ref('receipt')
const value = ref('')
const result = ref(null)
const failure = ref('')
const busy = ref(false)
const verifyingPayment = ref(false)
const kinds = {
  receipt: ['Receipt number', sales.byReceipt],
  tracking: ['Tracking number', sales.byTracking],
  payment: ['Payment reference', payments.byReference],
}
async function search() {
  busy.value = true
  failure.value = ''
  result.value = null
  try {
    const response = await kinds[by.value][1](value.value.trim())
    result.value = { kind: by.value, data: by.value === 'payment' ? (response?.data || response) : response }
  } catch (e) {
    failure.value = e.status === 404 ? `No order matches that ${kinds[by.value][0].toLowerCase()}. Check it and try again.` : e.message
  } finally { busy.value = false }
}
async function verifyPayment() {
  if (result.value?.kind !== 'payment' || !result.value.data?.reference) return
  verifyingPayment.value = true
  failure.value = ''
  try {
    const response = await payments.verify(result.value.data.reference)
    result.value.data = response?.data || response
  } catch (e) {
    failure.value = e.message
  } finally { verifyingPayment.value = false }
}
onMounted(async () => {
  const rawRef = typeof route.query.reference === 'string' ? route.query.reference : typeof route.query.trxref === 'string' ? route.query.trxref : ''
  const reference = rawRef.trim()
  if (!reference) return
  by.value = 'payment'
  value.value = reference
  verifyingPayment.value = true
  try {
    const response = await payments.verify(reference)
    result.value = { kind: 'payment', data: response?.data || response }
  } catch (e) {
    failure.value = e.message
  } finally { verifyingPayment.value = false }
})
</script>

<template>
  <div class="page-head"><h1>Find an order</h1></div>
  <form class="panel stack narrow" @submit.prevent="search">
    <div class="segmented"><label v-for="(k, key) in kinds" :key="key" :class="{ on: by === key }"><input v-model="by" type="radio" :value="key" />{{ k[0] }}</label></div>
    <div class="row"><input v-model="value" class="grow big-input" required :aria-label="kinds[by][0]" :placeholder="kinds[by][0]" /><button class="btn big" :disabled="busy">Find</button></div>
    <p v-if="failure" class="alert" role="alert">{{ failure }}</p>
  </form>
  <section v-if="result" class="receipt narrow">
    <template v-if="result.kind === 'payment'">
      <h2>Payment {{ result.data.reference }}</h2>
      <p><span class="badge" :data-status="result.data.status">{{ label(result.data.status) }}</span></p>
      <p>{{ money(result.data.amount) }}</p>
      <button class="btn ghost" type="button" :disabled="verifyingPayment" @click="verifyPayment">{{ verifyingPayment ? 'Verifying…' : 'Verify payment status' }}</button>
    </template>
    <template v-else>
      <h2>Order {{ receiptOf(result.data.sale || result.data) }}</h2>
      <p>{{ when((result.data.sale || result.data).created_at) }}</p>
      <p><span class="badge" :data-status="(result.data.sale || result.data).status">{{ label((result.data.sale || result.data).status) }}</span></p>
      <p v-if="(result.data.delivery || result.data).tracking_number || result.data.delivery">Delivery: <strong>{{ label(result.data.delivery?.status || result.data.status) }}</strong></p>
      <p>{{ money(saleTotal(result.data.sale || result.data)) }}</p>
      <router-link v-if="(result.data.sale || result.data).id && result.kind === 'receipt'" :to="shopPath(`/orders/${(result.data.sale || result.data).id}`)">Open full receipt</router-link>
    </template>
  </section>
</template>
