<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { tenants } from '../api'
import { useAuth, useTenant } from '../store'
import { rows } from '../utils'
import { storefrontPath } from '../storefront'

const auth = useAuth()
const tenant = useTenant()
const router = useRouter()
const name = ref('')
const slug = ref('')
const slugEdited = ref(false)
const busy = ref(false)
const error = ref('')
const created = ref(null)
const accessReady = ref(false)
const accessNote = ref('')
const shopHost = globalThis.location.host
const validSlug = computed(() => /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])$/.test(slug.value))
const shopUrl = computed(() => created.value ? new URL(storefrontPath(created.value.slug), location.origin).href : '')

watch(name, (value) => {
  if (slugEdited.value) return
  slug.value = value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)
})

async function create() {
  if (!auth.signedIn || busy.value || !name.value.trim() || !validSlug.value) return
  busy.value = true
  error.value = ''
  accessNote.value = ''
  try {
    const result = await tenants.create({ name: name.value.trim(), slug: slug.value })
    if (!result?.id || !result?.slug) throw new Error('The server did not return a usable shop.')
    created.value = result
    try {
      let members = rows(await tenants.members(result.id))
      let member = members.find((entry) => entry.user_id === auth.user.id && entry.is_active !== false)
      if (!member) {
        await tenants.addMember(result.id, { user_id: auth.user.id, role: 'owner' })
        members = rows(await tenants.members(result.id))
        member = members.find((entry) => entry.user_id === auth.user.id && entry.is_active !== false)
      }
      accessReady.value = member?.role === 'owner' || member?.role === 'admin'
      if (!accessReady.value) accessNote.value = 'The shop was created, but owner access was not confirmed. Ask an administrator to grant access before managing it.'
    } catch (e) {
      accessNote.value = `The shop was created, but access could not be confirmed: ${e.message}`
    }
  } catch (e) { error.value = e.message }
  finally { busy.value = false }
}

async function manageShop() {
  if (!created.value || !accessReady.value) return
  await auth.logout()
  tenant.setActive(created.value.id)
  router.push({ path: '/login', query: { workspace: created.value.name, next: '/dashboard' } })
}
</script>

<template>
  <div class="create-shop-page">
    <header class="create-shop-header"><router-link to="/" class="create-shop-brand"><span>C</span><strong>counter<small>SELL BEAUTIFULLY</small></strong></router-link><router-link to="/" class="create-shop-back">Back home</router-link></header>
    <main class="create-shop-main">
      <section class="create-shop-intro"><p class="create-shop-eyebrow">YOUR BUSINESS, YOUR SHOP</p><h1>Set up your<br /><em>online store.</em></h1><p>Create a shop workspace, then add your products and start taking sales online or in person.</p></section>
      <section class="create-shop-card">
        <template v-if="created"><p class="create-shop-eyebrow">SHOP CREATED</p><h2>{{ created.name }}</h2><p class="create-shop-card-copy">Share this link with customers.</p><a class="shop-url" :href="shopUrl">{{ shopUrl }}</a><p v-if="accessNote" class="shop-warning" role="status">{{ accessNote }}</p><button v-if="accessReady" class="create-shop-submit" @click="manageShop">Continue to shop management →</button><router-link class="create-shop-secondary" :to="storefrontPath(created.slug)">Open storefront</router-link></template>
        <template v-else-if="!auth.signedIn"><p class="create-shop-eyebrow">FIRST, YOUR ACCOUNT</p><h2>Ready to open your shop?</h2><p class="create-shop-card-copy">Create or sign in to your account before setting up the shop.</p><router-link class="create-shop-submit" to="/register?next=%2Fcreate-shop">Create an account →</router-link><router-link class="create-shop-secondary" to="/login?next=%2Fcreate-shop">Already have an account? Sign in</router-link></template>
        <template v-else><p class="create-shop-eyebrow">SET UP YOUR SHOP</p><h2>Choose a name and link.</h2><form class="create-shop-form" @submit.prevent="create"><label><span>Shop name</span><input v-model="name" maxlength="120" required autocomplete="organization" placeholder="e.g. Sunday Market" /></label><label><span>Shop address</span><div class="slug-input"><span>{{ shopHost }}/s/</span><input v-model="slug" maxlength="80" required autocomplete="off" placeholder="sunday-market" @input="slugEdited = true" /></div><small>Use lowercase letters, numbers or hyphens.</small></label><p v-if="error" class="create-shop-error" role="alert">{{ error }}</p><button class="create-shop-submit" :disabled="busy || !name.trim() || !validSlug">{{ busy ? 'Creating…' : 'Create my shop →' }}</button></form></template>
      </section>
    </main>
    <footer class="create-shop-footer"><span>Shop management and online storefront.</span><router-link to="/">Counter home</router-link></footer>
  </div>
