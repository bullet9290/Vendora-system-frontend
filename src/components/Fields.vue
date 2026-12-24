<script setup>
import { useId } from 'vue'
defineProps({ fields: Array, model: Object, errors: { type: Object, default: () => ({}) } })
const uid = useId()
</script>

<template>
  <div class="fields">
    <div v-for="f in fields.filter((x) => !x.when || x.when(model))" :key="f.key" class="field" :class="{ wide: f.wide || ['textarea', 'checks'].includes(f.type) }">
      <label v-if="f.type === 'checkbox'" class="check"><input v-model="model[f.key]" type="checkbox" /> {{ f.label }}</label>
      <fieldset v-else-if="f.type === 'checks'">
        <legend>{{ f.label }}</legend>
        <p v-if="!f.options.length" class="muted">Nothing to choose from yet.</p>
        <div class="check-grid">
          <label v-for="o in f.options" :key="o.value" class="check"><input v-model="model[f.key]" type="checkbox" :value="o.value" /> {{ o.label }}</label>
        </div>
      </fieldset>
      <template v-else>
        <label :for="uid + f.key">{{ f.label }}<span v-if="!f.required" class="optional"> optional</span></label>
        <select v-if="f.type === 'select'" :id="uid + f.key" v-model="model[f.key]" :required="f.required">
          <option v-if="!f.required" value="">{{ f.empty || 'None' }}</option>
          <option v-else value="" disabled>Choose…</option>
          <option v-for="o in f.options" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
        <textarea v-else-if="f.type === 'textarea'" :id="uid + f.key" v-model="model[f.key]" rows="3" :required="f.required" :maxlength="f.maxlength" />
        <input v-else-if="f.type === 'file'" :id="uid + f.key" type="file" :accept="f.accept || 'image/*'" :required="f.required" @change="model[f.key] = $event.target.files?.[0] || null" />
        <input v-else :id="uid + f.key" v-model="model[f.key]" :type="f.type || 'text'" :required="f.required" :min="f.min" :step="f.step" :minlength="f.minlength" :maxlength="f.maxlength" :autocomplete="f.autocomplete" />
      </template>
      <small v-if="f.hint" class="muted">{{ f.hint }}</small>
      <small v-if="errors[f.key]" class="error-text">{{ errors[f.key] }}</small>
    </div>
  </div>
</template>
