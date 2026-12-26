<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import State from '../components/State.vue'
import FormModal from '../components/FormModal.vue'
import { sales, payments, notifications } from '../api'
import { useAuth, useToasts } from '../store'
import { rows, money, when, label, options, clean, saleTotal, receiptOf, deliveryFields, SALE_STATUS, DELIVERY_STATUS, currency } from '../utils'

const id = useRoute().params.id
const auth = useAuth()
const toasts = useToasts()
const sale = ref(null)
const paid = ref([])
const error = ref('')
const modal = ref('')

async function load() {
  error.value = ''
  try {
    sale.value = await sales.get(id)
  } catch (e) { error.value = e.message; return }
  try { paid.value = rows(await payments.forSale(id, { page_size: 50 })) } catch { paid.value = [] }
}
onMounted(load)

const items = computed(() => sale.value?.items || sale.value?.sale_items || [])
const delivery = computed(() => sale.value?.delivery)
async function setStatus(status) {
  if (['cancelled', 'refunded'].includes(status) && !confirm(`Mark this sale as ${status}?`)) return
  if (await toasts.run(() => sales.setStatus(id, status), `Sale marked ${status}`)) load()
}

/** Hosted payment redirects must use HTTPS. */
function follow(r) {
  const url = r?.authorization_url || r?.checkout_url || r?.payment_url || r?.url
  if (url && /^https:\/\//i.test(url)) window.location.assign(url)
}
const forms = computed(() => ({
  pay: { title: 'Take payment', submitLabel: 'Start payment', success: 'Payment started', initial: { currency: currency.value },
    fields: [
      { key: 'provider', label: 'Pay with', type: 'select', required: true, default: 'paystack', options: [{ value: 'paystack', label: 'Paystack' }, { value: 'stripe', label: 'Stripe' }, ...(auth.isStaff ? [{ value: 'manual', label: 'Record manually' }] : [])] },
      { key: 'currency', label: 'Currency', required: true },
    ],
    save: async (m) => follow(await payments.initiate(clean({ sale_id: id, ...m, customer_email: sale.value?.customer?.email || auth.user?.email, idempotency_key: `${id}:${m.provider}:${paid.value.length}` }))) },
  delivery: { title: 'Update delivery', success: 'Delivery updated', initial: delivery.value || {},
    fields: [
      { key: 'status', label: 'Delivery status', type: 'select', empty: 'Leave unchanged', options: options(DELIVERY_STATUS) },
      { key: 'carrier', label: 'Carrier' },
      { key: 'tracking_number', label: 'Tracking number', wide: true },
      ...deliveryFields.map((f) => ({ ...f, required: false })),
    ],
    save: (m) => sales.updateDelivery(id, clean(m)) },
  notify: { title: 'Message the customer', submitLabel: 'Send', success: 'Message sent',
    initial: { title: `Your order ${receiptOf(sale.value)}` },
    fields: [
      { key: 'title', label: 'Subject', required: true, wide: true },
      { key: 'message', label: 'Message', type: 'textarea', required: true },
      { key: 'channel', label: 'Send by', type: 'select', required: true, default: 'in_app', options: options(['in_app', 'email', 'both']) },
      { key: 'send_email_to', label: 'Email address', type: 'email', hint: 'Needed when sending by email.' },
    ],
    save: (m) => notifications.send(clean({ ...m, user_id: sale.value.customer_id, notification_type: 'delivery_update', reference_id: id })) },
}))
const print = () => window.print()
</script>

<template>
  <State :loading="!sale" :error="error" :empty="!sale" @retry="load">
    <div class="page-head no-print">
      <h1>Receipt {{ receiptOf(sale) }}</h1>
      <div class="row">
        <button class="btn ghost" @click="print">Print</button>
        <button v-if="sale.status === 'pending'" class="btn" @click="modal = 'pay'">Take payment</button>
      </div>
    </div>
    <div class="split">
      <section class="receipt printable">
        <p class="row between"><span>{{ when(sale.created_at) }}</span><span class="badge" :data-status="sale.status">{{ label(sale.status) }}</span></p>
        <ul class="lines">
          <li v-for="(i, n) in items" :key="i.id || n">
            <span class="grow">{{ i.product_name || i.name || i.product?.name || 'Item' }}<small class="muted">{{ i.quantity }} × {{ money(i.unit_price ?? i.price) }}{{ i.item_type === 'service' ? ' · Service' : '' }}</small></span>
            <strong>{{ money(i.line_total ?? i.total ?? (i.unit_price ?? i.price) * i.quantity) }}</strong>
          </li>
        </ul>
        <dl class="totals">
          <template v-if="sale.subtotal != null"><dt>Subtotal</dt><dd>{{ money(sale.subtotal) }}</dd></template>
          <template v-if="Number(sale.discount_amount)"><dt>Discount</dt><dd>−{{ money(sale.discount_amount) }}</dd></template>
          <template v-if="Number(sale.tax_amount)"><dt>Tax</dt><dd>{{ money(sale.tax_amount) }}</dd></template>
          <dt class="grand">Total</dt><dd class="grand">{{ money(saleTotal(sale)) }}</dd>
          <template v-if="sale.amount_paid != null"><dt>Paid ({{ label(sale.payment_method) }})</dt><dd>{{ money(sale.amount_paid) }}</dd></template>
        </dl>
        <p v-if="sale.notes">{{ sale.notes }}</p>
      </section>
      <div class="stack no-print">
        <section v-if="auth.isStaff" class="panel">
          <h2>Status</h2>
          <div class="row"><button v-for="s in SALE_STATUS" :key="s" class="btn small" :class="{ ghost: sale.status !== s }" :disabled="sale.status === s" @click="setStatus(s)">{{ label(s) }}</button></div>
          <button v-if="sale.customer_id" class="link" @click="modal = 'notify'">Message the customer</button>
        </section>
        <section v-if="delivery || auth.isStaff" class="panel">
          <h2>Delivery</h2>
          <template v-if="delivery">
            <p><span class="badge" :data-status="delivery.status">{{ label(delivery.status) }}</span></p>
            <p>{{ delivery.recipient_name }}, {{ delivery.recipient_phone }}<br />{{ delivery.address_line }}, {{ delivery.city }}, {{ delivery.country }}</p>
            <p v-if="delivery.tracking_number" class="muted">{{ delivery.carrier }} {{ delivery.tracking_number }}</p>
          </template>
          <p v-else class="muted">No delivery on this sale.</p>
          <button v-if="auth.isStaff" class="btn ghost small" @click="modal = 'delivery'">Update delivery</button>
        </section>
        <section class="panel">
          <h2>Payments</h2>
          <p v-if="!paid.length" class="muted">No online or manual payments recorded.</p>
          <ul v-else class="lines">
            <li v-for="p in paid" :key="p.id || p.reference">
              <span class="grow">{{ label(p.provider) }}<small class="muted">{{ p.reference }}</small></span>
              <span class="badge" :data-status="p.status">{{ label(p.status) }}</span>
              <strong>{{ money(p.amount) }}</strong>
            </li>
          </ul>
        </section>
      </div>
    </div>
    <FormModal v-if="modal" :key="modal" v-bind="forms[modal]" @saved="load" @close="modal = ''" />
  </State>
</template>
