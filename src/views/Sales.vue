<script setup>
import { reactive } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import State from '../components/State.vue'
import Pager from '../components/Pager.vue'
import { sales } from '../api'
import { usePaged, options, money, when, label, saleTotal, receiptOf, SALE_STATUS } from '../utils'

const route = useRoute()
const router = useRouter()
const filter = reactive({ status: route.query.status || '', channel: '' })
const list = usePaged(sales.list, () => ({ ...filter }))
</script>

<template>
  <div class="sales-page">
    <div class="sales-heading">
      <div>
        <p class="eyebrow">TRANSACTION HISTORY</p>
        <h1>Sales</h1>
        <p class="sales-description">Review orders, check payment status, and open a receipt for the full details.</p>
      </div>
      <router-link class="btn sales-create" to="/sell"><span aria-hidden="true">＋</span> Start a sale</router-link>
    </div>

    <section class="sales-toolbar panel" aria-label="Filter sales">
      <label class="sales-search">
        <span aria-hidden="true">⌕</span>
        <input v-model="list.search.value" type="search" placeholder="Search receipts" aria-label="Search sales" />
      </label>
      <label class="filter-field">
        <span>Channel</span>
        <select v-model="filter.channel" aria-label="Where sold">
          <option value="">All channels</option>
          <option value="pos">In store</option>
          <option value="ecommerce">Online</option>
        </select>
      </label>
      <label class="filter-field">
        <span>Status</span>
        <select v-model="filter.status" aria-label="Status">
          <option value="">Any status</option>
          <option v-for="o in options(SALE_STATUS)" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </label>
    </section>

    <div class="sales-list-heading">
      <div>
        <h2>All transactions</h2>
        <p class="muted">{{ list.loading.value ? 'Refreshing transactions…' : `${list.total.value} ${list.total.value === 1 ? 'transaction' : 'transactions'}` }}</p>
      </div>
      <span class="sales-live"><span></span> Connected to sales records</span>
    </div>
    <State :loading="list.loading.value" :error="list.error.value" :empty="!list.items.value.length" empty-text="No sales match these filters." @retry="list.load">
      <div class="table-wrap sales-table-wrap">
        <table class="sales-table">
          <thead><tr><th>Receipt</th><th>Date &amp; time</th><th>Channel</th><th>Status</th><th class="num">Total</th><th aria-label="Open receipt"></th></tr></thead>
          <tbody>
            <tr v-for="s in list.items.value" :key="s.id" class="clickable" @click="router.push(`/sales/${s.id}`)">
              <td><router-link class="receipt-link" :to="`/sales/${s.id}`" @click.stop>{{ receiptOf(s) }}</router-link></td>
              <td><span class="date-cell">{{ when(s.created_at) }}</span></td>
              <td><span class="channel-cell"><span class="channel-icon" aria-hidden="true">{{ s.channel === 'ecommerce' ? '⌂' : '▤' }}</span>{{ s.channel === 'ecommerce' ? 'Online' : 'In store' }}</span></td>
              <td><span class="badge" :data-status="s.status">{{ label(s.status) }}</span></td>
              <td class="num sales-total">{{ money(saleTotal(s)) }}</td>
              <td class="table-arrow" aria-hidden="true">↗</td>
            </tr>
          </tbody>
        </table>
      </div>
    </State>
    <Pager :list="list" />
  </div>
</template>
