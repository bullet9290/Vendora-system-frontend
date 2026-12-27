<script setup>
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth, useCart, useTenant, useToasts } from './store'
import { health, payments } from './api'
import { tokens } from './api/client'
import { setCurrency, shopName } from './utils'
import { storefrontPath } from './storefront'
import { storefrontConfigForTenant } from './storefrontConfig'

const route = useRoute()
const router = useRouter()
const auth = useAuth()
const cart = useCart()
const tenant = useTenant()
const toasts = useToasts()
const menu = ref(false)
const offline = ref(false)
const mpHeaderSearch = ref('')
const year = new Date().getFullYear()
function submitMpSearch() {
  const q = mpHeaderSearch.value.trim()
  router.push(q ? { path: shopPath('/products'), query: { search: q } } : shopPath('/products'))
}
const currentSlug = computed(() => route.params.storeSlug || tenant.storefront?.slug || tenant.active?.slug || '')
const shopPath = (suffix = '') => storefrontPath(currentSlug.value, suffix)
const storefrontCustomer = computed(() => auth.signedIn && (!tenant.storefront || tokens.tenantId === tenant.storefront.id))
const accountLink = computed(() => route.meta.storefront
  ? storefrontCustomer.value ? shopPath('/account') : { path: '/login', query: { next: route.fullPath } }
  : '/account')
