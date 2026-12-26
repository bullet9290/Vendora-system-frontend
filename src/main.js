import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import { useAuth, useCart, useTenant } from './store'
import { setSignedOutHandler, tokens, tenantContext } from './api/client'
import './style.css'

const routes = [
  { path: '/', component: () => import('./views/Landing.vue'), meta: { platform: true } },
  { path: '/create-shop', component: () => import('./views/CreateShop.vue'), meta: { platform: true } },
  { path: '/store-unavailable', component: () => import('./views/StoreUnavailable.vue'), meta: { platform: true } },
  { path: '/workspaces', component: () => import('./views/Workspaces.vue'), meta: { staff: true } },
  { path: '/shop', redirect: '/' },
  { path: '/login', component: () => import('./views/Auth.vue'), meta: { bare: true, mode: 'login' } },
  { path: '/register', component: () => import('./views/Auth.vue'), meta: { bare: true, mode: 'register' } },
  { path: '/forgot-password', component: () => import('./views/Auth.vue'), meta: { bare: true, mode: 'forgot' } },
  { path: '/reset-password', component: () => import('./views/Auth.vue'), meta: { bare: true, mode: 'reset' } },
  { path: '/activate', component: () => import('./views/Auth.vue'), meta: { bare: true, mode: 'activate' } },
  { path: '/s/:storeSlug', component: () => import('./views/Shop.vue'), meta: { storefront: true } },
  { path: '/s/:storeSlug/products', component: () => import('./views/AllProducts.vue'), meta: { storefront: true } },
  { path: '/s/:storeSlug/products/:id', component: () => import('./views/ProductDetail.vue'), meta: { storefront: true } },
  { path: '/s/:storeSlug/categories', component: () => import('./views/ShopCategories.vue'), meta: { storefront: true } },
  { path: '/s/:storeSlug/categories/:id', component: () => import('./views/ShopCategory.vue'), meta: { storefront: true } },
  { path: '/s/:storeSlug/cart', component: () => import('./views/Cart.vue'), meta: { storefront: true } },
  { path: '/s/:storeSlug/checkout', component: () => import('./views/Checkout.vue'), meta: { storefront: true, auth: true } },
  { path: '/s/:storeSlug/track', component: () => import('./views/Track.vue'), meta: { storefront: true } },
  { path: '/s/:storeSlug/account', component: () => import('./views/Account.vue'), meta: { storefront: true, auth: true } },
  { path: '/s/:storeSlug/notifications', component: () => import('./views/Notifications.vue'), meta: { storefront: true, auth: true } },
  { path: '/s/:storeSlug/orders/:id', component: () => import('./views/SaleDetail.vue'), meta: { storefront: true, auth: true } },
  { path: '/cart', redirect: '/' },
  { path: '/track', redirect: '/' },
  { path: '/dashboard', component: () => import('./views/Dashboard.vue'), meta: { staff: true } },
  { path: '/system/super-admin', component: () => import('./views/SuperAdmin.vue'), meta: { superAdmin: true } },
  { path: '/system/health', component: () => import('./views/Health.vue'), meta: { staff: true } },
  { path: '/sell', component: () => import('./views/Sell.vue'), meta: { staff: true } },
  { path: '/products', component: () => import('./views/Products.vue'), meta: { staff: true } },
  { path: '/services', component: () => import('./views/Services.vue'), meta: { staff: true } },
  { path: '/categories', component: () => import('./views/Categories.vue'), meta: { staff: true } },
  { path: '/sales', component: () => import('./views/Sales.vue'), meta: { staff: true } },
  { path: '/sales/:id', component: () => import('./views/SaleDetail.vue'), meta: { staff: true } },
  { path: '/discounts', component: () => import('./views/Discounts.vue'), meta: { staff: true } },
  { path: '/team', component: () => import('./views/Team.vue'), meta: { staff: true } },
  { path: '/settings/payments', component: () => import('./views/PaymentSettings.vue'), meta: { staff: true } },
  { path: '/settings/storefront', component: () => import('./views/StorefrontSettings.vue'), meta: { staff: true } },
  { path: '/notifications', component: () => import('./views/Notifications.vue'), meta: { auth: true } },
  { path: '/account', component: () => import('./views/Account.vue'), meta: { auth: true } },
  { path: '/:pathMatch(.*)*', component: () => import('./views/NotFound.vue'), meta: { platform: true } },
]

const app = createApp(App)
app.use(createPinia())
const router = createRouter({ history: createWebHistory(), routes, scrollBehavior: () => ({ top: 0 }) })
const auth = useAuth()
const tenant = useTenant()
const restored = auth.restore()

router.beforeEach(async (to) => {
  // Public pages can render while session restoration runs in the background.
  // Protected routes wait for it so their access checks remain correct.
  if (to.meta.superAdmin || to.meta.staff || to.meta.auth) await restored
  if (to.meta.superAdmin && !auth.signedIn) return { path: '/login', query: { next: to.fullPath } }
  if (to.meta.superAdmin && !auth.isSuperAdmin) return '/'
  if (to.meta.storefront) {
    const slug = String(to.params.storeSlug || '')
    if (tenant.storefront?.slug !== slug) {
      try {
        await tenant.resolve(slug)
        useCart().$reset()
        // Cart state is optional for browsing; don't hold page navigation on it.
        void useCart().load()
      } catch (e) {
        tenant.setStorefrontError(e.message)
        return { path: '/store-unavailable', query: { slug } }
      }
    }
  } else {
    const previousTenantId = tenantContext.requestId
    const authPaths = ['/login', '/register', '/activate', '/reset-password', '/forgot-password']
    const next = typeof to.query.next === 'string' ? to.query.next : ''
    const nextStore = authPaths.includes(to.path) ? next.match(/^\/s\/([^/?#]+)/) : null
    if (nextStore) {
      const previousStoreId = tenantContext.requestId
      try {
        await tenant.resolve(decodeURIComponent(nextStore[1]))
        if (previousStoreId !== tenantContext.requestId) {
          useCart().$reset()
          void useCart().load()
        }
      }
      catch { tenant.clearStorefront() }
    } else {
      tenant.clearStorefront()
      if (tokens.access && tokens.tenantId && !authPaths.includes(to.path)) tenant.setActive(tokens.tenantId)
    }
    if (!nextStore && previousTenantId !== tenantContext.requestId) useCart().$reset()
  }
  if (to.meta.storefront && to.meta.auth && tokens.access && tokens.tenantId !== tenant.storefront?.id) {
    return { path: '/login', query: { next: to.fullPath, switch_shop: '1' } }
  }
  if ((to.meta.auth || to.meta.staff) && !auth.signedIn) return { path: '/login', query: { next: to.fullPath } }
  if (to.meta.staff && !auth.isStaff) return '/'
  if (to.meta.staff && tokens.tenantId && tenant.activeId && tokens.tenantId !== tenant.activeId) {
    return { path: '/login', query: { next: to.fullPath } }
  }
})

setSignedOutHandler(() => {
  auth.clear()
  router.push({ path: '/login', query: { next: router.currentRoute.value.fullPath } })
})

app.use(router)
await router.isReady()
app.mount('#app')

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((error) => {
      console.warn('PWA service worker registration failed.', error)
    })
  }, { once: true })
}
