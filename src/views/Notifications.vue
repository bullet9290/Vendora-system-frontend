<script setup>
import { ref } from 'vue'
import State from '../components/State.vue'
import Pager from '../components/Pager.vue'
import { notifications } from '../api'
import { useAuth, useToasts } from '../store'
import { usePaged, when } from '../utils'

const auth = useAuth()
const toasts = useToasts()
const unreadOnly = ref(false)
const list = usePaged((q) => notifications.list(auth.user.id, q), () => (unreadOnly.value ? { unread_only: true } : {}))
const isRead = (n) => n.is_read ?? n.read ?? !!n.read_at
async function act(fn) {
  if (await toasts.run(fn)) { await list.load(); auth.refreshUnread() }
}
</script>

<template>
  <div class="page-head"><h1>Alerts</h1><button class="btn ghost" @click="act(() => notifications.readAll(auth.user.id))">Mark all as read</button></div>
  <label class="check"><input v-model="unreadOnly" type="checkbox" /> Unread only</label>
  <State :loading="list.loading.value" :error="list.error.value" :empty="!list.items.value.length" empty-text="You're all caught up." @retry="list.load">
    <ul class="lines panel">
      <li v-for="n in list.items.value" :key="n.id" :class="{ unread: !isRead(n) }">
        <span class="grow"><strong>{{ n.title }}</strong><span>{{ n.message }}</span><small class="muted">{{ when(n.created_at) }}</small></span>
        <button v-if="!isRead(n)" class="btn ghost small" @click="act(() => notifications.read(n.id, auth.user.id))">Mark read</button>
        <button class="btn ghost small danger" @click="act(() => notifications.remove(n.id, auth.user.id))">Delete</button>
      </li>
    </ul>
  </State>
  <Pager :list="list" />
</template>
