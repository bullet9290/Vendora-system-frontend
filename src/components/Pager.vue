<script setup>
defineProps({ list: Object })
</script>

<template>
  <nav v-if="list.pages.value > 1" class="pager" aria-label="Pages">
    <button class="btn ghost small" :disabled="list.page.value <= 1" @click="list.page.value--">Previous</button>
    <span>Page {{ list.page.value }} of {{ list.pages.value }}</span>
    <button class="btn ghost small" :disabled="list.page.value >= list.pages.value" @click="list.page.value++">Next</button>
  </nav>
</template>
