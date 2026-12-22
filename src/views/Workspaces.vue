<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import State from '../components/State.vue'
import { useAuth, useTenant } from '../store'
import { when } from '../utils'
import { storefrontPath } from '../storefront'

const router = useRouter()
const auth = useAuth()
const tenant = useTenant()
const loading = ref(false)
const error = ref('')
const switching = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try { await tenant.load(true) }
  catch (e) { error.value = e.message }
  finally { loading.value = false }
}
onMounted(load)

async function openShop(item) {
  if (!item.is_active) return
  if (item.id === tenant.activeId && auth.isStaff) return router.push('/team')
  switching.value = item.id
  try {
    await auth.logout()
    tenant.setActive(item.id)
    await router.push({ path: '/login', query: { workspace: item.name, next: '/dashboard' } })
  } finally { switching.value = '' }
}
</script>

<template>
  <div class="page-head"><div><h1>Your shops</h1><p class="muted">Choose a shop to manage.</p></div><router-link class="btn" to="/create-shop">Request a shop</router-link></div>
  <State :loading="loading" :error="error" :empty="!tenant.items.length" empty-text="No shops are available for this account." @retry="load"><template #action><router-link class="btn ghost" to="/create-shop">Request your first shop</router-link></template>
    <div class="workspace-grid"><article v-for="item in tenant.items" :key="item.id" class="panel workspace-card">
      <div class="workspace-heading"><div><p class="eyebrow">{{ item.id === tenant.activeId ? 'CURRENT SHOP' : 'SHOP' }}</p><h2>{{ item.name }}</h2></div><span class="badge" :data-status="item.is_active ? 'completed' : 'cancelled'">{{ item.is_active ? 'Active' : 'Inactive' }}</span></div>
      <dl class="workspace-facts"><dt>Store URL</dt><dd v-if="item.slug"><a :href="storefrontPath(item.slug)" target="_blank" rel="noopener noreferrer">/s/{{ item.slug }} ↗</a></dd><dd v-else class="muted">No public URL</dd><dt>Created</dt><dd>{{ when(item.created_at) }}</dd></dl>
      <footer class="workspace-actions"><a v-if="item.is_active && item.slug" class="btn ghost small" :href="storefrontPath(item.slug)" target="_blank" rel="noopener noreferrer">Open storefront</a><button v-if="item.is_active" class="btn small" :disabled="switching === item.id" @click="openShop(item)">{{ switching === item.id ? 'Switching…' : item.id === tenant.activeId ? 'Manage team' : 'Switch and manage' }}</button></footer>
    </article></div>
  </State>
</template>

<style scoped>
.workspace-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr)); gap:1rem; }.workspace-card { display:flex; flex-direction:column; gap:1.2rem; }.workspace-heading { display:flex; align-items:flex-start; justify-content:space-between; gap:1rem; }.workspace-heading h2 { margin:.25rem 0 0; }.workspace-facts { display:grid; grid-template-columns:auto 1fr; gap:.55rem 1rem; margin:0; font-size:.78rem; }.workspace-facts dt { color:var(--muted,#7f7075); }.workspace-facts dd { min-width:0; margin:0; overflow-wrap:anywhere; }.workspace-facts a { color:var(--rose,#a44860); font-weight:700; text-decoration:none; }.workspace-actions { display:flex; flex-wrap:wrap; gap:.6rem; margin-top:auto; }
</style>
