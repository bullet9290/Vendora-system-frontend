<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import FormModal from '../components/FormModal.vue'
import { auth as authApi, users } from '../api'
import { useAuth, useToasts } from '../store'

const auth = useAuth()
const toasts = useToasts()
const router = useRouter()
const modal = ref('')
const u = computed(() => auth.user)
const reload = async () => { auth.user = await authApi.me() }

const forms = computed(() => ({
  details: { title: 'Your details', success: 'Details saved', initial: u.value, fields: [{ key: 'first_name', label: 'First name', required: true }, { key: 'last_name', label: 'Last name', required: true }, { key: 'email', label: 'Email', type: 'email', required: true, wide: true }], save: (m) => users.update(u.value.id, m) },
  bio: { title: 'About you', success: 'Profile saved', initial: u.value.profile || {}, fields: [{ key: 'bio', label: 'Short bio', type: 'textarea' }], save: (m) => users.updateProfile(u.value.id, { bio: m.bio || null }) },
  password: { title: 'Change password', success: 'Password changed', fields: [
    { key: 'current_password', label: 'Current password', type: 'password', required: true, wide: true, autocomplete: 'current-password' },
    { key: 'new_password', label: 'New password', type: 'password', required: true, minlength: 8, wide: true, autocomplete: 'new-password' },
  ], save: (m) => users.changePassword(u.value.id, m) },
}))
async function avatar(e) {
  const file = e.target.files[0]
  if (file && await toasts.run(() => users.uploadAvatar(u.value.id, file), 'Photo updated')) reload()
  e.target.value = ''
}
async function remove() {
  if (!confirm('Delete your account? This cannot be undone.')) return
  if (await toasts.run(() => users.remove(u.value.id), 'Account deleted')) { auth.clear(); router.push('/') }
}
</script>

<template>
  <div class="page-head"><h1>Your account</h1></div>
  <section class="panel detail">
    <label class="thumb upload round">
      <img v-if="u.profile?.avatar_thumbnail || u.profile?.avatar_url" :src="u.profile.avatar_thumbnail || u.profile.avatar_url" alt="" />
      <span v-else>Add photo</span>
      <input type="file" accept="image/*" aria-label="Upload your photo" @change="avatar" />
    </label>
    <div>
      <h2>{{ auth.name }}</h2>
      <p>{{ u.email }}</p>
      <p class="muted">{{ u.profile?.bio }}</p>
      <p><span v-for="r in u.roles" :key="r.id" class="badge">{{ r.name }}</span></p>
      <div class="row">
        <button class="btn ghost" @click="modal = 'details'">Edit details</button>
        <button class="btn ghost" @click="modal = 'bio'">Edit bio</button>
        <button class="btn ghost" @click="modal = 'password'">Change password</button>
        <button class="btn ghost danger" @click="remove">Delete account</button>
      </div>
    </div>
  </section>
  <FormModal v-if="modal" :key="modal" v-bind="forms[modal]" @saved="reload" @close="modal = ''" />
</template>
