<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { tenants, users, payments, platformAdmin, health } from '../api'
import { useAuth, useToasts } from '../store'
import { rows, when } from '../utils'
import { storefrontPath } from '../storefront'

const router = useRouter()
const auth = useAuth()
const toasts = useToasts()
const shops = ref([])
const accounts = ref([])
const accountsLoading = ref(false)
const shopRequests = ref([])
const requestsLoading = ref(false)
const requestsError = ref('')
const activeShopRequest = ref(null)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const userError = ref('')
const paymentError = ref('')
const auditError = ref('')
const auditLogs = ref([])
const auditLoading = ref(false)
const auditPage = ref(1)
const auditPages = ref(1)
const auditTotal = ref(0)
const auditFilters = reactive({ tenant_id: '', actor_id: '', action: '', outcome: '', date_from: '', date_to: '' })
const search = ref('')
const userSearch = ref('')
const activeTab = ref('overview')
const showCreate = ref(false)
const newShop = ref({ name: '', slug: '' })
const ownerSelection = reactive({})
const ownerLabels = reactive({})
const newUser = reactive({ first_name: '', last_name: '', email: '', password: '' })
const creatingUser = ref(false)
const editingUserId = ref('')
const savingUser = ref(false)
const editUser = reactive({ first_name: '', last_name: '', email: '' })
const paymentTenantId = ref('')
const paymentSettings = ref(null)
const paymentLoading = ref(false)
const paymentSaving = ref(false)
const paymentForm = reactive({ secret_key: '', currency: 'GHS', callback_url: '' })
const systemStatus = ref('Checking')
const loadedAt = ref(null)
const adminTabs = [
  { id: 'overview', label: 'Overview' }, { id: 'shops', label: 'Shops' }, { id: 'requests', label: 'Shop requests' },
  { id: 'users', label: 'Users' }, { id: 'payments', label: 'Paystack' },
  { id: 'activity', label: 'System & logs' },
]
const tabIcons = { overview: '◫', shops: '▤', requests: '✉', users: '♙', payments: '$', activity: '◷' }
const activeTabLabel = computed(() => adminTabs.find((tab) => tab.id === activeTab.value)?.label || 'Overview')
const activeCount = computed(() => shops.value.filter((shop) => shop.is_active !== false).length)
const inactiveCount = computed(() => shops.value.length - activeCount.value)
const recentCount = computed(() => shops.value.filter((shop) => Date.now() - new Date(shop.created_at).getTime() < 30 * 86400000).length)
const filtered = computed(() => {
  const term = search.value.trim().toLowerCase()
  return term ? shops.value.filter((shop) => `${shop.name} ${shop.slug} ${shop.id}`.toLowerCase().includes(term)) : shops.value
})
const filteredAccounts = computed(() => {
  const term = userSearch.value.trim().toLowerCase()
  return term ? accounts.value.filter((user) => `${user.first_name} ${user.last_name} ${user.email} ${user.id}`.toLowerCase().includes(term)) : accounts.value
})
const ownerAccounts = computed(() => accounts.value.filter((account) => account.is_active !== false))

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [shopResult] = await Promise.all([tenants.list(), loadAccounts()])
    shops.value = rows(shopResult).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    await Promise.all(shops.value.map(async (shop) => {
      const owner = shop.owner || shop.owner_user || null
      let ownerUserId = owner?.id || owner?.user_id || shop.owner_user_id || shop.owner_id
      let label = owner?.name || [owner?.first_name, owner?.last_name].filter(Boolean).join(' ') || owner?.email || shop.owner_name || shop.owner_email
      if (!ownerUserId || !label) {
        try {
          const members = rows(await tenants.members(shop.id))
          const persistedOwner = members.find((member) => String(member.role).toLowerCase() === 'owner' && member.is_active !== false)
          ownerUserId = ownerUserId || persistedOwner?.user_id || persistedOwner?.user?.id
          const memberUser = persistedOwner?.user
          label = label || memberUser?.name || [memberUser?.first_name, memberUser?.last_name].filter(Boolean).join(' ') || memberUser?.email
        } catch { /* The admin owner summary fields above remain usable when membership listing is restricted. */ }
      }
      const account = ownerUserId ? accounts.value.find((item) => item.id === ownerUserId) : null
      label = label || (account ? [account.first_name, account.last_name].filter(Boolean).join(' ') || account.email : '')
      if (label) ownerLabels[shop.id] = label
      else delete ownerLabels[shop.id]
    }))
    if (!paymentTenantId.value && shops.value.length) paymentTenantId.value = shops.value[0].id
    loadedAt.value = new Date()
  } catch (e) { error.value = e.message }
  finally { loading.value = false }
  void checkSystem()
}

async function loadAccounts() {
  accountsLoading.value = true
  userError.value = ''
  try { accounts.value = rows(await users.list({ page_size: 100 })) }
  catch (e) { userError.value = e.message }
  finally { accountsLoading.value = false }
}

async function loadShopRequests() {
  requestsLoading.value = true
  requestsError.value = ''
  try { shopRequests.value = rows(await tenants.shopRequests({ status: 'pending', page: 1, page_size: 100 })) }
  catch (e) {
    requestsError.value = e.status === 404
      ? 'The backend does not yet provide GET /admin/tenant-requests. Add the shop-request API contract before enabling this queue.'
      : e.message
  } finally { requestsLoading.value = false }
}

async function checkSystem() {
  try { await health(); systemStatus.value = 'Operational' }
  catch { systemStatus.value = 'Unavailable' }
}

