<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { money, priceOf, stockOf, imageOf } from '../utils'
import { currentStorefrontPath } from '../storefront'
const props = defineProps({ product: Object, action: String, detailLink: Boolean })
defineEmits(['pick'])
const route = useRoute()
const productPath = currentStorefrontPath(route, `/products/${props.product.id}`)
const stock = computed(() => stockOf(props.product))
const stockKnown = computed(() => ['quantity', 'stock_quantity', 'stock'].some((key) => props.product?.[key] != null))
const available = computed(() => !stockKnown.value || stock.value > 0)
const low = computed(() => stockKnown.value && stock.value <= (props.product.reorder_level || 0))
</script>

<template>
  <article v-if="detailLink" class="tile product-tile-detail">
    <router-link :to="productPath" class="tile-detail-link">
      <span class="thumb">
        <img v-if="imageOf(product)" :src="imageOf(product)" alt="" loading="lazy" />
        <span v-else aria-hidden="true">{{ product.name?.slice(0, 2) }}</span>
      </span>
      <span class="tile-name">{{ product.name }}</span>
      <strong>{{ money(priceOf(product)) }}</strong>
      <small v-if="stockKnown" :class="{ warn: low }">{{ stock <= 0 ? 'Out of stock' : low ? `Only ${stock} left` : `${stock} in stock` }}</small>
      <small v-else>Availability checked when added</small>
    </router-link>
    <button class="tile-action tile-add-action" :disabled="!available" @click="$emit('pick', product)">{{ action }}</button>
  </article>
  <button v-else class="tile" :disabled="!available" @click="$emit('pick', product)">
    <span class="thumb">
      <img v-if="imageOf(product)" :src="imageOf(product)" alt="" loading="lazy" />
      <span v-else aria-hidden="true">{{ product.name?.slice(0, 2) }}</span>
    </span>
    <span class="tile-name">{{ product.name }}</span>
    <strong>{{ money(priceOf(product)) }}</strong>
    <small v-if="stockKnown" :class="{ warn: low }">{{ stock <= 0 ? 'Out of stock' : low ? `Only ${stock} left` : `${stock} in stock` }}</small>
    <small v-else>Availability checked when added</small>
    <span class="tile-action">{{ action }}</span>
  </button>
</template>
