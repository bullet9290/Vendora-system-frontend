<script setup>
import { computed, onMounted, reactive, ref, watch, nextTick } from 'vue'
import ProductTile from '../components/ProductTile.vue'
import State from '../components/State.vue'
import Pager from '../components/Pager.vue'
import FormModal from '../components/FormModal.vue'
import Modal from '../components/Modal.vue'
import Fields from '../components/Fields.vue'
import { products, services, categories, sales, discounts, users } from '../api'
import { storage, tokens, tenantContext } from '../api/client'
import { useAuth, useToasts } from '../store'
import { usePaged, rows, money, round, priceOf, stockOf, label, when, clean, saleTotal, receiptOf, deliveryFields, PAY_METHODS, localDateKey, summarizeDailyServices } from '../utils'

const auth = useAuth()
const toasts = useToasts()
const category = ref('')
const catalogMode = ref('products')
const cats = ref([])
const tags = ref([])
const list = usePaged(products.list, () => ({ category_id: category.value, is_active: true }), 24)
const serviceList = usePaged(services.list, () => ({ category_id: category.value, is_active: true }), 24)
const activeList = computed(() => (catalogMode.value === 'services' ? serviceList : list))
const catalogSearch = computed({
  get: () => activeList.value.search.value,
  set: (v) => { activeList.value.search.value = v },
})

const saved = (k, fallback) => { try { return JSON.parse(storage.read(k)) ?? fallback } catch { return fallback } }
// The basket survives a page reload; shifts are remembered because the API has no "current shift" lookup.
const stateKey = computed(() => `${tenantContext.requestId || tokens.tenantId || 'shop'}:${auth.user?.id || 'anon'}`)
const basket = ref(saved(`basket:${stateKey.value}`, []))
const shift = ref(saved(`shift:${stateKey.value}`, null))
watch(basket, (v) => storage.write(`basket:${stateKey.value}`, JSON.stringify(v)), { deep: true })
watch(shift, (v) => storage.write(`shift:${stateKey.value}`, v ? JSON.stringify(v) : null))

const blank = () => ({ payment_method: 'cash', amount_paid: '', discount_code: '', tax_amount: '', notes: '', customer_id: '', tag_ids: [], deliver: false })
const form = reactive(blank())
const delivery = reactive(Object.fromEntries(deliveryFields.map((f) => [f.key, ''])))
const discount = reactive({ amount: 0, message: '', ok: false })
const busy = ref(false)
const finished = ref(null)
const pendingSaleAttempt = ref(null)
const shiftModal = ref('')
const report = ref(null)
const serviceReportModal = ref(false)
const serviceReportLoading = ref(false)
const todaySales = ref([])
const todayServicesSummary = computed(() => summarizeDailyServices(todaySales.value, localDateKey()))
async function openServiceReport() {
  serviceReportModal.value = true
  serviceReportLoading.value = true
  try { todaySales.value = rows(await sales.list({ page_size: 100 })) }
  catch { todaySales.value = [] }
  finally { serviceReportLoading.value = false }
}
const tagModal = ref(false)
const scan = ref()
const customerQuery = ref('')
const customers = ref([])
const customer = ref(null)

const subtotal = computed(() => round(basket.value.reduce((n, l) => n + l.price * l.quantity, 0)))
const total = computed(() => round(Math.max(0, subtotal.value - discount.amount) + Number(form.tax_amount || 0)))
const change = computed(() => round(Number(form.amount_paid || 0) - total.value))
const short = computed(() => form.payment_method === 'cash' && form.amount_paid !== '' && change.value < 0)
const quickCash = computed(() => [...new Set([total.value, ...[5, 10, 20, 50, 100].map((n) => Math.ceil(total.value / n) * n)])].filter((v) => v > 0).slice(0, 4))

watch([subtotal, () => form.discount_code], () => { discount.amount = 0; discount.message = ''; discount.ok = false })

