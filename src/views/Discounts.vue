<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import State from '../components/State.vue'
import Pager from '../components/Pager.vue'
import FormModal from '../components/FormModal.vue'
import Modal from '../components/Modal.vue'
import { discounts, products, categories } from '../api'
import { useToasts } from '../store'
import { usePaged, rows, options, money, when, label, clean } from '../utils'

const toasts = useToasts()
const filter = reactive({ is_active: '', channel: '' })
const list = usePaged(discounts.list, () => ({ ...filter }))
const editing = ref(null)
const usage = ref(null)
const code = ref('')
const prods = ref([])
const cats = ref([])

const worth = (d) => (d.discount_type === 'percentage' ? `${Number(d.value)}% off` : `${money(d.value)} off`)
// datetime-local inputs work in local time; the API expects ISO timestamps.
const toLocal = (v) => (v ? new Date(new Date(v) - new Date(v).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '')
const toIso = (v) => (v ? new Date(v).toISOString() : null)

const fields = computed(() => [
  { key: 'name', label: 'Name', required: true, wide: true },
  { key: 'code', label: 'Code customers type' },
  { key: 'discount_type', label: 'Type', type: 'select', required: true, default: 'percentage', options: [{ value: 'percentage', label: 'Percentage off' }, { value: 'fixed_amount', label: 'Fixed amount off' }] },
  { key: 'value', label: 'Value', type: 'number', min: 0.01, step: '0.01', required: true },
  { key: 'scope', label: 'Applies to', type: 'select', required: true, default: 'order', options: options(['order', 'product', 'category']) },
  { key: 'product_ids', label: 'Which products', type: 'checks', when: (m) => m.scope === 'product', options: prods.value.map((p) => ({ value: p.id, label: p.name })) },
  { key: 'category_ids', label: 'Which categories', type: 'checks', when: (m) => m.scope === 'category', options: cats.value.map((c) => ({ value: c.id, label: c.name })) },
  { key: 'channel', label: 'Where it works', type: 'select', empty: 'In store and online', options: [{ value: 'pos', label: 'In store only' }, { value: 'ecommerce', label: 'Online only' }] },
  { key: 'min_order_amount', label: 'Minimum order', type: 'number', min: 0, step: '0.01' },
  { key: 'max_discount_amount', label: 'Largest saving', type: 'number', min: 0.01, step: '0.01' },
  { key: 'starts_at', label: 'Starts', type: 'datetime-local' },
  { key: 'ends_at', label: 'Ends', type: 'datetime-local' },
  { key: 'usage_limit', label: 'Total uses allowed', type: 'number', min: 1, step: 1 },
  { key: 'description', label: 'Description', type: 'textarea' },
  { key: 'is_active', label: 'Active', type: 'checkbox', default: true },
])

async function save(m) {
  const body = { ...m, starts_at: toIso(m.starts_at), ends_at: toIso(m.ends_at) }
  for (const k of ['code', 'description', 'channel', 'max_discount_amount', 'usage_limit']) if (body[k] === '') body[k] = null
  if (body.min_order_amount === '') body.min_order_amount = 0
  if (body.scope !== 'product') body.product_ids = []
  if (body.scope !== 'category') body.category_ids = []
  return editing.value.id ? discounts.update(editing.value.id, body) : discounts.create(clean(body))
}
function prepare(d) {
  editing.value = { ...d, starts_at: toLocal(d.starts_at), ends_at: toLocal(d.ends_at),
    product_ids: d.product_ids || d.products?.map((p) => p.id) || [], category_ids: d.category_ids || d.categories?.map((c) => c.id) || [] }
}
const edit = (d) => toasts.run(async () => prepare(await discounts.get(d.id)))
const find = () => code.value.trim() && toasts.run(async () => prepare(await discounts.byCode(code.value.trim())))
async function remove(d) {
  if (confirm(`Delete the discount "${d.name}"?`) && await toasts.run(() => discounts.remove(d.id), 'Discount deleted')) list.load()
}
const showUsage = (d) => toasts.run(async () => { usage.value = { d, items: rows(await discounts.usages(d.id, { page_size: 50 })) } })

onMounted(async () => {
  try { prods.value = rows(await products.list({ page_size: 100 })); cats.value = rows(await categories.list({ page_size: 100 })) } catch { /* pickers stay empty */ }
})
</script>

<template>
  <div class="page-head"><h1>Discounts</h1><button class="btn" @click="editing = {}">New discount</button></div>
  <div class="toolbar">
    <input v-model="list.search.value" type="search" class="grow" placeholder="Search discounts" aria-label="Search discounts" />
    <select v-model="filter.channel" aria-label="Channel"><option value="">All channels</option><option value="pos">In store</option><option value="ecommerce">Online</option></select>
    <select v-model="filter.is_active" aria-label="Status"><option value="">Any status</option><option :value="true">Active</option><option :value="false">Paused</option></select>
    <form class="row" @submit.prevent="find"><input v-model="code" placeholder="Open by code" aria-label="Open by code" /><button class="btn ghost">Open</button></form>
  </div>
  <State :loading="list.loading.value" :error="list.error.value" :empty="!list.items.value.length" empty-text="No discounts yet." @retry="list.load">
    <ul class="lines panel">
      <li v-for="d in list.items.value" :key="d.id">
        <span class="grow"><strong>{{ d.name }}</strong><small class="muted">{{ d.code ? `Code ${d.code}` : 'No code' }}<template v-if="d.ends_at">, ends {{ when(d.ends_at) }}</template></small></span>
        <strong>{{ worth(d) }}</strong>
        <span class="badge" :data-status="d.is_active ? 'completed' : 'cancelled'">{{ d.is_active ? 'Active' : 'Paused' }}</span>
        <button class="btn ghost small" @click="showUsage(d)">Uses</button>
        <button class="btn ghost small" @click="edit(d)">Edit</button>
        <button class="btn ghost small danger" @click="remove(d)">Delete</button>
      </li>
    </ul>
  </State>
  <Pager :list="list" />
  <FormModal v-if="editing" :title="editing.id ? 'Edit discount' : 'New discount'" :fields="fields" :initial="editing" :save="save" success="Discount saved" @saved="list.load()" @close="editing = null" />
  <Modal v-if="usage" :title="`Uses of ${usage.d.name}`" @close="usage = null">
    <p v-if="!usage.items.length" class="muted">Not used yet.</p>
    <ul v-else class="lines">
      <li v-for="(u, i) in usage.items" :key="u.id || i">
        <router-link v-if="u.sale_id" :to="`/sales/${u.sale_id}`" class="grow">{{ when(u.created_at || u.used_at) }}</router-link>
        <span v-else class="grow">{{ label('used') }} {{ when(u.created_at || u.used_at) }}</span>
        <strong>{{ money(u.discount_amount ?? u.amount) }}</strong>
      </li>
    </ul>
  </Modal>
</template>
