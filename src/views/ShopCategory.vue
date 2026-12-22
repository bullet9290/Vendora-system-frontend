<script setup>
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { categories, products } from '../api'
import ProductTile from '../components/ProductTile.vue'
import State from '../components/State.vue'
import Pager from '../components/Pager.vue'
import { useCart, useToasts } from '../store'
import { usePaged, imageOf } from '../utils'
import { currentStorefrontPath } from '../storefront'

const route = useRoute()
const shopPath = (suffix = '') => currentStorefrontPath(route, suffix)
const cart = useCart()
const toasts = useToasts()
const category = ref(null)
const detailError = ref('')
const id = String(route.params.id)
const list = usePaged(products.list, () => ({ category_id: id, is_active: true }), 24)
const add = (product) => toasts.run(() => cart.add(product.id), `${product.name} added to your basket`)

async function loadCategory() {
  detailError.value = ''
  try {
    const result = await categories.get(id)
    category.value = result?.category || result
  } catch (e) {
    detailError.value = e.message
  }
}
onMounted(loadCategory)
</script>

<template>
  <div class="store-category-page">
    <nav class="store-breadcrumbs" aria-label="Breadcrumb">
      <router-link :to="shopPath()">Home</router-link><span aria-hidden="true">/</span>
      <router-link :to="shopPath('/categories')">Collections</router-link><span aria-hidden="true">/</span>
      <span>{{ category?.name || 'Collection' }}</span>
    </nav>
    <State :loading="!category && !detailError" :error="detailError" :empty="!category" empty-text="This collection could not be found." @retry="loadCategory">
      <section class="category-hero glass-panel">
        <div>
          <p class="shop-eyebrow">A COLLECTION FOR YOU</p>
          <h1>{{ category.name }}</h1>
          <p>{{ category.description || 'Explore the products in this collection.' }}</p>
        </div>
        <span class="category-hero-mark">
          <img v-if="imageOf(category)" :src="imageOf(category)" :alt="`${category.name} collection`" />
          <span v-else aria-hidden="true">{{ category.name?.slice(0, 1) }}</span>
        </span>
      </section>
    </State>

    <section v-if="category" class="category-products">
      <div class="store-results-heading">
        <div><h2>{{ category.name }} products</h2><p>Find your new everyday favourites.</p></div>
        <span>{{ list.loading.value ? 'Loading…' : `${list.total.value} products` }}</span>
      </div>
      <State :loading="list.loading.value" :error="list.error.value" :empty="!list.items.value.length" empty-text="No products are available in this collection yet." @retry="list.load">
        <div class="shop-product-grid">
          <ProductTile v-for="product in list.items.value" :key="product.id" :product="product" action="Add to basket" detail-link @pick="add" />
        </div>
      </State>
      <Pager :list="list" />
    </section>
  </div>
</template>
