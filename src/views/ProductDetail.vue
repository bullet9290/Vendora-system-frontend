<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { products } from '../api'
import ProductTile from '../components/ProductTile.vue'
import State from '../components/State.vue'
import { useCart, useToasts } from '../store'
import { money, priceOf, stockOf, imageOf, rows } from '../utils'
import { currentStorefrontPath } from '../storefront'

const route = useRoute()
const shopPath = (suffix = '') => currentStorefrontPath(route, suffix)
const cart = useCart()
const toasts = useToasts()
const product = ref(null)
const related = ref([])
const loading = ref(true)
const error = ref('')
const quantity = ref(1)
const id = computed(() => String(route.params.id))
const stock = computed(() => stockOf(product.value))
const stockKnown = computed(() => ['quantity', 'stock_quantity', 'stock'].some((key) => product.value?.[key] != null))
const available = computed(() => !stockKnown.value || stock.value > 0)
const maxQuantity = computed(() => Math.max(stock.value, 1))

async function load() {
  loading.value = true
  error.value = ''
  product.value = null
  related.value = []
  quantity.value = 1
  try {
    const result = await products.get(id.value)
    product.value = result?.product || result
    if (!product.value?.id) throw new Error('This product could not be found.')
    if (product.value.category_id) {
      try {
        const suggestions = await products.list({
          category_id: product.value.category_id,
          is_active: true,
          page_size: 5,
        })
        related.value = rows(suggestions).filter((item) => item.id !== product.value.id).slice(0, 4)
      } catch (e) {
        toasts.push(`Related products could not be loaded: ${e.message}`, 'error')
      }
    }
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

async function addToBasket() {
  if (!product.value || !available.value) return
  await toasts.run(() => cart.add(product.value.id, quantity.value), `${product.value.name} added to your basket`)
}

watch(id, load)
onMounted(load)
</script>

<template>
  <div class="product-detail-page">
    <State :loading="loading" :error="error" :empty="!product" empty-text="This product could not be found." @retry="load">
      <template v-if="product">
        <nav class="store-breadcrumbs" aria-label="Breadcrumb">
          <router-link :to="shopPath()">Home</router-link><span aria-hidden="true">/</span>
          <router-link :to="shopPath('/products')">All products</router-link><span aria-hidden="true">/</span>
          <router-link v-if="product.category_id" :to="shopPath(`/categories/${product.category_id}`)">{{ product.category?.name || 'Collection' }}</router-link>
          <span v-else>Product</span><span aria-hidden="true">/</span><span>{{ product.name }}</span>
        </nav>

        <section class="product-detail-layout">
          <div class="product-gallery glass-panel">
            <img v-if="imageOf(product)" :src="imageOf(product)" :alt="product.name" />
            <div v-else class="product-detail-placeholder" aria-hidden="true">
              <span>{{ product.name?.slice(0, 2) }}</span>
              <i></i><i></i><i></i>
            </div>
          </div>
          <div class="product-detail-copy">
            <p class="shop-eyebrow">{{ product.category?.name || 'A SHOP FAVOURITE' }}</p>
            <h1>{{ product.name }}</h1>
            <p class="product-detail-price">{{ money(priceOf(product)) }}</p>
            <p class="product-detail-description">{{ product.description || 'No additional description is available for this item.' }}</p>
            <p class="product-stock" :class="{ 'out-of-stock': stockKnown && !available }">
              <span></span>{{ !stockKnown ? 'Availability checked when added' : available ? `${stock} available` : 'Currently out of stock' }}
            </p>
            <div class="product-purchase-row">
              <div class="product-quantity" aria-label="Quantity">
                <button type="button" aria-label="Decrease quantity" :disabled="quantity <= 1" @click="quantity = Math.max(1, quantity - 1)">−</button>
                <output aria-live="polite">{{ quantity }}</output>
                <button type="button" aria-label="Increase quantity" :disabled="quantity >= maxQuantity || !available" @click="quantity = Math.min(maxQuantity, quantity + 1)">+</button>
              </div>
              <button class="btn big product-add-button" :disabled="!available" @click="addToBasket">
                {{ available ? 'Add to basket' : 'Out of stock' }}
              </button>
            </div>
            <router-link v-if="cart.count" :to="shopPath('/cart')" class="product-view-basket">View basket · {{ cart.count }} items <span aria-hidden="true">→</span></router-link>
            <div class="product-detail-facts">
              <div><span>Product code</span><strong>{{ product.sku || product.barcode || '—' }}</strong></div>
              <div><span>Collection</span><strong>{{ product.category?.name || 'Everyday goods' }}</strong></div>
            </div>
            <div class="product-info-glass glass-panel">
              <span class="info-glass-icon" aria-hidden="true">✦</span>
              <span><strong>Need it delivered?</strong><small>Delivery details are collected during checkout.</small></span>
            </div>
          </div>
        </section>

        <section v-if="related.length" class="related-products">
          <div class="store-results-heading"><h2>You may also like</h2><router-link :to="shopPath('/products')">View all <span aria-hidden="true">→</span></router-link></div>
          <div class="shop-product-grid">
            <ProductTile v-for="item in related" :key="item.id" :product="item" action="Add to basket" detail-link @pick="(picked) => toasts.run(() => cart.add(picked.id), `${picked.name} added to your basket`)" />
          </div>
        </section>
      </template>
    </State>
  </div>
</template>
