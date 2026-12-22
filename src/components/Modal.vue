<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
defineProps({ title: String, wide: Boolean })
const emit = defineEmits(['close'])
const dialog = ref()
onMounted(() => dialog.value.showModal())
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <dialog ref="dialog" class="modal" :class="{ wide }" @cancel.prevent="emit('close')" @mousedown.self="emit('close')">
    <div class="modal-inner">
      <header><h2>{{ title }}</h2><button class="icon-btn" aria-label="Close" @click="emit('close')">✕</button></header>
      <slot />
    </div>
  </dialog>
</template>
