<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import State from '../components/State.vue'
import Pager from '../components/Pager.vue'
import FormModal from '../components/FormModal.vue'
import Modal from '../components/Modal.vue'
import { products, categories } from '../api'
import { useToasts } from '../store'
import { usePaged, rows, money, when, label, clean, stockOf, priceOf, imageOf } from '../utils'

const route = useRoute()
const toasts = useToasts()
const cats = ref([])
const filter = reactive({ category_id: '', is_active: '', low_stock_only: route.query.low ? true : false })
const list = usePaged(products.list, () => ({ ...filter, low_stock_only: filter.low_stock_only || '' }))
const catName = (id) => cats.value.find((c) => c.id === id)?.name || '—'

const editing = ref(null) // {} for new, product for edit
const draftProductId = ref(null)
const selected = ref(null)
const tab = ref('details')
const history = reactive({ items: [], page: 1, pages: 1, loading: false, error: '' })
const action = ref('')

const fields = computed(() => [
  { key: 'name', label: 'Product name', required: true, wide: true },
  { key: 'sku', label: 'SKU' },
  { key: 'barcode', label: 'Barcode' },
  { key: 'category_id', label: 'Category', type: 'select', required: true, options: cats.value.map((c) => ({ value: c.id, label: c.name })), hint: cats.value.length ? '' : 'Create a category first.' },
  { key: 'reorder_level', label: 'Warn me when stock falls to', type: 'number', min: 0, step: 1 },
  { key: 'cost_price', label: 'Cost price', type: 'number', min: 0, step: '0.01', required: true },
  { key: 'selling_price', label: 'Selling price', type: 'number', min: 0, step: '0.01', required: true },
  ...(editing.value?.id ? [] : [{ key: 'quantity', label: 'Opening stock', type: 'number', min: 0, step: 1 }]),
  { key: 'description', label: 'Description', type: 'textarea' },
  { key: 'is_active', label: 'Available for sale', type: 'checkbox', default: true },
  { key: 'image_file', label: editing.value?.id ? 'Replace product image' : 'Product image', type: 'file', accept: 'image/*', wide: true, hint: editing.value?.id && imageOf(editing.value) ? 'Choose an image to replace the current photo.' : 'Add a product photo (optional).' },
])

async function save(m) {
  const { image_file, ...values } = m
  let result
  if (editing.value.id) {
    // PATCH: send null for cleared optional fields so they are really cleared.
    const body = { ...values, barcode: values.barcode || null, description: values.description || null, reorder_level: Number(values.reorder_level || 0) }
    result = await products.update(editing.value.id, body)
  } else if (draftProductId.value) {
    const body = { ...values }
    delete body.quantity
    result = await products.update(draftProductId.value, body)
  } else {
    result = await products.create(clean(values))
    draftProductId.value = result?.id || result?.product?.id || null
  }
  const productId = result?.id || result?.product?.id || editing.value.id || draftProductId.value
  if (image_file) {
    if (!productId) throw new Error('The product was saved, but the server did not return its ID for the image upload.')
    await products.uploadImage(productId, image_file)
  }
  return result
}
async function open(id) {
  try {
    selected.value = await products.get(id)
    tab.value = 'details'
  } catch (e) { toasts.push(e.message, 'error') }
}
async function editProduct(id) {
  try {
    selected.value = null
    draftProductId.value = null
    editing.value = await products.get(id)
  } catch (e) { toasts.push(e.message, 'error') }
}
function closeProductForm() {
  if (draftProductId.value) list.load()
  draftProductId.value = null
  editing.value = null
}
async function loadHistory() {
  if (tab.value === 'details' || !selected.value) return
  history.loading = true
  history.error = ''
  try {
    const fn = tab.value === 'movements' ? products.transactions : products.audits
    const r = await fn(selected.value.id, { page: history.page, page_size: 10 })
    history.items = rows(r)
    history.pages = r?.pages || 1
  } catch (e) { history.error = e.message; history.items = [] } finally { history.loading = false }
}
watch(tab, () => { history.page = 1; history.items = []; loadHistory() })
async function changed() {
  list.load()
  if (selected.value) { await open(selected.value.id); loadHistory() }
}
async function upload(e) {
  const file = e.target.files[0]
  if (file && await toasts.run(() => products.uploadImage(selected.value.id, file), 'Photo updated')) changed()
  e.target.value = ''
}
async function removeProduct(product) {
  if (!confirm(`Delete "${product.name}"? This cannot be undone.`)) return
  if (await toasts.run(() => products.remove(product.id), 'Product deleted')) {
    if (selected.value?.id === product.id) selected.value = null
    list.load()
  }
}
const remove = () => selected.value && removeProduct(selected.value)
const stockForms = computed(() => ({
  receive: { title: 'Add or remove stock', success: 'Stock updated', fields: [
    { key: 'transaction_type', label: 'What happened?', type: 'select', required: true, default: 'addition', options: [{ value: 'addition', label: 'Stock arrived' }, { value: 'removal', label: 'Damaged, lost or removed' }, { value: 'return', label: 'Customer return' }, { value: 'adjustment', label: 'Correction' }, { value: 'sale', label: 'Sold outside the system' }] },
    { key: 'quantity', label: 'How many units', type: 'number', min: 1, step: 1, required: true },
  ], save: (m) => m.transaction_type === 'addition' && (selected.value.barcode || selected.value.sku)
    ? products.receiveStock(selected.value.barcode || selected.value.sku, m.quantity)
    : products.addTransaction({ ...m, product_id: selected.value.id }) },
  count: { title: 'Record a stock count', success: 'Count recorded', fields: [
    { key: 'audited_quantity', label: 'Units you counted', type: 'number', min: 0, step: 1, required: true, hint: `The system shows ${stockOf(selected.value)}.` },
    { key: 'audit_date', label: 'Date of count', type: 'date' },
  ], save: (m) => products.addAudit(clean({ ...m, product_id: selected.value.id })) },
}))
const hidden = ['id', 'product_id', 'updated_at']
const cells = (row) => Object.entries(row).filter(([k, v]) => !hidden.includes(k) && !k.endsWith('_id') && v !== null && typeof v !== 'object')
const show = (k, v) => (k.endsWith('_at') ? when(v) : k.endsWith('type') ? label(v) : v)

