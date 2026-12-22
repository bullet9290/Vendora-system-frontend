<script setup>
import { computed, onMounted, reactive } from 'vue'
import { products, sales } from '../api'
import { useAuth } from '../store'
import { rows, currency, money, when, saleTotal, receiptOf, stockOf, label } from '../utils'

const auth = useAuth()
const panel = () => reactive({ items: [], total: null, error: '', loading: true })
const recent = panel()
const low = panel()
const pending = panel()
const analytics = reactive({ data: null, error: '', loading: true, period: 30 })
const periods = [7, 30, 90]
let analyticsRequest = 0

function numeric(value) {
  const result = Number(value ?? 0)
  return Number.isFinite(result) ? result : 0
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function dateRange(days) {
  const end = new Date()
  end.setHours(12, 0, 0, 0)
  const start = new Date(end)
  start.setDate(start.getDate() - days + 1)
  return { start_date: dateKey(start), end_date: dateKey(end) }
}

async function loadAnalytics() {
  const request = ++analyticsRequest
  analytics.loading = true
  analytics.error = ''
  try {
    const data = await sales.dashboard(dateRange(analytics.period))
    if (request === analyticsRequest) analytics.data = data
  } catch (e) {
    if (request === analyticsRequest) {
      analytics.data = null
      analytics.error = e.message
    }
  } finally {
    if (request === analyticsRequest) analytics.loading = false
  }
}

const revenueChart = computed(() => {
  const count = analytics.period
  const end = new Date()
  end.setHours(12, 0, 0, 0)
  const daily = new Map((analytics.data?.daily || []).map((day) => [
    day.date,
    numeric(day.net_revenue ?? day.gross_revenue),
  ]))
  const series = Array.from({ length: count }, (_, index) => {
    const date = new Date(end)
    date.setDate(date.getDate() - count + index + 1)
    const key = dateKey(date)
    const value = daily.get(key) || 0
    return {
      date: key,
      value: Number.isFinite(value) ? value : 0,
      label: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    }
  })
  const max = Math.max(1, ...series.map((point) => point.value))
  const left = 88
  const right = 504
  const top = 18
  const bottom = 184
  const points = series.map((point, index) => ({
    ...point,
    x: left + (right - left) * index / Math.max(1, series.length - 1),
    y: bottom - (bottom - top) * point.value / max,
  }))
  const line = points.map((point, index) => `${index ? 'L' : 'M'}${point.x},${point.y}`).join(' ')
  const first = points[0]
  const last = points[points.length - 1]
  const area = `${line} L${last.x},${bottom} L${first.x},${bottom} Z`
  const ticks = [0, 1, 2, 3].map((step) => {
    const fraction = step / 3
    return { value: max * fraction, y: bottom - (bottom - top) * fraction }
  })
  const labelIndexes = [...new Set([0, Math.round((count - 1) / 4), Math.round((count - 1) / 2), Math.round((count - 1) * 3 / 4), count - 1])]
  const labels = labelIndexes.map((index) => ({
    ...points[index],
    anchor: index === 0 ? 'start' : index === count - 1 ? 'end' : 'middle',
  }))
  return { points, line, area, ticks, labels }
})

function compactMoney(value) {
  return `${currency.value} ${new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(value)}`
}

const channelStats = computed(() => {
  const channels = analytics.data?.by_channel || {}
  const entries = Object.entries(channels).map(([key, value]) => ({
    key,
    label: key === 'pos' ? 'In store' : key === 'ecommerce' ? 'Online' : label(key),
    revenue: numeric(value.net_revenue ?? value.gross_revenue),
    orders: numeric(value.order_count),
  }))
  const total = entries.reduce((sum, channel) => sum + channel.revenue, 0)
  return entries.map((channel) => ({
    ...channel,
    share: total > 0 ? Math.max(0, Math.min(100, channel.revenue / total * 100)) : 0,
  }))
})

async function fill(p, fn) {
  try {
    const r = await fn()
    p.items = rows(r)
    p.total = r?.total ?? p.items.length
  } catch (e) { p.error = e.message } finally { p.loading = false }
}
onMounted(() => {
  fill(recent, () => sales.list({ page_size: 8 }))
  fill(low, () => products.list({ low_stock_only: true, page_size: 8 }))
  fill(pending, () => sales.list({ status: 'pending', page_size: 1 }))
  loadAnalytics()
})
</script>

<template>
  <div class="dashboard-wrap">
    <section class="dashboard-hero">
      <div>
        <p class="eyebrow">YOUR STORE AT A GLANCE</p>
        <h1>Good to see you, {{ auth.user.first_name }}.</h1>
        <p class="hero-copy">Here’s what’s happening across your shop today.</p>
      </div>
      <router-link class="btn hero-action" to="/sell"><span aria-hidden="true">＋</span> Start a sale</router-link>
      <span class="hero-orbit orbit-one" aria-hidden="true"></span>
      <span class="hero-orbit orbit-two" aria-hidden="true"></span>
    </section>

    <div class="metric-grid dashboard-metrics">
      <router-link to="/sales" class="metric-card">
        <span class="metric-icon metric-green" aria-hidden="true">↗</span>
        <span class="metric-label">Net revenue</span>
        <strong class="metric-value">{{ analytics.data ? money(analytics.data.net_revenue) : '—' }}</strong>
        <span class="metric-foot">Selected period <span aria-hidden="true">→</span></span>
      </router-link>
      <router-link to="/sales" class="metric-card">
        <span class="metric-icon metric-coral" aria-hidden="true">▤</span>
        <span class="metric-label">Orders</span>
        <strong class="metric-value">{{ analytics.data?.order_count ?? '—' }}</strong>
        <span class="metric-foot">Selected period <span aria-hidden="true">→</span></span>
      </router-link>
      <router-link to="/sales" class="metric-card">
        <span class="metric-icon metric-amber" aria-hidden="true">◉</span>
        <span class="metric-label">Average order value</span>
        <strong class="metric-value">{{ analytics.data ? money(analytics.data.average_order_value) : '—' }}</strong>
        <span class="metric-foot">Net per order <span aria-hidden="true">→</span></span>
      </router-link>
      <router-link to="/sales" class="metric-card">
        <span class="metric-icon metric-green" aria-hidden="true">⌁</span>
        <span class="metric-label">Gross profit</span>
        <strong class="metric-value">{{ analytics.data ? money(analytics.data.gross_profit) : '—' }}</strong>
        <span class="metric-foot">{{ analytics.data ? `${analytics.data.gross_margin_percent}% margin` : 'Selected period' }}</span>
      </router-link>
      <router-link to="/sales?status=pending" class="metric-card">
        <span class="metric-icon metric-amber" aria-hidden="true">◷</span>
        <span class="metric-label">Awaiting completion</span>
        <strong class="metric-value">{{ pending.total ?? '—' }}</strong>
        <span class="metric-foot">Orders to follow up <span aria-hidden="true">→</span></span>
      </router-link>
      <router-link to="/products?low=1" class="metric-card">
        <span class="metric-icon metric-coral" aria-hidden="true">▤</span>
        <span class="metric-label">Running low</span>
        <strong class="metric-value">{{ low.total ?? '—' }}</strong>
        <span class="metric-foot">Products need attention <span aria-hidden="true">→</span></span>
      </router-link>
    </div>

    <div class="analytics-grid">
      <section class="panel dashboard-panel revenue-panel">
        <div class="section-heading">
          <div>
            <p class="eyebrow">PERFORMANCE</p>
            <h2>Revenue over time</h2>
            <p class="muted chart-range" v-if="analytics.data">{{ analytics.data.start_date }} – {{ analytics.data.end_date }}</p>
          </div>
          <label class="chart-period">
            <select v-model.number="analytics.period" aria-label="Revenue period" @change="loadAnalytics">
              <option v-for="days in periods" :key="days" :value="days">Last {{ days }} days</option>
            </select>
          </label>
        </div>
        <p v-if="analytics.error" class="alert">{{ analytics.error }}</p>
        <div v-else-if="analytics.loading" class="chart-empty">Loading revenue data…</div>
        <div v-else-if="analytics.data" class="revenue-chart">
          <svg viewBox="0 0 520 232" role="img" :aria-label="`Net revenue over the last ${analytics.period} days`">
            <defs>
              <linearGradient id="revenue-area" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stop-color="#bd4f69" stop-opacity=".24" />
                <stop offset="100%" stop-color="#bd4f69" stop-opacity=".015" />
              </linearGradient>
            </defs>
            <g v-for="tick in revenueChart.ticks" :key="tick.y">
              <line x1="88" x2="504" :y1="tick.y" :y2="tick.y" class="chart-gridline" />
              <text x="78" :y="tick.y + 4" text-anchor="end" class="chart-axis-label">{{ compactMoney(tick.value) }}</text>
            </g>
            <path :d="revenueChart.area" fill="url(#revenue-area)" />
            <path :d="revenueChart.line" class="revenue-line" />
            <g v-for="point in revenueChart.points" :key="point.date">
              <circle :cx="point.x" :cy="point.y" r="2.5" class="revenue-point">
                <title>{{ point.label }}: {{ money(point.value) }}</title>
              </circle>
            </g>
            <text v-for="point in revenueChart.labels" :key="point.date" :x="point.x" y="218" :text-anchor="point.anchor" class="chart-axis-label">
              {{ point.label }}
            </text>
          </svg>
        </div>
      </section>

      <section class="panel dashboard-panel channel-panel">
        <div class="section-heading">
          <div><p class="eyebrow">SALES MIX</p><h2>By channel</h2></div>
          <span class="muted">{{ analytics.period }} days</span>
        </div>
        <div v-if="analytics.error" class="chart-empty">Channel data unavailable.</div>
        <div v-else-if="analytics.loading" class="chart-empty">Loading channel data…</div>
        <div v-else-if="!channelStats.length" class="chart-empty">No channel data for this period.</div>
        <div v-else class="channel-list">
          <div v-for="channel in channelStats" :key="channel.key" class="channel-item">
            <div class="channel-heading">
              <strong>{{ channel.label }}</strong>
              <span>{{ money(channel.revenue) }}</span>
            </div>
            <div class="channel-track" role="img" :aria-label="`${channel.label}: ${channel.share.toFixed(0)}% of net revenue`">
              <span :class="{ 'channel-online': channel.key === 'ecommerce' }" :style="{ width: `${channel.share}%` }"></span>
            </div>
            <small>{{ channel.orders }} {{ channel.orders === 1 ? 'order' : 'orders' }} · {{ channel.share.toFixed(0) }}% of revenue</small>
          </div>
          <div class="channel-totals">
            <span>Discounts <strong>{{ money(analytics.data.total_discounts) }}</strong></span>
            <span>Tax collected <strong>{{ money(analytics.data.tax_collected) }}</strong></span>
          </div>
        </div>
      </section>
    </div>

    <div class="dashboard-grid">
      <section class="panel dashboard-panel recent-panel">
        <div class="section-heading">
          <div><p class="eyebrow">ACTIVITY</p><h2>Latest sales</h2></div>
          <router-link to="/sales" class="text-action">View all <span aria-hidden="true">→</span></router-link>
        </div>
        <p v-if="recent.error" class="alert">{{ recent.error }}</p>
        <div v-else-if="!recent.items.length" class="dashboard-empty">
          <span class="empty-icon" aria-hidden="true">↗</span>
          <strong>{{ recent.loading ? 'Loading sales…' : 'Your first sale is one click away' }}</strong>
          <span class="muted">{{ recent.loading ? 'Getting the latest activity.' : 'Completed transactions will appear here.' }}</span>
          <router-link v-if="!recent.loading" class="btn ghost small" to="/sell">Start a sale</router-link>
        </div>
        <div v-else class="activity-list">
          <router-link v-for="s in recent.items" :key="s.id" :to="`/sales/${s.id}`" class="activity-row">
            <span class="activity-mark" aria-hidden="true">↗</span>
            <span class="activity-main">
              <strong>{{ receiptOf(s) }}</strong>
              <small>{{ when(s.created_at) }} <span class="activity-separator">·</span> {{ s.channel === 'ecommerce' ? 'Online' : 'In store' }}</small>
            </span>
            <span class="badge" :data-status="s.status">{{ label(s.status) }}</span>
            <strong class="activity-total">{{ money(saleTotal(s)) }}</strong>
            <span class="row-arrow" aria-hidden="true">→</span>
          </router-link>
        </div>
      </section>

      <section class="panel dashboard-panel stock-panel">
        <div class="section-heading">
          <div><p class="eyebrow">INVENTORY</p><h2>Restock soon</h2></div>
          <router-link to="/products?low=1" class="text-action">Inventory <span aria-hidden="true">→</span></router-link>
        </div>
        <p v-if="low.error" class="alert">{{ low.error }}</p>
        <div v-else-if="!low.items.length" class="dashboard-empty stock-empty">
          <span class="stock-check" aria-hidden="true">✓</span>
          <strong>{{ low.loading ? 'Checking stock levels…' : 'Stock looks healthy' }}</strong>
          <span class="muted">{{ low.loading ? 'Your inventory is on its way.' : 'No products are below their reorder point.' }}</span>
        </div>
        <div v-else class="stock-list">
          <router-link v-for="p in low.items" :key="p.id" :to="`/products?open=${p.id}`" class="stock-row">
            <span class="stock-product">
              <span class="stock-product-icon" aria-hidden="true">{{ p.name?.[0] || 'P' }}</span>
              <span><strong>{{ p.name }}</strong><small>Reorder point: {{ p.reorder_level ?? 0 }}</small></span>
            </span>
            <span class="stock-quantity" :class="{ 'stock-empty-value': stockOf(p) === 0 }">{{ stockOf(p) }} <small>left</small></span>
          </router-link>
        </div>
        <router-link v-if="low.items.length" to="/products?low=1" class="inventory-link">Review low-stock products <span aria-hidden="true">→</span></router-link>
      </section>
    </div>
  </div>
</template>
