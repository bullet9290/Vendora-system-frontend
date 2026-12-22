import { ref, watch, onMounted } from 'vue'

export const currency = ref(import.meta.env.VITE_CURRENCY || 'GHS')
export const setCurrency = (value) => {
  if (typeof value === 'string' && /^[A-Z]{3}$/.test(value)) currency.value = value
}
export const shopName = import.meta.env.VITE_SHOP_NAME || 'Counter'
export const money = (v) => {
  if (v === undefined || v === null || v === '') return '—'
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency.value }).format(Number(v)) } catch { return `${currency.value} ${Number(v).toFixed(2)}` }
}
export const round = (n) => Math.round((n + Number.EPSILON) * 100) / 100
export const when = (v) => (v ? new Date(v).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—')
export const label = (s) => String(s ?? '').replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase())
export const options = (list) => list.map((v) => ({ value: v, label: label(v) }))

export const SALE_STATUS = ['pending', 'completed', 'cancelled', 'refunded']
export const DELIVERY_STATUS = ['pending', 'packed', 'shipped', 'in_transit', 'delivered', 'failed', 'returned']
export const PAY_METHODS = ['cash', 'mobile_money', 'card', 'bank_transfer']

/** Lists may arrive as an array or a paginated object. */
export const rows = (r) => (Array.isArray(r) ? r : r?.items || r?.results || [])
export const stockOf = (p) => p?.quantity ?? p?.stock_quantity ?? p?.stock ?? 0
export const priceOf = (p) => Number(p?.selling_price ?? p?.unit_price ?? p?.price ?? 0)
const apiBase = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
export const imageOf = (p) => {
  const image = p?.image_thumbnail || p?.thumbnail_url || p?.image_url || p?.image || p?.avatar_thumbnail || p?.avatar_url || null
  if (typeof image !== 'string' || !/^\/?media\//i.test(image)) return image
  return `${apiBase}/${image.replace(/^\/+/, '')}`
}
export const saleTotal = (s) => s?.total_amount ?? s?.total ?? s?.grand_total
export const receiptOf = (s) => s?.receipt_number || s?.id?.slice(0, 8)

/** Drop empty strings so optional fields are omitted from request bodies. */
export const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && v !== null))

export const deliveryFields = [
  { key: 'recipient_name', label: 'Recipient name', required: true },
  { key: 'recipient_phone', label: 'Phone', type: 'tel', required: true },
  { key: 'address_line', label: 'Street address', required: true, wide: true },
  { key: 'city', label: 'City', required: true },
  { key: 'state', label: 'Region or state' },
  { key: 'country', label: 'Country', required: true },
  { key: 'postal_code', label: 'Postal code' },
  { key: 'delivery_notes', label: 'Delivery notes', type: 'textarea' },
]

/** Paginated, searchable list state shared by every table screen. */
export function usePaged(fetcher, filters = () => ({}), pageSize = 20) {
  const items = ref([])
  const page = ref(1)
  const pages = ref(1)
  const total = ref(0)
  const loading = ref(true)
  const error = ref('')
  const search = ref('')
  let ticket = 0
  let timer

  async function load() {
    const mine = ++ticket
    loading.value = true
    error.value = ''
    try {
      const r = await fetcher(clean({ search: search.value.trim(), page: page.value, page_size: pageSize, ...filters() }))
      if (mine !== ticket) return
      items.value = rows(r)
      total.value = r?.total ?? items.value.length
      pages.value = r?.pages || 1
      if (page.value > pages.value) { page.value = pages.value; return load() }
    } catch (e) {
      if (mine === ticket) { error.value = e.message; items.value = [] }
    } finally {
      if (mine === ticket) loading.value = false
    }
  }
  const restart = () => { if (page.value === 1) load(); else page.value = 1 }
  watch(page, load)
  watch(search, () => { clearTimeout(timer); timer = setTimeout(restart, 300) })
  watch(() => JSON.stringify(filters()), restart)
  onMounted(load)
  return { items, page, pages, total, loading, error, search, load }
}