function add(p) {
  const line = basket.value.find((l) => l.product_id === p.id && l.item_type !== 'service')
  const stock = stockOf(p)
  if ((line?.quantity || 0) >= stock) return toasts.push(`Only ${stock} of ${p.name} in stock.`, 'error')
  if (line) line.quantity++
  else basket.value.push({ item_type: 'product', product_id: p.id, category_id: p.category_id, name: p.name, price: priceOf(p), quantity: 1, stock })
}
function addService(s) {
  const line = basket.value.find((l) => l.service_id === s.id && l.item_type === 'service')
  if (line) line.quantity++
  else basket.value.push({ item_type: 'service', service_id: s.id, category_id: s.category_id, name: s.name, price: priceOf(s), quantity: 1, stock: null })
}
function setQty(line, q) {
  const n = Math.floor(Number(q))
  if (n < 1) basket.value = basket.value.filter((l) => l !== line)
  else line.quantity = line.stock != null ? Math.min(n, line.stock) : n
}
function reset() {
  basket.value = []
  Object.assign(form, blank())
  for (const k in delivery) delivery[k] = ''
  customer.value = null
  customerQuery.value = ''
  customers.value = []
  pendingSaleAttempt.value = null
}

// A barcode scanner types the code and presses Enter.
async function lookup() {
  const code = list.search.value.trim()
  if (!code) return
  try {
    const r = await products.lookup(code)
    const p = r?.product || r
    if (!p?.id) return
    add(p)
    list.search.value = ''
  } catch (e) {
    if (e.status !== 404) toasts.push(e.message, 'error')
  }
}

async function applyDiscount() {
  if (!form.discount_code || !basket.value.length) return
  try {
    const r = await discounts.validate({
      code: form.discount_code.trim(),
      channel: 'pos',
      subtotal: subtotal.value,
      items: basket.value.map((l) => (l.item_type === 'service'
        ? { service_id: l.service_id, category_id: l.category_id || null, line_total: round(l.price * l.quantity) }
        : { product_id: l.product_id, category_id: l.category_id || null, line_total: round(l.price * l.quantity) })),
    })
    const amount = Number(r?.discount_amount ?? r?.amount ?? 0)
    discount.ok = r?.valid ?? r?.is_valid ?? true
    discount.amount = discount.ok ? Math.min(amount, subtotal.value) : 0
    discount.message = discount.ok ? (amount ? `Saves ${money(discount.amount)}` : 'Code accepted. The saving is applied at checkout.') : r?.message || 'This code cannot be used on this sale.'
  } catch (e) {
    discount.ok = false
    discount.message = e.message
  }
}

async function findCustomers() {
  if (customerQuery.value.trim().length < 2) return (customers.value = [])
  try { customers.value = rows(await users.list({ search: customerQuery.value.trim(), page_size: 5 })) } catch { customers.value = [] }
}
function choose(u) { customer.value = u; form.customer_id = u.id; customers.value = []; customerQuery.value = '' }

async function complete() {
  if (short.value) return
  busy.value = true
  try {
    const paid = form.amount_paid === '' ? total.value : Number(form.amount_paid)
    const changeDue = form.payment_method === 'cash' ? round(paid - total.value) : 0
    const saleBody = clean({
      channel: 'pos',
      cashier_id: auth.user.id,
      customer_id: form.customer_id,
      payment_method: form.payment_method,
      amount_paid: paid,
      tax_amount: Number(form.tax_amount || 0),
      discount_code: discount.ok ? form.discount_code.trim() : '',
      notes: form.notes,
      tag_ids: form.tag_ids,
      items: basket.value.map((l) => (l.item_type === 'service'
        ? { service_id: l.service_id, quantity: l.quantity }
        : { product_id: l.product_id, quantity: l.quantity })),
      delivery: form.deliver ? clean(delivery) : null,
    })
    const fingerprint = JSON.stringify(saleBody)
    if (pendingSaleAttempt.value?.fingerprint !== fingerprint) {
      pendingSaleAttempt.value = { fingerprint, idempotency_key: crypto.randomUUID() }
    }
    const sale = await sales.create({
      ...saleBody,
      idempotency_key: pendingSaleAttempt.value.idempotency_key,
      offline_sync: false,
    })
    finished.value = { sale, change: changeDue, total: saleTotal(sale) ?? total.value }
    reset()
    list.load()
    serviceList.load()
  } catch (e) {
    toasts.push(e.message, 'error')
  } finally {
    busy.value = false
  }
}