async function loadAuditLogs(resetPage = false) {
  if (resetPage) auditPage.value = 1
  auditLoading.value = true
  auditError.value = ''
  try {
    const response = await platformAdmin.auditLogs({
      ...Object.fromEntries(Object.entries(auditFilters).filter(([, value]) => value !== '')),
      page: auditPage.value,
      page_size: 25,
    })
    auditLogs.value = Array.isArray(response) ? response : (response?.items || response?.logs || response?.events || response?.results || [])
    auditTotal.value = Number(response?.total ?? auditLogs.value.length)
    auditPages.value = Math.max(1, Number(response?.pages ?? Math.ceil(auditTotal.value / 25)))
  } catch (e) {
    auditError.value = e.status === 404
      ? 'The connected backend returned 404 for GET /admin/audit-logs. The frontend route matches the API schema, so deploy the backend version that registers this route and confirm API_TARGET points to that instance.'
      : e.message
    auditLogs.value = []
  } finally { auditLoading.value = false }
}

function changeAuditPage(page) {
  auditPage.value = Math.max(1, Math.min(auditPages.value, page))
  void loadAuditLogs()
}

async function refreshCurrent() {
  await load()
  if (activeTab.value === 'requests') await loadShopRequests()
  if (activeTab.value === 'activity') await Promise.all([loadAuditLogs(), checkSystem()])
  if (activeTab.value === 'users') await loadAccounts()
  if (activeTab.value === 'payments') await loadPaymentSettings()
}

async function createShop() {
  saving.value = true
  error.value = ''
  try {
    const shopDetails = { name: newShop.value.name.trim(), slug: newShop.value.slug.trim().toLowerCase() }
    let created
    if (activeShopRequest.value) {
      const result = await tenants.approveShopRequest(activeShopRequest.value.id, { tenant_name: shopDetails.name, tenant_slug: shopDetails.slug, owner_user_id: ownerSelection.newShop })
      created = result?.tenant
      if (!created?.id) throw new Error('The backend did not return the created tenant for this request.')
      shopRequests.value = shopRequests.value.filter((request) => request.id !== activeShopRequest.value.id)
      toasts.push('Shop request approved and owner assigned.')
    } else {
      created = await tenants.adminCreate({ ...shopDetails, owner_user_id: ownerSelection.newShop })
      if (!created?.id) throw new Error('The backend did not return the created shop.')
      toasts.push('Shop created and owner assigned.')
    }
    shops.value = [created, ...shops.value]
    newShop.value = { name: '', slug: '' }
    ownerSelection.newShop = ''
    showCreate.value = false
    activeShopRequest.value = null
    if (!paymentTenantId.value) paymentTenantId.value = created.id
  } catch (e) { error.value = e.message }
  finally { saving.value = false }
}

async function toggleShop(shop) {
  const nextActive = shop.is_active === false
  try {
    const updated = await tenants.update(shop.id, { is_active: nextActive })
    const index = shops.value.findIndex((item) => item.id === shop.id)
    if (index >= 0) shops.value[index] = updated
    toasts.push(`${shop.name} ${nextActive ? 'activated' : 'paused'}.`)
  } catch (e) { toasts.push(e.message, 'error') }
}

async function assignOwner(shop) {
  const userId = ownerSelection[shop.id]
  if (!userId) return
  saving.value = true
  try {
    const updated = await tenants.setOwner(shop.id, userId)
    const index = shops.value.findIndex((item) => item.id === shop.id)
    if (index >= 0) {
      shops.value[index] = {
        ...shops.value[index],
        ...(updated && typeof updated === 'object' && updated.id === shop.id ? updated : {}),
        owner_user_id: userId,
      }
    }
    const account = ownerAccounts.value.find((item) => item.id === userId)
    ownerLabels[shop.id] = account ? `${account.first_name || ''} ${account.last_name || ''}`.trim() || account.email : account?.email || 'Selected account'
    toasts.push(`${ownerLabels[shop.id]} is now owner of ${shop.name}.`)
    ownerSelection[shop.id] = ''
  } catch (e) { toasts.push(`Owner assignment failed: ${e.message}`, 'error') }
  finally { saving.value = false }
}

async function setupShopRequest(request) {
  if (!ownerAccounts.value.length && !accountsLoading.value) await loadAccounts()
  activeShopRequest.value = request
  newShop.value = { name: request.shop_name || '', slug: request.requested_slug || '' }
  ownerSelection.newShop = request.user_id || ''
  showCreate.value = true
  activeTab.value = 'shops'
}

async function rejectShopRequest(request) {
  saving.value = true
  try {
    await tenants.rejectShopRequest(request.id)
    shopRequests.value = shopRequests.value.filter((item) => item.id !== request.id)
    toasts.push('Shop request declined.')
  } catch (e) { toasts.push(`Could not decline request: ${e.message}`, 'error') }
  finally { saving.value = false }
}

async function createAccount() {
  creatingUser.value = true
  userError.value = ''
  try {
    await users.create({ ...newUser })
    Object.assign(newUser, { first_name: '', last_name: '', email: '', password: '' })
    await loadAccounts()
    toasts.push('Account created.')
  } catch (e) { userError.value = e.message }
  finally { creatingUser.value = false }
}

function beginEditAccount(account) {
  editingUserId.value = account.id
  Object.assign(editUser, { first_name: account.first_name || '', last_name: account.last_name || '', email: account.email || '' })
}

async function saveAccount() {
  const userId = editingUserId.value
  if (!userId) return
  savingUser.value = true
  userError.value = ''
  try {
    const changes = { ...editUser }
    const updated = await users.update(userId, changes)
    const index = accounts.value.findIndex((account) => account.id === userId)
    if (index >= 0) accounts.value[index] = { ...accounts.value[index], ...changes, ...(updated || {}) }
    editingUserId.value = ''
    toasts.push('User details updated.')
  } catch (e) { userError.value = e.message }
  finally { savingUser.value = false }
}

async function toggleAccount(account) {
  if (account.id === auth.user?.id) return toasts.push('You cannot deactivate your signed-in super-admin account.', 'error')
  const isActive = account.is_active === false
  try {
    const response = await users.setStatus(account.id, isActive)
    const updated = response?.data || response
    const index = accounts.value.findIndex((item) => item.id === account.id)
    if (index >= 0) accounts.value[index] = { ...accounts.value[index], ...updated, is_active: updated?.is_active ?? isActive }
    toasts.push(`${account.first_name} ${account.last_name} ${isActive ? 'activated' : 'deactivated'}.`)
  } catch (e) { toasts.push(`Could not update user status: ${e.message}`, 'error') }
}

