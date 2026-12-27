<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import State from '../components/State.vue'
import Pager from '../components/Pager.vue'
import FormModal from '../components/FormModal.vue'
import { services, categories, sales } from '../api'
import { useToasts } from '../store'
import { usePaged, rows, money, clean, localDateKey, summarizeDailyServices } from '../utils'

const toasts = useToasts()
const cats = ref([])
const filter = reactive({ category_id: '', is_active: '' })
const list = usePaged(services.list, () => ({ ...filter }))
const editing = ref(null)
const reportDate = ref(localDateKey())
const dailySales = ref([])
const reportLoading = ref(false)
const dailySummary = computed(() => summarizeDailyServices(dailySales.value, reportDate.value))

async function loadDailyReport() {
  reportLoading.value = true
  try {
    dailySales.value = rows(await sales.list({ page_size: 100 }))
  } catch { dailySales.value = [] }
  finally { reportLoading.value = false }
}
watch(reportDate, loadDailyReport)

const catName = (s) => s.category?.name || cats.value.find((c) => c.id === s.category_id)?.name || '—'

const fields = computed(() => [
  { key: 'name', label: 'Service name', required: true, wide: true },
  { key: 'price', label: 'Price', type: 'number', min: 0, step: '0.01', required: true },
  { key: 'duration_minutes', label: 'Duration (minutes)', type: 'number', min: 1, step: 1, hint: 'Optional session or service length.' },
  { key: 'category_id', label: 'Category', type: 'select', empty: 'No category', options: cats.value.map((c) => ({ value: c.id, label: c.name })) },
  { key: 'description', label: 'Description', type: 'textarea' },
  { key: 'is_active', label: 'Available for sale', type: 'checkbox', default: true },
])

async function save(m) {
  const body = {
    name: m.name,
    price: Number(m.price),
    duration_minutes: m.duration_minutes === '' || m.duration_minutes == null ? null : Number(m.duration_minutes),
    category_id: m.category_id || null,
    description: m.description || null,
    is_active: m.is_active ?? true,
  }
  return editing.value.id
    ? services.update(editing.value.id, body)
    : services.create(clean(body))
}

async function editService(s) {
  try {
    editing.value = await services.get(s.id)
  } catch (e) { toasts.push(e.message, 'error') }
}

async function removeService(s) {
  if (!confirm(`Delete "${s.name}"? This cannot be undone.`)) return
  if (await toasts.run(() => services.remove(s.id), 'Service deleted')) list.load()
}

onMounted(async () => {
  loadDailyReport()
  try { cats.value = rows(await categories.list({ page_size: 100 })) } catch { cats.value = [] }
})
</script>

<template>
  <div class="page-head">
    <div><h1>Services</h1><p class="muted">Manage bookable and billable services for your shop.</p></div>
    <button class="btn" @click="editing = {}">Add service</button>
  </div>
  <section class="panel" style="margin-bottom:1rem">
    <div class="row between" style="margin-bottom:.75rem">
      <div>
        <strong>Daily service performance</strong>
        <small class="muted" style="display:block">Services performed and total money gained</small>
      </div>
      <div class="row">
        <input v-model="reportDate" type="date" aria-label="Report date" />
        <button class="btn ghost small" type="button" :disabled="reportLoading" @click="loadDailyReport">{{ reportLoading ? 'Refreshing…' : 'Refresh' }}</button>
      </div>
    </div>
    <div class="row" style="gap:2rem;margin-bottom:.75rem">
      <div><small class="muted">Services made</small><div style="font-size:1.35rem;font-weight:700">{{ dailySummary.totalCount }}</div></div>
      <div><small class="muted">Total money gained</small><div style="font-size:1.35rem;font-weight:700">{{ money(dailySummary.totalRevenue) }}</div></div>
    </div>
    <ul v-if="dailySummary.services.length" class="lines">
      <li v-for="item in dailySummary.services" :key="item.id">
        <span class="grow"><strong>{{ item.name }}</strong><small class="muted">{{ item.quantity }} performed</small></span>
        <strong>{{ money(item.revenue) }}</strong>
      </li>
    </ul>
    <p v-else class="muted" style="margin:0">No services recorded on {{ reportDate }}.</p>
  </section>
  <div class="toolbar">
    <input v-model="list.search.value" type="search" class="grow" placeholder="Search services" aria-label="Search services" />
    <select v-model="filter.category_id" aria-label="Category">
      <option value="">All categories</option>
      <option v-for="c in cats" :key="c.id" :value="c.id">{{ c.name }}</option>
    </select>
    <select v-model="filter.is_active" aria-label="Status">
      <option value="">All statuses</option>
      <option :value="true">Active</option>
      <option :value="false">Inactive</option>
    </select>
  </div>
  <State :loading="list.loading.value" :error="list.error.value" :empty="!list.items.value.length" empty-text="No services yet." @retry="list.load">
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>Service</th><th>Category</th><th class="num">Price</th><th class="num">Duration</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          <tr v-for="s in list.items.value" :key="s.id">
            <td><strong>{{ s.name }}</strong><small v-if="s.description" class="muted" style="display:block">{{ s.description }}</small></td>
            <td>{{ catName(s) }}</td>
            <td class="num">{{ money(s.price) }}</td>
            <td class="num">{{ s.duration_minutes ? `${s.duration_minutes} min` : '—' }}</td>
            <td><span class="badge" :data-status="s.is_active ? 'completed' : 'cancelled'">{{ s.is_active ? 'Active' : 'Inactive' }}</span></td>
            <td class="num">
              <button class="btn ghost small" @click="editService(s)">Edit</button>
              <button class="btn ghost small danger" @click="removeService(s)">Delete</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </State>
  <Pager :list="list" />
  <FormModal v-if="editing" :title="editing.id ? 'Edit service' : 'Add service'" :fields="fields" :initial="editing" :save="save" success="Service saved" @saved="list.load()" @close="editing = null" />
</template>