const brandName = computed(() => tenant.storefront?.name || tenant.active?.name || shopName)
const storefrontConfig = computed(() => storefrontConfigForTenant(tenant.storefront || tenant.active))
const footerSocials = computed(() => [
  ['Instagram', storefrontConfig.value.footerInstagram],
  ['Facebook', storefrontConfig.value.footerFacebook],
  ['TikTok', storefrontConfig.value.footerTikTok],
  ['WhatsApp', storefrontConfig.value.footerWhatsApp],
].flatMap(([name, value]) => {
  try {
    const url = new URL(value)
    return ['https:', 'http:'].includes(url.protocol) ? [{ name, url: url.href }] : []
  } catch { return [] }
}))
const footerLocationUrl = computed(() => storefrontConfig.value.footerLocation
  ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(storefrontConfig.value.footerLocation)}`
  : '')
watch(() => storefrontConfig.value.currency, (value) => setCurrency(value), { immediate: true })
const initials = computed(() => `${auth.user?.first_name?.[0] || ''}${auth.user?.last_name?.[0] || ''}`.toUpperCase())
const groups = computed(() => auth.isStaff ? [
  { title: 'Workspace', links: [['/dashboard', 'Overview', '◫'], ['/sell', 'New sale', '+'], ['/sales', 'Sales', '↗']] },
  { title: 'Manage', links: [['/workspaces', 'Workspaces', '▧'], ['/products', 'Products', '▦'], ['/services', 'Services', '✦'], ['/categories', 'Categories', '◈'], ['/discounts', 'Discounts', '%'], ['/team', 'Team', '♧'], ['/settings/payments', 'Payments', '◎']] },
  { title: 'System', links: [['/system/health', 'System health', '◉']] },
  { title: 'Customer experience', links: [[storefrontPath(tenant.active?.slug || tenant.storefront?.slug), 'Online shop', '⌂'], ['/create-shop', 'Request a shop', '+']] },
] : [{ title: 'Discover', links: [['/', 'Vendora home', '⌂'], ['/create-shop', 'Request a shop', '+']] }])
const pageTitle = computed(() => route.path === '/settings/storefront' ? 'Storefront appearance' : groups.value.flatMap((group) => group.links).find(([to]) => route.path === to)?.[1] ||
  ({ '/cart': 'Basket', '/notifications': 'Notifications', '/account': 'Account', '/settings/payments': 'Payment settings' }[route.path]) ||
  (route.path.startsWith('/sales/') ? 'Sale details' : 'Your account'))

const check = () => health().then(() => (offline.value = false), () => (offline.value = true))
check()
const timer = setInterval(() => { check(); auth.refreshUnread() }, 60000)
onBeforeUnmount(() => clearInterval(timer))
watch(() => route.fullPath, () => { menu.value = false; auth.refreshUnread() })
watch(() => [auth.isStaff, auth.isSuperAdmin, route.meta.storefront, route.meta.superAdmin], async ([isStaff, isSuperAdmin, isStorefront, isSuperAdminRoute]) => {
  if (!isStaff || isSuperAdmin || isStorefront || isSuperAdminRoute) return
  try {
    await tenant.load()
    if (tenant.activeId) await tenant.loadPaymentSettings()
  } catch (e) { toasts.push(`Shop settings could not be loaded: ${e.message}`, 'error') }
}, { immediate: true })
watch(() => tenant.activeId, async (id) => {
  if (!id || !auth.isStaff || route.meta.superAdmin) return
  try { await tenant.loadPaymentSettings() } catch (e) { toasts.push(`Shop payment settings could not be loaded: ${e.message}`, 'error') }
})

async function signOut() {
  const storefrontHome = route.meta.storefront
    ? storefrontPath(route.params.storeSlug || tenant.storefront?.slug || tenant.active?.slug)
    : null
  await auth.logout()
  if (storefrontHome) {
    await cart.load()
    router.push(storefrontHome)
  } else router.push('/login')
}
async function switchTenant(event) {
  const nextId = event.target.value
  const next = tenant.items.find((item) => item.id === nextId)
  if (!next || nextId === tenant.activeId) return
  await auth.logout()
  tenant.setActive(nextId)
  toasts.push(`Shop changed to ${next.name}. Sign in to manage it.`)
  router.push({ path: '/login', query: { next: '/dashboard', workspace: next.name } })
}
</script>

<template>
  <p v-if="offline" class="offline" role="alert">The server is not responding. Changes can't be saved right now.</p>
  <router-view v-if="route.meta.superAdmin || route.meta.bare || route.meta.platform" :key="route.path" />
  <div v-else-if="route.meta.storefront || !auth.isStaff" class="storefront-shell" :class="{ 'storefront-marketplace': storefrontConfig.layout === 'marketplace' }" :style="{ '--storefront-accent': storefrontConfig.accent, '--storefront-bg': storefrontConfig.background, '--storefront-secondary': storefrontConfig.secondary, '--storefront-text': storefrontConfig.text, '--storefront-font': storefrontConfig.font, '--storefront-button-radius': storefrontConfig.buttonShape === 'pill' ? '999px' : storefrontConfig.buttonShape === 'square' ? '3px' : '10px', '--storefront-catalog-bg': storefrontConfig.catalogBackground, '--storefront-card-bg': storefrontConfig.productCardBackground, '--storefront-card-radius': `${storefrontConfig.productCardRadius}px`, '--storefront-columns': storefrontConfig.catalogColumns, '--storefront-footer-bg': storefrontConfig.footerBackground }">
    <template v-if="storefrontConfig.layout === 'marketplace'">
      <header class="mp-topbar">
        <div class="mp-topbar-inner">
          <router-link :to="shopPath()" class="mp-brand" :aria-label="`${brandName} home`">
            <img v-if="storefrontConfig.logoUrl" class="mp-brand-img" :src="storefrontConfig.logoUrl" alt="" />
            <span v-else class="mp-brand-mark" aria-hidden="true">{{ brandName.slice(0, 1) }}</span>
            <span><strong>{{ brandName }}</strong><small>{{ storefrontConfig.heroEyebrow }}</small></span>
          </router-link>
          <form class="mp-header-search" @submit.prevent="submitMpSearch">
            <input v-model="mpHeaderSearch" type="search" placeholder="Search for products, ideas and more" aria-label="Search products" />
            <button type="submit" aria-label="Search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg></button>
          </form>
          <nav class="mp-header-nav" aria-label="Shop">
            <router-link :to="shopPath()" exact-active-class="mp-nav-active">Home</router-link>
            <router-link :to="shopPath('/products')" active-class="mp-nav-active">Shop</router-link>
            <router-link :to="shopPath('/categories')" active-class="mp-nav-active">Collections</router-link>
            <router-link :to="shopPath('/track')" active-class="mp-nav-active">Track</router-link>
          </nav>
          <div class="mp-header-actions">
            <router-link :to="accountLink" class="mp-icon-btn" :aria-label="storefrontCustomer ? 'Account' : 'Sign in'"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.6" /><path d="M4.8 20c.7-3.5 3.2-5.3 7.2-5.3s6.5 1.8 7.2 5.3" /></svg></router-link>
            <router-link :to="shopPath('/cart')" class="mp-icon-btn mp-bag-btn" aria-label="Basket"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l1 12H4L5 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></svg><span v-if="cart.count" class="mp-bag-count">{{ cart.count }}</span></router-link>
            <button v-if="auth.signedIn" class="mp-signout-btn" @click="signOut">{{ storefrontCustomer ? 'Sign out' : 'Switch' }}</button>
          </div>
        </div>
      </header>
      <main class="store-main" :class="{ 'store-main-home': route.meta.storefront && route.path === shopPath() }" :style="{ fontFamily: storefrontConfig.font }"><router-view :key="route.fullPath" /></main>
      <footer class="mp-footer">
        <div class="mp-footer-inner">
          <span>© {{ year }} {{ brandName }}. {{ storefrontConfig.footerNote }}</span>
          <div class="mp-footer-links">
            <router-link :to="shopPath('/products')">Shop</router-link>
            <router-link :to="shopPath('/categories')">Collections</router-link>
            <router-link :to="shopPath('/track')">Track order</router-link>
            <a v-if="storefrontConfig.footerPhone" :href="`tel:${storefrontConfig.footerPhone.replace(/[^+\d]/g, '')}`">{{ storefrontConfig.footerPhone }}</a>
          </div>
        </div>
      </footer>
    </template>
    <template v-else>
    <div class="store-announcement" :style="{ '--storefront-accent': storefrontConfig.accent }"><span>{{ storefrontConfig.announcement }}</span><router-link :to="shopPath('/track')">Track your order <span aria-hidden="true">→</span></router-link></div>
    <header class="store-header" :style="{ '--storefront-accent': storefrontConfig.accent }"><div class="store-header-inner">
      <router-link :to="shopPath()" class="store-brand" :aria-label="`${brandName} home`"><img v-if="storefrontConfig.logoUrl" class="storefront-logo-img" :src="storefrontConfig.logoUrl" alt="" /><span v-else class="store-brand-mark" aria-hidden="true">C</span><span>{{ brandName }}<small>EVERYDAY GOODS</small></span></router-link>
      <nav class="store-nav" aria-label="Shop"><router-link :to="shopPath()">Home</router-link><router-link :to="shopPath('/products')">Shop</router-link><router-link :to="shopPath('/categories')">Collections</router-link><router-link :to="shopPath('/track')">Track order</router-link></nav>
      <div class="store-actions">
        <router-link :to="`${shopPath('/products')}#catalog`" class="store-action search-action" aria-label="Search products"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg></router-link>
        <router-link :to="accountLink" class="store-action account-action" :aria-label="storefrontCustomer ? 'Your account' : 'Sign in'"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.6" /><path d="M4.8 20c.7-3.5 3.2-5.3 7.2-5.3s6.5 1.8 7.2 5.3" /></svg><span class="store-action-label">{{ storefrontCustomer ? 'Account' : 'Sign in' }}</span></router-link>
        <router-link :to="shopPath('/cart')" class="store-action bag-action" aria-label="Shopping basket"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l1 12H4L5 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></svg><span class="store-action-label">Basket</span><span v-if="cart.count" class="store-bag-count">{{ cart.count }}</span></router-link>
        <router-link v-if="storefrontCustomer" :to="shopPath('/notifications')" class="store-notifications">Alerts<span v-if="auth.unread" class="count">{{ auth.unread }}</span></router-link>
        <button v-if="auth.signedIn && !storefrontCustomer" class="store-signout" @click="signOut">Switch account</button><button v-else-if="storefrontCustomer" class="store-signout" @click="signOut">Sign out</button>
      </div>
    </div></header>
    <main class="store-main" :class="{ 'store-main-home': route.meta.storefront && route.path === shopPath() }" :style="{ '--storefront-accent': storefrontConfig.accent, '--storefront-bg': storefrontConfig.background, '--storefront-secondary': storefrontConfig.secondary, '--storefront-text': storefrontConfig.text, '--storefront-font': storefrontConfig.font, '--storefront-button-radius': storefrontConfig.buttonShape === 'pill' ? '999px' : storefrontConfig.buttonShape === 'square' ? '3px' : '10px' }"><router-view :key="route.fullPath" /></main>
    <footer class="store-footer"><div class="store-footer-inner">
      <div class="store-footer-brand"><router-link :to="shopPath()" class="store-brand"><img v-if="storefrontConfig.logoUrl" class="storefront-logo-img" :src="storefrontConfig.logoUrl" alt="" /><span v-else class="store-brand-mark" aria-hidden="true">C</span><span>{{ brandName }}<small>EVERYDAY GOODS</small></span></router-link><p>{{ storefrontConfig.footerTagline }}</p></div>
      <div class="store-footer-links"><strong>Explore</strong><router-link :to="shopPath('/products')">Shop all</router-link><router-link :to="shopPath('/categories')">Collections</router-link><router-link :to="shopPath('/track')">Track an order</router-link></div>
      <div class="store-footer-links"><strong>Your account</strong><router-link :to="shopPath('/cart')">Shopping basket</router-link><router-link :to="accountLink">{{ storefrontCustomer ? 'Account details' : 'Sign in' }}</router-link><router-link v-if="storefrontCustomer" :to="shopPath('/notifications')">Notifications</router-link></div>
      <div v-if="storefrontConfig.footerPhone || storefrontConfig.footerLocation || footerSocials.length" class="store-footer-links store-footer-contact"><strong>Contact</strong><a v-if="storefrontConfig.footerPhone" :href="`tel:${storefrontConfig.footerPhone.replace(/[^+\d]/g, '')}`">{{ storefrontConfig.footerPhone }}</a><a v-if="footerLocationUrl" :href="footerLocationUrl" target="_blank" rel="noopener noreferrer">{{ storefrontConfig.footerLocation }} · Map</a><div v-if="footerSocials.length" class="store-footer-socials"><a v-for="social in footerSocials" :key="social.name" :href="social.url" target="_blank" rel="noopener noreferrer">{{ social.name }}</a></div></div>
    </div><div class="store-copyright">© {{ year }} {{ brandName }}. {{ storefrontConfig.footerNote }}</div></footer>
    </template>
  </div>
  <div v-else class="shell">
    <header class="topbar"><button class="icon-btn menu-btn" :aria-expanded="menu" aria-label="Menu" @click="menu = !menu">☰</button><router-link to="/dashboard" class="brand mobile-brand">{{ brandName }}</router-link><div class="top-context"><span class="top-context-label">{{ brandName }}</span><span class="top-context-divider">/</span><strong>{{ pageTitle }}</strong></div>
      <div class="top-actions"><label v-if="auth.isStaff && tenant.items.length > 1" class="workspace-picker"><span class="sr-only">Shop</span><select :value="tenant.activeId" aria-label="Switch shop" @change="switchTenant"><option v-for="item in tenant.items" :key="item.id" :value="item.id">{{ item.name }}</option></select></label>
        <router-link v-if="tenant.active?.slug" :to="storefrontPath(tenant.active.slug, '/cart')" class="top-action">Online basket <span v-if="cart.count" class="count">{{ cart.count }}</span></router-link><router-link v-if="auth.signedIn" to="/notifications" class="top-action">Notifications <span v-if="auth.unread" class="count">{{ auth.unread }}</span></router-link>
        <router-link v-if="auth.signedIn" to="/account" class="profile-link"><span class="avatar">{{ initials }}</span><span class="profile-name">{{ auth.user.first_name }}</span></router-link><button v-if="auth.signedIn" class="link sign-out" @click="signOut">Sign out</button>
      </div>
    </header>
    <nav class="side" :class="{ open: menu }" aria-label="Main"><router-link to="/dashboard" class="brand side-brand"><span class="brand-mark" aria-hidden="true">C</span><span>{{ brandName }}<small>SHOP MANAGEMENT</small></span></router-link>
      <div v-for="group in groups" :key="group.title" class="nav-group"><p class="nav-label">{{ group.title }}</p><router-link v-for="[to, text, icon] in group.links" :key="to" :to="to" class="nav-link"><span class="nav-icon" aria-hidden="true">{{ icon }}</span><span>{{ text }}</span></router-link></div>
      <router-link to="/settings/storefront" class="nav-link"><span class="nav-icon" aria-hidden="true">✿</span><span>Storefront appearance</span></router-link>
      <router-link v-if="auth.isStaff && tenant.active?.slug" :to="storefrontPath(tenant.active.slug, '/cart')" class="nav-link basket-link"><span class="nav-icon" aria-hidden="true">▤</span><span>Online basket</span><span v-if="cart.count" class="count">{{ cart.count }}</span></router-link>
      <div class="side-bottom"><div class="store-status" :class="{ 'is-offline': offline }"><span></span><span>{{ offline ? 'Connection issue' : 'Store is ready' }}</span></div><router-link v-if="auth.signedIn" to="/account" class="side-account"><span class="avatar">{{ initials }}</span><span><strong>{{ auth.user.first_name }} {{ auth.user.last_name }}</strong><small>{{ auth.isStaff ? 'Shop team' : 'Customer account' }}</small></span></router-link></div>
    </nav><main><router-view :key="route.path" /></main>
  </div>
  <div class="toasts" aria-live="polite"><button v-for="t in toasts.list" :key="t.id" class="toast" :class="t.kind" @click="toasts.dismiss(t.id)">{{ t.text }}</button></div>
</template>
