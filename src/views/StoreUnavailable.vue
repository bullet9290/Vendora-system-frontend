<script setup>
import { useRoute } from 'vue-router'
import { useTenant } from '../store'

const route = useRoute()
const tenant = useTenant()
</script>

<template>
  <main class="not-found"><p class="eyebrow">SHOP NOT FOUND</p><h1>This shop isn’t available.</h1><p class="muted">{{ tenant.storefrontError || `We could not find a shop at /s/${route.query.slug || ''}.` }}</p><router-link class="btn" to="/">Go to Counter home</router-link></main>
</template>

<style scoped>
.not-found { display:grid; justify-items:center; align-content:center; gap:.8rem; min-height:70vh; padding:2rem; text-align:center; }.not-found h1,.not-found p { margin:0; }
</style>
