<script setup>
import { ref } from 'vue'
import State from '../components/State.vue'
import Pager from '../components/Pager.vue'
import FormModal from '../components/FormModal.vue'
import { categories } from '../api'
import { useToasts } from '../store'
import { usePaged, clean, imageOf } from '../utils'

const toasts = useToasts()
const list = usePaged(categories.list)
const editing = ref(null)
const draftCategoryId = ref(null)
const fields = [
  { key: 'name', label: 'Name', required: true, wide: true },
  { key: 'description', label: 'Description', type: 'textarea' },
  { key: 'image_file', label: 'Category image', type: 'file', accept: 'image/*', wide: true, hint: 'Choose a photo to add or replace the collection image.' },
]
async function save(m) {
  const { image_file, ...values } = m
  const body = { name: values.name, description: values.description || null }
  let result
  if (editing.value.id) result = await categories.update(editing.value.id, body)
  else if (draftCategoryId.value) result = await categories.update(draftCategoryId.value, body)
  else {
    result = await categories.create(clean(body))
    draftCategoryId.value = result?.id || result?.category?.id || null
  }
  const categoryId = result?.id || result?.category?.id || editing.value.id || draftCategoryId.value
  if (image_file) {
    if (!categoryId) throw new Error('The category was saved, but the server did not return its ID for the image upload.')
    await categories.uploadImage(categoryId, image_file)
  }
  return result
}
function addCategory() {
  draftCategoryId.value = null
  editing.value = {}
}
function closeEditor() {
  if (draftCategoryId.value) list.load()
  draftCategoryId.value = null
  editing.value = null
}
const edit = (c) => toasts.run(async () => {
  draftCategoryId.value = null
  editing.value = await categories.get(c.id)
})
async function remove(c) {
  if (confirm(`Delete the category "${c.name}"?`) && await toasts.run(() => categories.remove(c.id), 'Category deleted')) list.load()
}
</script>

<template>
  <div class="page-head"><h1>Categories</h1><button class="btn" @click="addCategory">Add category</button></div>
  <div class="toolbar"><input v-model="list.search.value" type="search" class="grow" placeholder="Search categories" aria-label="Search categories" /></div>
  <State :loading="list.loading.value" :error="list.error.value" :empty="!list.items.value.length" empty-text="No categories yet. Products need one, so start here." @retry="list.load">
    <ul class="lines panel">
      <li v-for="c in list.items.value" :key="c.id">
        <span class="admin-image-thumb category-admin-thumb">
          <img v-if="imageOf(c)" :src="imageOf(c)" :alt="`${c.name} category`" loading="lazy" />
          <span v-else aria-hidden="true">{{ c.name?.slice(0, 1) || '•' }}</span>
        </span>
        <span class="grow"><strong>{{ c.name }}</strong><small class="muted">{{ c.description }}</small></span>
        <button class="btn ghost small" @click="edit(c)">Edit</button>
        <button class="btn ghost small danger" @click="remove(c)">Delete</button>
      </li>
    </ul>
  </State>
  <Pager :list="list" />
  <FormModal v-if="editing" :title="editing.id ? 'Edit category' : 'Add category'" :fields="fields" :initial="editing" :save="save" success="Category saved" @saved="list.load()" @close="closeEditor" />
</template>
