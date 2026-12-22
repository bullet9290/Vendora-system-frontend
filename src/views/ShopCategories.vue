<script setup>
import { computed, onMounted, ref } from 'vue'
import { categories, products } from '../api'
import State from '../components/State.vue'
import { imageOf, rows } from '../utils'
import { useToasts } from '../store'
import { useRoute } from 'vue-router'
import { currentStorefrontPath } from '../storefront'

const route = useRoute()
const shopPath = (suffix = '') => currentStorefrontPath(route, suffix)
const toasts = useToasts()
const items = ref([])
const productItems = ref([])
const loading = ref(true)
const error = ref('')
const collections = computed(() => items.value.map((category, index) => ({
  ...category,
  product: productItems.value.find((product) => product.category_id === category.id || product.category?.id === category.id),
  tone: `category-tone-${index % 6}`,
})))

async function load() {
  loading.value = true
  error.value = ''
  try {
    items.value = rows(await categories.list({ page_size: 100 }))
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
  if (!error.value) {
    try { productItems.value = rows(await products.list({ is_active: true, page_size: 100 })) } catch (e) {
      toasts.push(`Collection previews could not be loaded: ${e.message}`, 'error')
    }
  }
}
onMounted(load)
</script>

<template>
  <div class="store-categories-page">
    <nav class="store-breadcrumbs" aria-label="Breadcrumb">
      <router-link :to="shopPath()">Home</router-link><span aria-hidden="true">/</span><span>Collections</span>
    </nav>
    <header class="store-page-heading">
      <p class="shop-eyebrow">FIND A NEW FAVOURITE</p>
      <h1>Shop by collection</h1>
      <p>Browse a collection to find the things you’re looking for.</p>
    </header>
    <State :loading="loading" :error="error" :empty="!collections.length" empty-text="No collections are available yet." @retry="load">
      <div class="collection-grid">
        <router-link
          v-for="category in collections"
          :key="category.id"
          :to="shopPath(`/categories/${category.id}`)"
          class="collection-card glass-panel"
          :class="category.tone"
        >
          <div class="collection-card-image">
            <img v-if="imageOf(category) || imageOf(category.product)" :src="imageOf(category) || imageOf(category.product)" :alt="category.name" loading="lazy" />
            <span v-else class="category-placeholder" aria-hidden="true">{{ category.name?.slice(0, 1) }}</span>
            <span class="collection-card-arrow" aria-hidden="true">↗</span>
          </div>
          <div class="collection-card-copy">
            <span class="shop-eyebrow">THE COLLECTION</span>
            <h2>{{ category.name }}</h2>
            <p>{{ category.description || 'Explore products in this collection.' }}</p>
            <span class="collection-card-link">Explore collection <span aria-hidden="true">→</span></span>
          </div>
        </router-link>
      </div>
    </State>
  </div>
</template>