async function deleteAccount(account) {
  if (account.id === auth.user?.id) return toasts.push('You cannot delete your signed-in super-admin account.', 'error')
  if (!confirm(`Permanently delete ${account.first_name} ${account.last_name} (${account.email})? This may remove access across every shop.`)) return
  try { await users.remove(account.id); accounts.value = accounts.value.filter((item) => item.id !== account.id); toasts.push('Account deleted.') }
  catch (e) { toasts.push(e.message, 'error') }
}

async function loadPaymentSettings() {
  if (!paymentTenantId.value) return
  paymentLoading.value = true
  paymentError.value = ''
  paymentSettings.value = null
  try {
    paymentSettings.value = await payments.paystackSettingsForTenant(paymentTenantId.value)
    paymentForm.currency = paymentSettings.value?.currency || 'GHS'
    paymentForm.callback_url = paymentSettings.value?.callback_url || ''
  } catch (e) { paymentError.value = e.message }
  finally { paymentLoading.value = false }
}

async function savePaymentSettings() {
  if (!paymentTenantId.value || !paymentForm.secret_key.trim()) {
    paymentError.value = 'Select a shop and enter its Paystack secret key.'
    return
  }
  paymentSaving.value = true
  paymentError.value = ''
  try {
    paymentSettings.value = await payments.updatePaystackSettingsForTenant(paymentTenantId.value, { secret_key: paymentForm.secret_key.trim(), currency: paymentForm.currency, callback_url: paymentForm.callback_url.trim() || null })
    paymentForm.secret_key = ''
    toasts.push('Paystack settings saved for the selected shop.')
  } catch (e) { paymentError.value = e.message }
  finally { paymentSaving.value = false }
}

function setTab(tabId) {
  activeTab.value = tabId
  if (tabId === 'users') void loadAccounts()
  if (tabId === 'shops' && !accounts.value.length) void loadAccounts()
  if (tabId === 'requests') void loadShopRequests()
  if (tabId === 'payments') void loadPaymentSettings()
  if (tabId === 'activity') { void checkSystem(); void loadAuditLogs(true) }
}

async function signOut() {
  await auth.logout()
  router.push('/login')
}

onMounted(load)
</script>

