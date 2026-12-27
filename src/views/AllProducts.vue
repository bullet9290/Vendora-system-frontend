<script setup>
import { onMounted, ref } from 'vue'
import ProductTile from '../components/ProductTile.vue'
import State from '../components/State.vue'
import Pager from '../components/Pager.vue'
import { products, categories } from '../api'
import { useCart, useToasts } from '../store'
import { usePaged, rows, money } from '../utils'
import { useRoute } from 'vue-router'
import { currentStorefrontPath } from '../storefront'

const route = useRoute()
const shopPath = (suffix = '') => currentStorefrontPath(route, suffix)
const cart = useCart()
const toasts = useToasts()
const cats = ref([])
const list = usePaged(products.list, () => ({ is_active: true }), 24)
if (typeof route.query.search === 'string' && route.query.search.trim()) {
  list.search.value = route.query.search.trim()
}
const add = (product) => toasts.run(() => cart.add(product.id), `${product.name} added to your basket`)

onMounted(async () => {
  try { cats.value = rows(await categories.list({ page_size: 100 })) } catch (e) { toasts.push(e.message, 'error') }
})
</script>

<template>
  <div class="store-listing">
    <nav class="store-breadcrumbs" aria-label="Breadcrumb">
      <router-link :to="shopPath()">Home</router-link><span aria-hidden="true">/</span><span>All products</span>
    </nav>
    <header class="store-page-heading">
      <p class="shop-eyebrow">THE FULL COLLECTION</p>
      <h1>All products</h1>
      <p>Explore the complete collection and find something for your everyday.</p>
    </header>

    <div id="catalog" class="store-listing-toolbar glass-panel">
      <label class="catalog-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>
        <input v-model="list.search.value" type="search" placeholder="Search products" aria-label="Search products" />
      </label>
      <router-link :to="shopPath('/categories')" class="glass-pill">Browse collections <span aria-hidden="true">→</span></router-link>
    </div>
    <div class="store-collection-links" aria-label="Shop by category">
      <router-link v-for="category in cats" :key="category.id" :to="shopPath(`/categories/${category.id}`)" class="glass-pill">
        {{ category.name }} <span aria-hidden="true">↗</span>
      </router-link>
    </div>

    <div class="store-results-heading">
      <h2>Shop the collection</h2>
      <span>{{ list.loading.value ? 'Loading products…' : `${list.total.value} products` }}</span>
    </div>
    <State :loading="list.loading.value" :error="list.error.value" :empty="!list.items.value.length" empty-text="No products match your search." @retry="list.load">
      <div class="shop-product-grid">
        <ProductTile v-for="product in list.items.value" :key="product.id" :product="product" action="Add to basket" detail-link @pick="add" />
      </div>
    </State>
    <Pager :list="list" />
    <router-link v-if="cart.count" :to="shopPath('/cart')" class="mobile-bar shop-mobile-basket">View basket ({{ cart.count }}) <strong>{{ money(cart.subtotal) }}</strong></router-link>
  </div>
</template>
