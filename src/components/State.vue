<script setup>
defineProps({ loading: Boolean, error: String, empty: Boolean, emptyText: { type: String, default: 'Nothing here yet.' } })
defineEmits(['retry'])
</script>

<template>
  <div v-if="error" class="state" role="alert"><p>{{ error }}</p><button class="btn ghost" @click="$emit('retry')">Try again</button></div>
  <div v-else-if="loading && empty" class="state" aria-busy="true"><span class="spinner" /> Loading…</div>
  <div v-else-if="empty" class="state"><p>{{ emptyText }}</p><slot name="action" /></div>
  <slot v-else />
</template>