</template>

<style scoped>
.create-shop-page { --ink:#35272c; --muted:#7f7075; --rose:#b74e68; min-height:100vh; background:#fffaf8; color:var(--ink); }
.create-shop-header,.create-shop-footer { display:flex; align-items:center; justify-content:space-between; width:min(72rem,calc(100% - 3rem)); margin:auto; padding:1rem 0; border-bottom:1px solid #eadcdb; }
.create-shop-brand { display:flex; align-items:center; gap:.65rem; color:var(--ink); text-decoration:none; }.create-shop-brand>span { display:grid; place-items:center; width:2.25rem; height:2.25rem; border:1px solid #e4b7c1; border-radius:50%; color:var(--rose); }.create-shop-brand small { display:block; font-size:.5rem; letter-spacing:.15em; }
.create-shop-back,.create-shop-footer a,.create-shop-secondary { color:#9a465d; font-size:.75rem; font-weight:700; text-decoration:none; }
.create-shop-main { display:grid; grid-template-columns:1fr 1fr; align-items:center; gap:3rem; width:min(72rem,calc(100% - 3rem)); min-height:75vh; margin:auto; padding:3rem 0; }
.create-shop-intro h1 { font-size:clamp(2.5rem,5vw,4rem); line-height:1.05; }.create-shop-intro h1 em { color:var(--rose); font-style:normal; }.create-shop-intro>p:last-child,.create-shop-card-copy { color:var(--muted); line-height:1.7; }
.create-shop-eyebrow { color:#a44860; font-size:.65rem; font-weight:800; letter-spacing:.15em; }.create-shop-card { max-width:32rem; justify-self:end; width:100%; padding:2rem; border:1px solid #f0e2e2; border-radius:18px; background:white; box-shadow:0 20px 60px #69414812; }.create-shop-form { display:grid; gap:1rem; }.create-shop-form label>span { display:block; margin-bottom:.4rem; font-weight:700; }.create-shop-form input { width:100%; min-height:2.8rem; border:1px solid #e2d1d2; border-radius:9px; padding:.6rem; }.create-shop-form small { color:var(--muted); }.slug-input { display:flex; align-items:center; gap:.4rem; }.slug-input>span { flex:none; font-size:.72rem; color:var(--muted); }.slug-input input { min-width:0; }.create-shop-submit { display:flex; justify-content:center; width:100%; min-height:2.9rem; padding:.8rem; border:0; border-radius:9px; background:var(--rose); color:white; font-weight:750; text-decoration:none; cursor:pointer; }.create-shop-submit:disabled { opacity:.55; }.create-shop-secondary { display:block; margin-top:1rem; text-align:center; }.shop-url { display:block; overflow-wrap:anywhere; padding:.8rem; border-radius:8px; background:#fff4f1; color:#a3455c; }.shop-warning,.create-shop-error { padding:.7rem; border-radius:8px; background:#fff1f0; color:#9b414a; font-size:.75rem; }.create-shop-footer { border-top:1px solid #eadcdb; border-bottom:0; color:var(--muted); font-size:.72rem; }
@media(max-width:700px) { .create-shop-main { grid-template-columns:1fr; gap:1rem; width:calc(100% - 2rem); }.create-shop-card { justify-self:stretch; } }
</style>