<template>
  <div class="platform-portal">
    <aside class="platform-sidebar">
      <router-link to="/system/super-admin" class="platform-brand"><img class="platform-brand-mark-image" src="/icons/vendora-mark.svg" alt="" /><span>Vendora<small>PLATFORM CONSOLE</small></span></router-link>
      <p class="platform-nav-label">PLATFORM</p>
      <button v-for="tab in adminTabs" :key="tab.id" class="platform-nav-link" :class="{ active: activeTab === tab.id }" @click="setTab(tab.id)"><span>{{ tabIcons[tab.id] }}</span>{{ tab.label }}</button>
      <div class="platform-sidebar-bottom">
        <div class="platform-identity"><span class="platform-avatar">{{ (auth.user?.first_name || 'A').slice(0, 1) }}</span><span><strong>{{ auth.user?.first_name }} {{ auth.user?.last_name }}</strong><small>Super administrator</small></span></div>
        <button class="platform-signout" @click="signOut">Sign out</button>
        <router-link to="/dashboard" class="platform-return">Return to shop workspace →</router-link>
      </div>
    </aside>

    <main class="platform-main">
      <header class="platform-topbar"><div><span class="platform-breadcrumb">Platform</span><span class="platform-divider">/</span><strong>{{ activeTabLabel }}</strong></div><div class="platform-top-actions"><span class="platform-live"><i></i> System console</span><button class="btn ghost" :disabled="loading || auditLoading" @click="refreshCurrent">{{ loading || auditLoading ? 'Refreshing…' : 'Refresh data' }}</button></div></header>
      <section class="platform-content">
        <div class="platform-welcome"><div><p class="eyebrow">CONTROL CENTER</p><h1>{{ activeTabLabel }}</h1><p>Manage shops, accounts, payments, and platform operations.</p></div><button v-if="activeTab === 'shops'" class="btn" @click="showCreate = !showCreate; activeShopRequest = null">{{ showCreate ? 'Close form' : '+ Create shop' }}</button></div>
        <nav class="platform-tabs" aria-label="Super-admin sections"><button v-for="tab in adminTabs" :key="tab.id" :class="{ active: activeTab === tab.id }" @click="setTab(tab.id)">{{ tab.label }}</button></nav>
        <div v-if="error && activeTab === 'shops'" class="platform-error" role="alert">{{ error }} <button class="link" @click="load">Try again</button></div>

        <template v-if="activeTab === 'overview'">
        <section class="platform-metrics" aria-label="Platform statistics">
          <article class="platform-metric"><span class="metric-symbol">▤</span><div><small>Total shops</small><strong>{{ shops.length }}</strong><span>Across the platform</span></div></article>
          <article class="platform-metric"><span class="metric-symbol green">✓</span><div><small>Active shops</small><strong>{{ activeCount }}</strong><span>Currently available</span></div></article>
          <article class="platform-metric"><span class="metric-symbol amber">Ⅱ</span><div><small>Paused shops</small><strong>{{ inactiveCount }}</strong><span>Not publicly available</span></div></article>
          <article class="platform-metric"><span class="metric-symbol violet">↗</span><div><small>New this month</small><strong>{{ recentCount }}</strong><span>Created in the last 30 days</span></div></article>
        </section>
        <section class="platform-overview-grid"><article class="panel platform-status-card"><p class="eyebrow">SYSTEM HEALTH</p><h2><span class="platform-health-dot" :class="{ down: systemStatus === 'Unavailable' }"></span>{{ systemStatus }}</h2><p>Backend health endpoint</p><button class="platform-row-action" @click="checkSystem">Check again</button></article><article class="panel platform-status-card"><p class="eyebrow">GLOBAL ACCOUNTS</p><h2>{{ accounts.length }}</h2><p>Accounts visible to this platform role</p><button class="platform-row-action" @click="setTab('users')">Manage users →</button></article><article class="panel platform-status-card"><p class="eyebrow">PAYMENT SETUP</p><h2>{{ shops.length }} shops</h2><p>Configure each shop's Paystack credentials</p><button class="platform-row-action" @click="setTab('payments')">Open payment setup →</button></article><article class="panel platform-status-card"><p class="eyebrow">ACTIVITY</p><h2>Audit history</h2><p>Monitor platform actions and shop changes.</p><button class="platform-row-action" @click="setTab('activity')">View system activity →</button></article></section>
        </template>

        <template v-else-if="activeTab === 'shops'">
        <form v-if="showCreate" class="platform-create panel" @submit.prevent="createShop"><div><p class="eyebrow">{{ activeShopRequest ? 'APPROVE REQUEST' : 'NEW TENANT' }}</p><h2>{{ activeShopRequest ? 'Create the requested shop' : 'Create a shop workspace' }}</h2><p v-if="activeShopRequest" class="platform-muted">The requester will be assigned as its owner.</p></div><label>Shop name<input v-model="newShop.name" required maxlength="120" placeholder="Example: Northside Market" /></label><label>Shop URL slug<input v-model="newShop.slug" required minlength="2" maxlength="80" pattern="[a-zA-Z0-9]+(-[a-zA-Z0-9]+)*" placeholder="northside-market" /></label><label>Assign an owner<select v-model="ownerSelection.newShop" required><option value="">{{ accountsLoading ? 'Loading accounts...' : ownerAccounts.length ? 'Select an account' : 'No active accounts' }}</option><option v-for="account in ownerAccounts" :key="account.id" :value="account.id">{{ account.first_name }} {{ account.last_name }} · {{ account.email }}</option></select></label><button class="btn" :disabled="saving || accountsLoading || !ownerSelection.newShop">{{ saving ? 'Creating…' : activeShopRequest ? 'Create shop and approve' : 'Create shop' }}</button></form>

        <div v-if="userError && activeTab === 'shops'" class="platform-error" role="alert">Could not load accounts for owner assignment: {{ userError }} <button class="link" @click="loadAccounts">Try again</button></div>

        <section id="tenant-directory" class="platform-directory panel">
          <div class="platform-directory-head"><div><p class="eyebrow">TENANT MANAGEMENT</p><h2>Shop directory</h2><p>Tenant records returned by the backend for this super-admin account.</p></div><label class="platform-search"><span>⌕</span><input v-model="search" type="search" placeholder="Search shops" aria-label="Search shops" /></label></div>
          <div class="platform-table-wrap"><table class="platform-table"><thead><tr><th>Shop</th><th>Storefront</th><th>Status</th><th>Created</th><th>Assign owner</th><th>Actions</th></tr></thead>
            <tbody v-if="filtered.length"><tr v-for="shop in filtered" :key="shop.id"><td><span class="platform-shop-avatar">{{ shop.name?.slice(0, 1)?.toUpperCase() || 'S' }}</span><span class="platform-shop-name"><strong>{{ shop.name }}</strong><small>{{ shop.slug }}</small></span></td><td><a v-if="shop.slug && shop.is_active !== false" :href="storefrontPath(shop.slug)" target="_blank" rel="noopener noreferrer">Open storefront ↗</a><span v-else class="platform-muted">Unavailable</span></td><td><span class="platform-status" :class="shop.is_active === false ? 'paused' : 'active'"><i></i>{{ shop.is_active === false ? 'Paused' : 'Active' }}</span></td><td>{{ when(shop.created_at) }}</td><td><div class="platform-owner-control"><select v-model="ownerSelection[shop.id]" aria-label="Select shop owner"><option value="">{{ accountsLoading ? 'Loading accounts...' : ownerAccounts.length ? 'Select account' : 'No active accounts' }}</option><option v-for="account in ownerAccounts" :key="account.id" :value="account.id">{{ account.first_name }} {{ account.last_name }} · {{ account.email }}</option></select><button class="platform-row-action" :disabled="!ownerSelection[shop.id] || saving || accountsLoading" @click="assignOwner(shop)">Set owner</button><small v-if="ownerLabels[shop.id]">Owner: {{ ownerLabels[shop.id] }}</small></div></td><td><button class="platform-row-action" @click="toggleShop(shop)">{{ shop.is_active === false ? 'Activate' : 'Pause shop' }}</button></td></tr></tbody>
            <tbody v-else><tr><td colspan="6" class="platform-empty">{{ loading ? 'Loading shops…' : 'No shops match your search.' }}</td></tr></tbody>
          </table></div>
          <footer class="platform-directory-footer"><span>{{ filtered.length }} of {{ shops.length }} shops</span><span v-if="loadedAt">Last updated {{ when(loadedAt) }}</span></footer>
        </section>
        </template>

        <template v-else-if="activeTab === 'requests'">
          <div v-if="requestsError" class="platform-error" role="alert">{{ requestsError }} <button class="link" @click="loadShopRequests">Try again</button></div>
          <section class="platform-directory panel">
            <div class="platform-directory-head"><div><p class="eyebrow">SHOP ONBOARDING</p><h2>Shop requests</h2><p>Review requests and create approved shops with the requester assigned as owner.</p></div><button class="btn ghost" :disabled="requestsLoading" @click="loadShopRequests">{{ requestsLoading ? 'Loading...' : 'Refresh requests' }}</button></div>
            <div class="platform-table-wrap"><table class="platform-table"><thead><tr><th>Requested shop</th><th>Requester</th><th>Details</th><th>Submitted</th><th>Actions</th></tr></thead><tbody v-if="shopRequests.length"><tr v-for="request in shopRequests" :key="request.id"><td><span class="platform-shop-name"><strong>{{ request.shop_name }}</strong><small>/s/{{ request.requested_slug }}</small></span></td><td><span class="platform-shop-name"><strong>{{ request.user_name || request.user_email || request.user_id }}</strong><small v-if="request.user_email && request.user_name">{{ request.user_email }}</small></span></td><td>{{ request.message || '—' }}</td><td>{{ when(request.created_at) }}</td><td><div class="platform-user-actions"><button class="platform-row-action" :disabled="saving" @click="setupShopRequest(request)">Set up shop</button><button class="platform-row-action danger" :disabled="saving" @click="rejectShopRequest(request)">Decline</button></div></td></tr></tbody><tbody v-else><tr><td colspan="5" class="platform-empty">{{ requestsLoading ? 'Loading requests...' : 'No pending shop requests.' }}</td></tr></tbody></table></div>
            <footer class="platform-directory-footer"><span>{{ shopRequests.length }} pending requests</span></footer>
          </section>
        </template>

        <template v-else-if="activeTab === 'users'">
          <div v-if="userError" class="platform-error" role="alert">{{ userError }} <button class="link" @click="loadAccounts">Try again</button></div>
          <form class="platform-user-create panel" @submit.prevent="createAccount"><div><p class="eyebrow">GLOBAL USER MANAGEMENT</p><h2>Create an account</h2></div><label>First name<input v-model="newUser.first_name" required maxlength="80" /></label><label>Last name<input v-model="newUser.last_name" required maxlength="80" /></label><label>Email<input v-model="newUser.email" type="email" required maxlength="254" /></label><label>Temporary password<input v-model="newUser.password" type="password" required minlength="8" autocomplete="new-password" /></label><button class="btn" :disabled="creatingUser">{{ creatingUser ? 'Creating…' : 'Create account' }}</button></form>
          <form v-if="editingUserId" class="platform-user-edit panel" @submit.prevent="saveAccount"><div><p class="eyebrow">EDIT ACCOUNT</p><h2>Update user details</h2></div><label>First name<input v-model="editUser.first_name" required maxlength="80" /></label><label>Last name<input v-model="editUser.last_name" required maxlength="80" /></label><label>Email<input v-model="editUser.email" type="email" required maxlength="254" /></label><div class="platform-user-edit-actions"><button class="btn" :disabled="savingUser">{{ savingUser ? 'Saving…' : 'Save changes' }}</button><button type="button" class="btn ghost" @click="editingUserId = ''">Cancel</button></div></form>
          <section class="platform-directory panel"><div class="platform-directory-head"><div><p class="eyebrow">USER DIRECTORY</p><h2>All accounts</h2><p>Global user access is controlled by backend super-admin authorization.</p></div><label class="platform-search"><span>⌕</span><input v-model="userSearch" type="search" placeholder="Search users" aria-label="Search users" /></label></div><div class="platform-table-wrap"><table class="platform-table"><thead><tr><th>User</th><th>Roles</th><th>Status</th><th>Account ID</th><th>Actions</th></tr></thead><tbody v-if="filteredAccounts.length"><tr v-for="account in filteredAccounts" :key="account.id"><td><span class="platform-shop-name"><strong>{{ account.first_name }} {{ account.last_name }}</strong><small>{{ account.email }}</small></span></td><td>{{ (account.roles || []).map((role) => typeof role === 'string' ? role : role.name).join(', ') || account.tenant_role || 'Customer' }}</td><td><span class="platform-status" :class="account.is_active === false ? 'paused' : 'active'"><i></i>{{ account.is_active === false ? 'Inactive' : 'Active' }}</span></td><td><code>{{ account.id }}</code></td><td><div class="platform-user-actions"><button class="platform-row-action" @click="beginEditAccount(account)">Edit</button><button class="platform-row-action" :disabled="account.id === auth.user?.id" @click="toggleAccount(account)">{{ account.is_active === false ? 'Activate' : 'Deactivate' }}</button><button class="platform-row-action danger" :disabled="account.id === auth.user?.id" @click="deleteAccount(account)">Delete</button></div></td></tr></tbody><tbody v-else><tr><td colspan="5" class="platform-empty">No accounts found.</td></tr></tbody></table></div></section>
        </template>

        <template v-else-if="activeTab === 'payments'">
          <div v-if="paymentError" class="platform-error" role="alert">{{ paymentError }} <button class="link" @click="loadPaymentSettings">Retry</button></div>
          <section class="panel platform-payment-panel"><div><p class="eyebrow">SHOP PAYMENT CONFIGURATION</p><h2>Paystack credentials</h2><p class="platform-muted">Credentials are sent directly to the backend and should be stored encrypted. The backend must authorize this cross-shop action for super admins.</p></div><label class="platform-control">Shop<select v-model="paymentTenantId" @change="loadPaymentSettings"><option value="">Select a shop</option><option v-for="shop in shops" :key="shop.id" :value="shop.id">{{ shop.name }} · {{ shop.slug }}</option></select></label><p v-if="paymentSettings" class="notice" role="status">{{ paymentSettings.configured ? paymentSettings.is_active ? 'Paystack is active for this shop.' : 'Credentials saved; Paystack is inactive.' : 'Paystack is not configured for this shop.' }}</p><label class="platform-control">Secret key<input v-model="paymentForm.secret_key" type="password" autocomplete="new-password" placeholder="Enter key to configure or rotate" /></label><label class="platform-control">Settlement currency<select v-model="paymentForm.currency"><option v-for="currency in ['GHS','NGN','ZAR','USD']" :key="currency" :value="currency">{{ currency }}</option></select></label><label class="platform-control">Payment callback URL<input v-model="paymentForm.callback_url" type="url" placeholder="https://your-shop.example/payment/callback" /></label><button class="btn" :disabled="paymentSaving || paymentLoading || !paymentTenantId" @click="savePaymentSettings">{{ paymentSaving ? 'Saving securely…' : 'Save Paystack settings' }}</button></section>
        </template>

        <template v-else-if="activeTab === 'activity'">
          <section class="platform-overview-grid platform-activity-summary"><article class="panel platform-status-card"><p class="eyebrow">API HEALTH</p><h2><span class="platform-health-dot" :class="{ down: systemStatus === 'Unavailable' }"></span>{{ systemStatus }}</h2><p>Checked from the backend health endpoint.</p><button class="platform-row-action" @click="checkSystem">Check again</button></article><article class="panel platform-status-card"><p class="eyebrow">AUDIT EVENTS</p><h2>{{ auditTotal }}</h2><p>Events available to this super-admin account.</p></article></section>
          <div v-if="auditError" class="platform-error" role="alert">{{ auditError }} <button class="link" @click="loadAuditLogs">Try again</button></div>
          <section class="platform-directory panel platform-audit-panel">
            <div class="platform-directory-head"><div><p class="eyebrow">PLATFORM MONITORING</p><h2>Audit log</h2><p>Review administrative actions across shops.</p></div><button class="btn ghost" :disabled="auditLoading" @click="loadAuditLogs">{{ auditLoading ? 'Loading…' : 'Refresh logs' }}</button></div>
            <form class="platform-audit-filters" @submit.prevent="loadAuditLogs(true)"><label>Shop ID<input v-model="auditFilters.tenant_id" placeholder="Filter by tenant ID" /></label><label>Actor ID<input v-model="auditFilters.actor_id" placeholder="Filter by user ID" /></label><label>Action<input v-model="auditFilters.action" placeholder="e.g. user.updated" /></label><label>Outcome<select v-model="auditFilters.outcome"><option value="">Any outcome</option><option value="success">Success</option><option value="failure">Failure</option></select></label><label>From<input v-model="auditFilters.date_from" type="date" /></label><label>To<input v-model="auditFilters.date_to" type="date" /></label><button class="btn" :disabled="auditLoading">Apply filters</button><button type="button" class="btn ghost" :disabled="auditLoading" @click="Object.assign(auditFilters, { tenant_id: '', actor_id: '', action: '', outcome: '', date_from: '', date_to: '' }); loadAuditLogs(true)">Clear</button></form>
            <div class="platform-table-wrap"><table class="platform-table platform-audit-table"><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Shop</th><th>Target</th><th>Outcome</th><th>Details</th></tr></thead><tbody v-if="auditLogs.length"><tr v-for="(entry, index) in auditLogs" :key="entry.id || `${entry.timestamp}-${index}`"><td>{{ when(entry.timestamp) }}</td><td><span class="platform-shop-name"><strong>{{ entry.actor_display_name || entry.actor_email || entry.actor_id || 'System' }}</strong><small v-if="entry.actor_display_name && entry.actor_email">{{ entry.actor_email }}</small></span></td><td><code>{{ entry.action }}</code></td><td>{{ entry.tenant_name || entry.tenant_id || 'Platform' }}</td><td>{{ [entry.target_type, entry.target_id].filter(Boolean).join(' · ') || '—' }}</td><td><span class="platform-status" :class="['failure','failed','error'].includes(String(entry.outcome || '').toLowerCase()) ? 'paused' : 'active'"><i></i>{{ entry.outcome || 'Recorded' }}</span></td><td><details v-if="entry.metadata"><summary>View</summary><pre>{{ JSON.stringify(entry.metadata, null, 2) }}</pre></details><span v-else class="platform-muted">—</span></td></tr></tbody><tbody v-else><tr><td colspan="7" class="platform-empty">{{ auditLoading ? 'Loading audit events…' : 'No audit events match these filters.' }}</td></tr></tbody></table></div>
            <footer class="platform-directory-footer"><span>{{ auditTotal }} events · page {{ auditPage }} of {{ auditPages }}</span><div class="platform-pagination"><button class="platform-row-action" :disabled="auditLoading || auditPage <= 1" @click="changeAuditPage(auditPage - 1)">Previous</button><button class="platform-row-action" :disabled="auditLoading || auditPage >= auditPages" @click="changeAuditPage(auditPage + 1)">Next</button></div></footer>
          </section>
        </template>
        <p class="platform-security-note"><strong>Platform access</strong> Actions are sent to the backend using your super-admin session. Backend authorization remains the source of truth for what you can see and change.</p>
      </section>
    </main>
  </div>
