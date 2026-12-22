<script setup>
import { reactive, ref } from 'vue'
import Modal from './Modal.vue'
import Fields from './Fields.vue'
import { useToasts } from '../store'

const props = defineProps({
  title: String,
  fields: Array,
  initial: { type: Object, default: () => ({}) },
  submitLabel: { type: String, default: 'Save' },
  success: String,
  save: Function,
})
const emit = defineEmits(['close', 'saved'])
const model = reactive({})
for (const f of props.fields) {
  const v = props.initial[f.key]
  model[f.key] = f.type === 'checks' ? [...(v || [])] : f.type === 'checkbox' ? (v ?? f.default ?? false) : f.type === 'file' ? null : (v ?? f.default ?? '')
}
const errors = ref({})
const failure = ref('')
const busy = ref(false)

async function submit() {
  busy.value = true
  failure.value = ''
  errors.value = {}
  try {
    const result = await props.save({ ...model })
    if (props.success) useToasts().push(props.success)
    emit('saved', result)
    emit('close')
  } catch (e) {
    failure.value = e.message
    errors.value = e.fields || {}
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Modal :title="title" @close="emit('close')">
    <form @submit.prevent="submit">
      <Fields :fields="fields" :model="model" :errors="errors" />
      <p v-if="failure" class="alert" role="alert">{{ failure }}</p>
      <footer>
        <button type="button" class="btn ghost" @click="emit('close')">Cancel</button>
        <button class="btn" :disabled="busy">{{ busy ? 'Working…' : submitLabel }}</button>
      </footer>
    </form>
  </Modal>
</template>