onMounted(async () => {
  try { cats.value = rows(await categories.list({ page_size: 100 })) } catch (e) { toasts.push(e.message, 'error') }
  if (route.query.open) open(route.query.open)
})
</script>

<template>
  <div class="page-head"><h1>Products</h1><button class="btn" @click="editing = {}">Add product</button></div>
  <div class="toolbar">
    <input v-model="list.search.value" type="search" class="grow" placeholder="Search products" aria-label="Search products" />
    <select v-model="filter.category_id" aria-label="Category"><option value="">All categories</option><option v-for="c in cats" :key="c.id" :value="c.id">{{ c.name }}</option></select>
    <select v-model="filter.is_active" aria-label="Status"><option value="">Any status</option><option :value="true">On sale</option><option :value="false">Hidden</option></select>
    <label class="check"><input v-model="filter.low_stock_only" type="checkbox" /> Running low only</label>
  </div>
  <State :loading="list.loading.value" :error="list.error.value" :empty="!list.items.value.length" empty-text="No products found." @retry="list.load">
    <div class="table-wrap">
      <table>
        <thead><tr><th>Photo</th><th>Product</th><th>SKU</th><th>Category</th><th class="num">Price</th><th class="num">Stock</th><th>Actions</th></tr></thead>
        <tbody>
          <tr v-for="p in list.items.value" :key="p.id">
            <td>
              <span class="admin-image-thumb">
                <img v-if="imageOf(p)" :src="imageOf(p)" alt="" loading="lazy" />
                <span v-else aria-hidden="true">{{ p.name?.slice(0, 1) || '•' }}</span>
              </span>
            </td>
            <td><button class="link" @click="open(p.id)">{{ p.name }}</button> <span v-if="p.is_active === false" class="badge">Hidden</span></td>
            <td>{{ p.sku }}</td>
            <td>{{ p.category?.name || catName(p.category_id) }}</td>
            <td class="num">{{ money(priceOf(p)) }}</td>
            <td class="num" :class="{ warn: stockOf(p) <= (p.reorder_level || 0) }">{{ stockOf(p) }}</td>
            <td>
              <div class="row product-row-actions">
                <button class="btn ghost small" @click="open(p.id)">View</button>
                <button class="btn ghost small" @click="editProduct(p.id)">Edit</button>
                <button class="btn ghost small danger" @click="removeProduct(p)">Delete</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </State>
  <Pager :list="list" />

  <Modal v-if="selected" :title="selected.name" wide @close="selected = null">
    <div class="tabs">
      <button v-for="[k, t] in [['details', 'Details'], ['movements', 'Stock history'], ['counts', 'Stock counts']]" :key="k" :class="{ on: tab === k }" @click="tab = k">{{ t }}</button>
    </div>
    <template v-if="tab === 'details'">
      <div class="detail">
        <label class="thumb upload">
          <img v-if="imageOf(selected)" :src="imageOf(selected)" alt="" />
          <span v-else>Add photo</span>
          <input type="file" accept="image/*" aria-label="Upload product photo" @change="upload" />
        </label>
        <dl class="facts">
          <dt>In stock</dt><dd>{{ stockOf(selected) }}</dd>
          <dt>Selling price</dt><dd>{{ money(priceOf(selected)) }}</dd>
          <dt>Cost price</dt><dd>{{ money(selected.cost_price) }}</dd>
          <dt>SKU</dt><dd>{{ selected.sku }}</dd>
          <dt>Barcode</dt><dd>{{ selected.barcode || '—' }}</dd>
          <dt>Category</dt><dd>{{ selected.category?.name || catName(selected.category_id) }}</dd>
        </dl>
      </div>
      <p>{{ selected.description }}</p>
    </template>
    <template v-else>
      <State :loading="history.loading" :error="history.error" :empty="!history.items.length" empty-text="No records yet." @retry="loadHistory">
        <ul class="lines">
          <li v-for="(r, i) in history.items" :key="r.id || i" class="wrap">
            <span v-for="[k, v] in cells(r)" :key="k"><small class="muted">{{ label(k) }}</small>{{ show(k, v) }}</span>
          </li>
        </ul>
      </State>
      <nav v-if="history.pages > 1" class="pager">
        <button class="btn ghost small" :disabled="history.page <= 1" @click="history.page--; loadHistory()">Newer</button>
        <button class="btn ghost small" :disabled="history.page >= history.pages" @click="history.page++; loadHistory()">Older</button>
      </nav>
    </template>
    <footer>
      <button class="btn ghost danger" @click="remove">Delete</button>
      <button class="btn ghost" @click="editing = selected">Edit details</button>
      <button class="btn ghost" @click="action = 'count'">Record count</button>
      <button class="btn" @click="action = 'receive'">Add or remove stock</button>
    </footer>
    <FormModal v-if="action" :key="action" v-bind="stockForms[action]" @saved="changed" @close="action = ''" />
  </Modal>
  <FormModal v-if="editing?.id" title="Edit product" :fields="fields" :initial="editing" :save="save" success="Product saved" @saved="changed" @close="editing = null" />
  <FormModal v-if="editing && !editing.id" title="Add product" submit-label="Add product" :fields="fields" :save="save" success="Product added" @saved="changed" @close="closeProductForm" />
</template>