</template>

<style scoped>
.platform-portal{--platform-ink:#241f2b;--platform-muted:#85808d;--platform-line:#ece9ef;--platform-accent:#a8405b;box-sizing:border-box;display:grid;grid-template-columns:15.5rem minmax(0,1fr);grid-template-rows:minmax(100vh,auto);min-height:100vh;background:#f8f8fa;color:var(--platform-ink);font-family:Inter,"DM Sans",system-ui,sans-serif}
.platform-portal *{box-sizing:border-box}
.platform-sidebar{position:sticky;top:0;grid-column:1;grid-row:1;display:flex;height:100vh;flex-direction:column;padding:1.4rem 1rem;border-right:1px solid var(--platform-line);background:#fff}
.platform-brand{display:flex;align-items:center;gap:.7rem;padding:.15rem .45rem 2.2rem;color:var(--platform-ink);font-weight:800;text-decoration:none}
.platform-brand-mark{display:grid;width:2.35rem;height:2.35rem;place-items:center;border-radius:12px;background:#a8405b;color:#fff;font:800 1.1rem Georgia}
.platform-brand-mark-image{display:block;width:2.35rem;height:2.35rem;object-fit:contain}
.platform-brand small,.platform-identity small{display:block;margin-top:.2rem;color:var(--platform-muted);font-size:.58rem;font-weight:700;letter-spacing:.11em}
.platform-nav-label,.platform-portal .eyebrow{margin:0 0 .6rem;color:#a39da9;font-size:.6rem;font-weight:800;letter-spacing:.14em}
.platform-nav-link{display:flex;width:100%;align-items:center;gap:.7rem;margin:.15rem 0;padding:.7rem .75rem;border:0;border-radius:9px;background:transparent;color:#67616e;font:inherit;font-size:.78rem;text-align:left;cursor:pointer}
.platform-nav-link>span{width:1rem;color:#928b98;text-align:center}
.platform-nav-link.active{background:#f8ecef;color:var(--platform-accent);font-weight:750}
.platform-nav-link.active>span{color:var(--platform-accent)}
.platform-sidebar-bottom{display:grid;gap:.8rem;margin-top:auto;padding:.9rem .35rem 0;border-top:1px solid var(--platform-line)}
.platform-identity{display:flex;align-items:center;gap:.65rem;font-size:.72rem}
.platform-identity strong{display:block}
.platform-avatar,.platform-shop-avatar{display:grid;flex:none;place-items:center;width:2rem;height:2rem;border-radius:50%;background:#f5e5e9;color:var(--platform-accent);font-weight:800}
.platform-signout,.platform-return{padding:.35rem 0;border:0;background:transparent;color:#746d79;font:inherit;font-size:.7rem;text-align:left;text-decoration:none;cursor:pointer}
.platform-return{color:var(--platform-accent)}
.platform-main{grid-column:2;grid-row:1;min-width:0;min-height:100vh;margin:0;padding:0;background:#f8f8fa}
.platform-topbar{position:sticky;z-index:2;top:0;display:flex;min-height:4rem;align-items:center;justify-content:space-between;gap:1rem;padding:.7rem 2rem;border-bottom:1px solid var(--platform-line);background:#ffffffed;backdrop-filter:blur(12px);font-size:.72rem}
.platform-breadcrumb{color:var(--platform-muted)}.platform-divider{margin:0 .6rem;color:#c8c3cb}.platform-top-actions{display:flex;align-items:center;gap:1rem}.platform-live{display:flex;align-items:center;gap:.45rem;color:#66606d;font-size:.67rem}.platform-live i,.platform-status i{width:.45rem;height:.45rem;border-radius:50%;background:#51a779}
.platform-content{display:grid;width:min(1480px,100%);gap:1.25rem;margin:0 auto;padding:2.2rem}
.platform-welcome{display:flex;align-items:center;justify-content:space-between;gap:1rem}.platform-welcome .eyebrow{color:var(--platform-accent)}.platform-welcome h1{margin:0;font:750 clamp(1.5rem,2vw,2rem) Georgia,serif;letter-spacing:-.035em}.platform-welcome p:last-child,.platform-directory-head p:last-child{margin:.4rem 0 0;color:var(--platform-muted);font-size:.75rem}
.platform-tabs{display:none}
.platform-create{display:flex;align-items:end;flex-wrap:wrap;gap:1rem;padding:1rem}.platform-create>div{margin-right:auto}.platform-create h2,.platform-directory h2{margin:0;font:700 1.1rem Georgia,serif}.platform-create label{display:grid;gap:.35rem;color:#5e5864;font-size:.68rem;font-weight:700}.platform-create input,.platform-create select,.platform-search input,.platform-owner-control select,.platform-control select,.platform-control input,.platform-user-create input,.platform-user-edit input{min-height:2.4rem;padding:.5rem .65rem;border:1px solid #e4e0e8;border-radius:8px;background:#fff;font:inherit}.platform-create input{min-width:12rem}.platform-create .btn{white-space:nowrap}
.platform-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.85rem}.platform-metric{display:flex;align-items:flex-start;gap:.8rem;padding:1.05rem;border:1px solid var(--platform-line);border-radius:12px;background:#fff}.metric-symbol{display:grid;width:2.2rem;height:2.2rem;place-items:center;border-radius:9px;background:#f8ecef;color:var(--platform-accent)}.metric-symbol.green{background:#eaf5ee;color:#3d8e62}.metric-symbol.amber{background:#fff4df;color:#ac7824}.metric-symbol.violet{background:#f0edfa;color:#7561b3}.platform-metric small,.platform-metric strong,.platform-metric div>span{display:block}.platform-metric small{color:#78727e;font-size:.68rem}.platform-metric strong{margin:.18rem 0;font:750 1.5rem Georgia,serif}.platform-metric div>span{color:#a19ba5;font-size:.6rem}
.platform-overview-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.85rem}.platform-status-card{display:grid;align-content:start;justify-items:start;gap:.4rem;padding:1rem}.platform-status-card .eyebrow{margin:0;color:var(--platform-accent)}.platform-status-card h2{display:flex;align-items:center;gap:.5rem;margin:0;font:750 1.1rem Georgia,serif}.platform-status-card p:not(.eyebrow){margin:0 0 .35rem;color:var(--platform-muted);font-size:.68rem;line-height:1.55}.platform-health-dot{width:.55rem;height:.55rem;border-radius:50%;background:#51a779}.platform-health-dot.down{background:#c84b4b}
.panel{border:1px solid var(--platform-line);border-radius:13px;background:#fff}.platform-directory{overflow:hidden}.platform-directory-head{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:1.2rem 1.3rem}.platform-directory-head .eyebrow{color:var(--platform-accent)}.platform-directory-head p:last-child{font-size:.68rem}.platform-search{display:flex;min-width:15rem;align-items:center;gap:.5rem;padding:0 .6rem;border:1px solid #e4e0e8;border-radius:8px;color:#938c99}.platform-search input{width:100%;border:0;outline:0}
.platform-table-wrap{overflow:auto}.platform-table{width:100%;border-collapse:collapse;font-size:.68rem}.platform-table th,.platform-table td{padding:.8rem 1rem;border-top:1px solid #f0edf2;text-align:left;white-space:nowrap}.platform-table th{background:#fbfafc;color:#8c8692;font-size:.58rem;letter-spacing:.07em;text-transform:uppercase}.platform-table td:first-child{align-items:center}.platform-table td:first-child:not(:has(.platform-shop-name)){display:flex}.platform-shop-name strong,.platform-shop-name small{display:block}.platform-shop-name small{margin-top:.2rem;color:var(--platform-muted);font-size:.6rem}.platform-status{display:inline-flex;align-items:center;gap:.4rem;padding:.35rem .55rem;border-radius:99px;background:#edf7f0;color:#46825d;font-size:.6rem;font-weight:700}.platform-status.paused{background:#fff3e2;color:#a2732e}.platform-status.paused i{background:#d39a3e}.platform-table a,.platform-row-action{color:var(--platform-accent);font:inherit;font-size:.65rem;font-weight:700;text-decoration:none}.platform-row-action{padding:.35rem .55rem;border:1px solid #ead5dc;border-radius:7px;background:#fff;cursor:pointer}.platform-row-action:disabled{opacity:.5;cursor:not-allowed}.platform-row-action.danger{color:#a33f48;border-color:#eed2d4}.platform-table code{color:#847d89;font-size:.58rem}.platform-muted,.platform-empty{color:var(--platform-muted)}.platform-empty{padding:2rem!important;text-align:center!important}.platform-directory-footer{display:flex;justify-content:space-between;padding:.8rem 1rem;border-top:1px solid #f0edf2;color:var(--platform-muted);font-size:.62rem}
.platform-security-note{margin:0;color:#8a8490;font-size:.65rem;line-height:1.6}.platform-security-note strong{color:#625c68}.platform-error{padding:.7rem .9rem;border:1px solid #f0c7c5;border-radius:8px;background:#fff2f1;color:#9d3d39;font-size:.72rem}.platform-error .link{margin-left:.5rem;color:inherit}
.platform-user-create,.platform-user-edit{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));align-items:end;gap:.85rem;padding:1rem}.platform-user-create>div,.platform-user-edit>div:first-child{grid-column:1/-1}.platform-user-create label,.platform-user-edit label,.platform-control{display:grid;gap:.35rem;color:#5e5864;font-size:.68rem;font-weight:700}.platform-user-edit-actions,.platform-user-actions{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem}.platform-owner-control{display:grid;min-width:12rem;gap:.35rem}.platform-owner-control select{max-width:15rem;font-size:.62rem}.platform-payment-panel{display:grid;max-width:46rem;gap:1rem;padding:1.3rem}.platform-payment-panel h2{margin:0;font:700 1.2rem Georgia,serif}.platform-payment-panel .eyebrow{margin:0 0 .4rem;color:var(--platform-accent)}.platform-payment-panel .notice{margin:0}.platform-payment-panel .btn{justify-self:start}.platform-log-note{grid-column:span 2}
@media(max-width:1200px){.platform-overview-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.platform-user-create,.platform-user-edit{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:1000px){.platform-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.platform-create{align-items:stretch;flex-direction:column}.platform-create>div{margin-right:0}.platform-create label,.platform-create input,.platform-create select{width:100%}.platform-owner-control select{max-width:100%}}
@media(max-width:700px){.platform-portal{grid-template-columns:1fr;grid-template-rows:auto auto}.platform-sidebar{position:relative;grid-column:1;grid-row:1;height:auto;padding:.7rem 1rem}.platform-main{grid-column:1;grid-row:2;min-height:0}.platform-brand{padding:.2rem .3rem .65rem}.platform-sidebar>.platform-nav-label,.platform-sidebar>.platform-nav-link,.platform-sidebar-bottom{display:none}.platform-tabs{display:flex;gap:.35rem;overflow:auto;padding:.3rem 0 .55rem}.platform-tabs button{flex:none;padding:.5rem .7rem;border:1px solid var(--platform-line);border-radius:99px;background:#fff;color:#67616e;font:inherit;font-size:.68rem}.platform-tabs button.active{border-color:#f0d5dd;background:#f8ecef;color:var(--platform-accent);font-weight:750}.platform-topbar{padding:.7rem 1rem}.platform-top-actions .platform-live{display:none}.platform-content{padding:1.2rem .8rem}.platform-welcome{align-items:flex-start;flex-direction:column}.platform-metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:.55rem}.platform-metric{padding:.75rem}.platform-overview-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.platform-directory-head{align-items:stretch;flex-direction:column;padding:.9rem}.platform-search{min-width:0}.platform-table{min-width:850px}.platform-directory-footer{gap:.5rem;flex-wrap:wrap}.platform-user-create,.platform-user-edit{grid-template-columns:1fr}.platform-user-create>div,.platform-user-edit>div:first-child{grid-column:auto}.platform-log-note{grid-column:auto}}
.platform-audit-panel .platform-directory-head>.btn{white-space:nowrap}.platform-audit-filters{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));align-items:end;gap:.75rem;padding:1rem 1.2rem;border-top:1px solid #f0edf2}.platform-audit-filters label{display:grid;gap:.35rem;color:#5e5864;font-size:.65rem;font-weight:700}.platform-audit-filters input,.platform-audit-filters select{width:100%;min-width:0;min-height:2.35rem;padding:.45rem .55rem;border:1px solid #e4e0e8;border-radius:8px;background:#fff;font:inherit;font-size:.68rem}.platform-audit-table{min-width:1000px}.platform-audit-table td code{white-space:normal}.platform-audit-table details{position:relative}.platform-audit-table summary{color:var(--platform-accent);cursor:pointer}.platform-audit-table pre{position:absolute;z-index:3;right:0;width:min(26rem,70vw);max-height:18rem;overflow:auto;padding:.8rem;border:1px solid var(--platform-line);border-radius:8px;background:#fff;box-shadow:0 12px 28px #251d2a20;font-size:.62rem;white-space:pre-wrap}.platform-activity-summary{grid-template-columns:repeat(2,minmax(0,1fr))}.platform-pagination{display:flex;gap:.5rem}
@media(max-width:700px){.platform-audit-filters{grid-template-columns:repeat(2,minmax(0,1fr));padding:.8rem}}
</style>