async function openShift(m) {
  const r = await sales.openShift(clean({ cashier_id: auth.user.id, opening_float: m.opening_float || 0, notes: m.notes }))
  shift.value = { id: r?.id || r?.shift_id, opened_at: r?.opened_at || new Date().toISOString() }
}
async function closeShift(m) {
  const id = shift.value.id
  const r = await sales.closeShift(id, clean({ closing_cash_counted: m.closing_cash_counted, notes: m.notes }))
  shift.value = null
  try { report.value = await sales.zReport(id) } catch { report.value = r }
}
const viewReport = () => toasts.run(async () => { report.value = await sales.zReport(shift.value.id) })
const reportRows = computed(() => Object.entries(report.value || {}).filter(([, v]) => v === null || typeof v !== 'object'))
const loadTags = async () => { try { tags.value = rows(await sales.tags({ page_size: 100 })) } catch { tags.value = [] } }

onMounted(async () => {
  loadTags()
  try { cats.value = rows(await categories.list({ page_size: 100 })) } catch { cats.value = [] }
  await nextTick()
  scan.value?.focus()
})
</script>

<template>
  <div class="page-head">
    <h1>Sell</h1>
    <div class="row">
      <button class="btn ghost small" @click="openServiceReport">Today's services</button>
      <template v-if="shift">
        <span class="muted">Shift open since {{ when(shift.opened_at) }}</span>
        <button class="btn ghost small" @click="viewReport">Shift report</button>
        <button class="btn ghost small" @click="shiftModal = 'close'">Close shift</button>
      </template>
      <button v-else class="btn ghost small" @click="shiftModal = 'open'">Open shift</button>
    </div>
  </div>

  <div class="pos">
    <section>
      <div class="tabs" style="margin-bottom:.75rem">
        <button :class="{ on: catalogMode === 'products' }" @click="catalogMode = 'products'">Products</button>
        <button :class="{ on: catalogMode === 'services' }" @click="catalogMode = 'services'">Services</button>
      </div>
      <form class="toolbar" @submit.prevent="catalogMode === 'products' && lookup()">
        <input ref="scan" v-model="catalogSearch" type="search" class="grow big-input" :placeholder="catalogMode === 'services' ? 'Search services by name' : 'Search by name, or scan a barcode and press Enter'" aria-label="Search or scan" />
      </form>
      <div class="chips">
        <button :class="{ on: !category }" @click="category = ''">All</button>
        <button v-for="c in cats" :key="c.id" :class="{ on: category === c.id }" @click="category = c.id">{{ c.name }}</button>
      </div>
      <template v-if="catalogMode === 'products'">
        <State :loading="list.loading.value" :error="list.error.value" :empty="!list.items.value.length" empty-text="No products match. Try another name or category." @retry="list.load">
          <div class="grid"><ProductTile v-for="p in list.items.value" :key="p.id" :product="p" action="Add to sale" @pick="add" /></div>
        </State>
        <Pager :list="list" />
      </template>
      <template v-else>
        <State :loading="serviceList.loading.value" :error="serviceList.error.value" :empty="!serviceList.items.value.length" empty-text="No services match. Try another name or category." @retry="serviceList.load">
          <div class="grid">
            <button v-for="s in serviceList.items.value" :key="s.id" class="tile" @click="addService(s)">
              <span class="thumb"><span aria-hidden="true">{{ s.name?.slice(0, 2) }}</span></span>
              <span class="tile-name">{{ s.name }}</span>
              <strong>{{ money(priceOf(s)) }}</strong>
              <small>{{ s.duration_minutes ? `${s.duration_minutes} min` : 'Service' }}</small>
              <span class="tile-action">Add to sale</span>
            </button>
          </div>
        </State>
        <Pager :list="serviceList" />
      </template>
    </section>

    <aside id="receipt" class="till" aria-label="Current sale">
    <div class="receipt">
      <div class="row between"><h2>Current sale</h2><button v-if="basket.length" class="link" @click="reset">Clear</button></div>
      <p v-if="!basket.length" class="muted empty-receipt">Tap a product or scan a barcode to begin.</p>
      <form v-else @submit.prevent="complete">
        <ul class="lines">
          <li v-for="l in basket" :key="`${l.item_type || 'product'}:${l.service_id || l.product_id}`">
            <span class="grow">{{ l.name }}<small class="muted">{{ money(l.price) }} each{{ l.item_type === 'service' ? ' · Service' : '' }}</small></span>
            <span class="stepper">
              <button type="button" :aria-label="`One fewer ${l.name}`" @click="setQty(l, l.quantity - 1)">−</button>
              <input :value="l.quantity" type="number" min="0" :aria-label="`Quantity of ${l.name}`" @change="setQty(l, $event.target.value)" />
              <button type="button" :aria-label="`One more ${l.name}`" :disabled="l.stock != null && l.quantity >= l.stock" @click="setQty(l, l.quantity + 1)">+</button>
            </span>
            <strong>{{ money(l.price * l.quantity) }}</strong>
          </li>
        </ul>

        <div class="row">
          <input v-model="form.discount_code" class="grow" placeholder="Discount code" aria-label="Discount code" @keydown.enter.prevent="applyDiscount" />
          <button type="button" class="btn ghost small" @click="applyDiscount">Apply</button>
        </div>
        <small v-if="discount.message" :class="discount.ok ? 'good' : 'error-text'">{{ discount.message }}</small>

        <dl class="totals">
          <dt>Subtotal</dt><dd>{{ money(subtotal) }}</dd>
          <template v-if="discount.amount"><dt>Discount</dt><dd>−{{ money(discount.amount) }}</dd></template>
          <dt>Tax</dt><dd><input v-model="form.tax_amount" type="number" min="0" step="0.01" placeholder="0.00" aria-label="Tax amount" /></dd>
          <dt class="grand">Total</dt><dd class="grand">{{ money(total) }}</dd>
        </dl>

        <div class="segmented" role="radiogroup" aria-label="Payment method">
          <label v-for="m in PAY_METHODS" :key="m" :class="{ on: form.payment_method === m }"><input v-model="form.payment_method" type="radio" :value="m" />{{ label(m) }}</label>
        </div>
        <template v-if="form.payment_method === 'cash'">
          <label class="field">Cash received
            <input v-model="form.amount_paid" type="number" min="0" step="0.01" :placeholder="total.toFixed(2)" />
          </label>
          <div class="chips">
            <button v-for="v in quickCash" :key="v" type="button" @click="form.amount_paid = v">{{ money(v) }}</button>
          </div>
          <p v-if="form.amount_paid !== ''" class="change" :class="{ short }">{{ short ? `${money(-change)} still to pay` : `Change ${money(change)}` }}</p>
        </template>

        <details>
          <summary>Customer, delivery, tags and notes</summary>
          <p v-if="customer" class="row between"><span>{{ customer.first_name }} {{ customer.last_name }}</span><button type="button" class="link" @click="customer = null; form.customer_id = ''">Remove</button></p>
          <div v-else class="field">
            <input v-model="customerQuery" placeholder="Find customer by name or email" aria-label="Find customer" @input="findCustomers" @keydown.enter.prevent />
            <button v-for="u in customers" :key="u.id" type="button" class="suggestion" @click="choose(u)">{{ u.first_name }} {{ u.last_name }}, {{ u.email }}</button>
          </div>
          <div v-if="tags.length" class="check-grid">
            <label v-for="t in tags" :key="t.id" class="check"><input v-model="form.tag_ids" type="checkbox" :value="t.id" /> {{ t.name }}</label>
          </div>
          <button type="button" class="link" @click="tagModal = true">New tag</button>
          <label class="field">Notes<textarea v-model="form.notes" rows="2" /></label>
          <label class="check"><input v-model="form.deliver" type="checkbox" /> Deliver this order</label>
          <Fields v-if="form.deliver" :fields="deliveryFields" :model="delivery" />
        </details>

        <button class="btn big full pay-button" :disabled="busy || short">{{ busy ? 'Saving sale…' : form.payment_method === 'cash' && change > 0 ? `Complete sale, give ${money(change)} change` : `Complete sale, ${money(total)}` }}</button>
      </form>
    </div>
    </aside>
  </div>
  <a v-if="basket.length" href="#receipt" class="mobile-bar">View sale ({{ basket.length }}) <strong>{{ money(total) }}</strong></a>

  <Modal v-if="finished" title="Sale complete" @close="finished = null">
    <div class="done">
      <p class="done-total">{{ money(finished.total) }}</p>
      <p v-if="finished.change > 0" class="change">Give {{ money(finished.change) }} change</p>
      <p v-if="receiptOf(finished.sale)" class="muted">Receipt {{ receiptOf(finished.sale) }}</p>
    </div>
    <footer>
      <router-link v-if="finished.sale?.id" class="btn ghost" :to="`/sales/${finished.sale.id}`">View receipt</router-link>
      <button class="btn" autofocus @click="finished = null">Next sale</button>
    </footer>
  </Modal>
  <FormModal v-if="shiftModal === 'open'" title="Open shift" submit-label="Open shift" success="Shift opened" :save="openShift" @close="shiftModal = ''"
    :fields="[{ key: 'opening_float', label: 'Cash in the drawer now', type: 'number', min: 0, step: '0.01', required: true }, { key: 'notes', label: 'Notes', type: 'textarea' }]" />
  <FormModal v-if="shiftModal === 'close'" title="Close shift" submit-label="Close shift" success="Shift closed" :save="closeShift" @close="shiftModal = ''"
    :fields="[{ key: 'closing_cash_counted', label: 'Cash counted in the drawer', type: 'number', min: 0, step: '0.01', required: true }, { key: 'notes', label: 'Notes', type: 'textarea' }]" />
  <FormModal v-if="tagModal" title="New sale tag" success="Tag created" :save="(m) => sales.createTag(clean(m))" @saved="loadTags" @close="tagModal = false"
    :fields="[{ key: 'name', label: 'Name', required: true, wide: true }, { key: 'description', label: 'Description', type: 'textarea' }]" />
  <Modal v-if="report" title="Shift report" @close="report = null">
    <dl class="facts"><template v-for="[k, v] in reportRows" :key="k"><dt>{{ label(k) }}</dt><dd>{{ v ?? '—' }}</dd></template></dl>
  </Modal>
  <Modal v-if="serviceReportModal" title="Today's services" @close="serviceReportModal = false">
    <p v-if="serviceReportLoading" class="muted">Loading today's service sales…</p>
    <template v-else>
      <dl class="facts" style="margin-bottom:1rem">
        <dt>Services made today</dt><dd>{{ todayServicesSummary.totalCount }}</dd>
        <dt>Total money gained</dt><dd><strong>{{ money(todayServicesSummary.totalRevenue) }}</strong></dd>
      </dl>
      <ul v-if="todayServicesSummary.services.length" class="lines">
        <li v-for="item in todayServicesSummary.services" :key="item.id">
          <span class="grow"><strong>{{ item.name }}</strong><small class="muted">{{ item.quantity }} performed</small></span>
          <strong>{{ money(item.revenue) }}</strong>
        </li>
      </ul>
      <p v-else class="muted">No services sold today yet.</p>
    </template>
  </Modal>
</template>
