import { defineStore } from 'pinia'
import * as api from './api'
import { tokens, tenantContext, clearSessionId, storage } from './api/client'
import { rows, priceOf, imageOf, setCurrency } from './utils'

const isMissingActiveCart = (error) => error?.status === 404 && /active cart not found/i.test(error.message || '')
const roleName = (role) => String(typeof role === 'string' ? role : role?.name || '').toLowerCase().replaceAll('-', '_').replaceAll(' ', '_')

export const useToasts = defineStore('toasts', {
  state: () => ({ list: [] }),
  actions: {
    push(text, kind = 'ok') {
      const id = Date.now() + Math.random()
      this.list.push({ id, text, kind })
      setTimeout(() => this.dismiss(id), kind === 'error' ? 8000 : 4000)
    },
    dismiss(id) { this.list = this.list.filter((t) => t.id !== id) },
    /** Run an action, report the outcome, and return true if it worked. */
    async run(fn, success) {
      try {
        await fn()
        if (success) this.push(success)
        return true
      } catch (e) {
        this.push(e.message, 'error')
        return false
      }
    },
  },
})

export const useAuth = defineStore('auth', {
  state: () => ({ user: null, tenantRole: null, ready: false, unread: 0 }),
  getters: {
    signedIn: (s) => !!s.user,
    isSuperAdmin: (s) => !!(s.user?.is_superuser || [s.user?.role, s.user?.tenant_role, ...(s.user?.roles || [])].some((role) => ['super_admin', 'superadmin'].includes(roleName(role)))),
    isStaff: (s) => {
      const membershipRole = s.tenantRole || s.user?.tenant_role
      if (membershipRole) return !!(s.user?.is_superuser || ['owner', 'admin', 'staff', 'super_admin', 'superadmin'].includes(roleName(membershipRole)))
      return !!(s.user?.is_superuser || s.user?.roles?.length)
    },
    name: (s) => (s.user ? `${s.user.first_name} ${s.user.last_name}`.trim() : ''),
  },
  actions: {
    async resolveMembership(seedMemberships = []) {
      if (!this.user || this.isSuperAdmin) return
      const tenantStore = useTenant()
      const normalizeShop = (item) => ({
        ...item,
        id: item.id || item.tenant_id,
        membership_role: item.membership_role || item.tenant_role || item.user_role || item.role || null,
      })
      try {
        const inline = [...(seedMemberships || []), ...(this.user?.tenant_memberships || [])]
          .map(normalizeShop)
          .filter((item) => item.id && item.is_active !== false)
        let shops = inline
        if (!shops.length) {
          try {
            shops = rows(await api.auth.myTenants())
              .map(normalizeShop)
              .filter((item) => item.id && item.is_active !== false)
          } catch { /* Fall back to /tenants when /users/me/tenants is unavailable. */ }
        }
        if (shops.length && !tenantStore.items.length) {
          tenantStore.items = shops
          tenantStore.loaded = true
        }
        if (!shops.length) shops = (await tenantStore.load(true)).map(normalizeShop)
        const memberships = await Promise.all(shops.map(async (shop) => {
          let role = shop.tenant_role || shop.membership_role || shop.user_role || shop.role ||
            (shop.owner_user_id === this.user.id || shop.owner_id === this.user.id ? 'owner' : null)
          if (!role) {
            try {
              const members = rows(await api.tenants.members(shop.id))
              role = members.find((member) => member.user_id === this.user.id && member.is_active !== false)?.role || null
            } catch { /* Not every shop member can view the team directory. */ }
          }
          return { shop, role: roleName(role) }
        }))
        const managed = memberships.filter(({ role }) => ['owner', 'admin', 'staff'].includes(role))
        const preferredId = tokens.tenantId || tenantStore.activeId
        const selected = (preferredId && managed.find(({ shop }) => shop.id === preferredId)) ||
          managed.find(({ role }) => role === 'owner') ||
          managed[0]
        if (selected) {
          if (!tenantContext.storefront) tenantStore.setActive(selected.shop.id)
          this.tenantRole = selected.role
        }
      } catch { /* A customer without shop memberships still signs in to the storefront. */ }
    },
    async restore() {
      if (tokens.access) {
        try {
          this.user = await api.auth.me()
          this.tenantRole = this.user?.tenant_role || null
          if (!this.isSuperAdmin && (!this.tenantRole || !useTenant().activeId)) {
            await this.resolveMembership()
          }
        } catch (e) { if (e.status === 401) tokens.clear() }
      }
      this.ready = true
    },
    async login(credentials) {
      const t = await api.auth.login(credentials)
      if (!t?.access_token) throw new Error('The server did not return an access token.')
      const requestedTenantId = credentials.tenant_id === undefined ? tenantContext.requestId : credentials.tenant_id
      if (requestedTenantId && t.tenant_id !== requestedTenantId) {
        throw new Error('The backend did not issue a session for this shop. Check the configured shop ID and try again.')
      }
      // Bind the session to the selected shop returned by the backend.
      tokens.set({ ...t, tenant_id: t.tenant_id ?? requestedTenantId ?? null })
      if (t.tenant_id) tenantContext.set(t.tenant_id)
      this.user = await api.auth.me()
      this.tenantRole = t.tenant_role || this.user?.tenant_role || t.user?.tenant_role || null
      if (tokens.tenantId && !this.isSuperAdmin) useTenant().setActive(tokens.tenantId)
      if (!this.isSuperAdmin && (!this.tenantRole || !useTenant().activeId)) {
        await this.resolveMembership(t.tenant_memberships)
      }
      const cart = useCart()
      if (this.isSuperAdmin) {
        // Platform admins enter the independent console, not a tenant basket.
        cart.$reset()
      } else if (tokens.tenantId && tenantContext.requestId === tokens.tenantId) {
        const guestLines = cart.lines.length ? cart.lines : cart.getGuestSnapshot()
        if (guestLines.length) {
          const previousLines = []
          try {
            rows(await api.cart.get(this.user.id)).forEach((line) => {
              const product_id = line.product_id || line.product?.id
              if (product_id) previousLines.push({ product_id, name: line.product_name || line.name || line.product?.name || 'Item', price: priceOf(line.unit_price != null ? line : line.product || line), quantity: Number(line.quantity) || 0, image: imageOf(line.product || line) })
            })
          } catch (e) { if (!isMissingActiveCart(e)) useToasts().push(`Your saved basket could not be loaded: ${e.message}`, 'error') }

          let mergeError = null
          try {
            await api.cart.merge(this.user.id)
          } catch (e) { mergeError = e }

          const desired = new Map(previousLines.map((line) => [line.product_id, { ...line }]))
          for (const line of guestLines) {
            const current = desired.get(line.product_id)
            if (current) current.quantity += Number(line.quantity) || 0
            else desired.set(line.product_id, { ...line, quantity: Number(line.quantity) || 1 })
          }
          const desiredLines = [...desired.values()]
          try {
            let actual = []
            try { actual = rows(await api.cart.get(this.user.id)) } catch (e) { if (!isMissingActiveCart(e)) throw e }
            const quantities = new Map(actual.map((line) => [line.product_id || line.product?.id, Number(line.quantity) || 0]))
            for (const line of desiredLines) {
              const quantity = quantities.get(line.product_id) || 0
              if (quantity >= line.quantity) continue
              if (quantity) await api.cart.setQuantity(this.user.id, line.product_id, line.quantity)
              else await api.cart.add(this.user.id, { product_id: line.product_id, quantity: line.quantity })
            }
            actual = rows(await api.cart.get(this.user.id))
            const confirmed = new Map(actual.map((line) => [line.product_id || line.product?.id, Number(line.quantity) || 0]))
            if (desiredLines.some((line) => (confirmed.get(line.product_id) || 0) < line.quantity)) throw new Error('Some basket items could not be confirmed by the shop.')
            cart.clearGuestSnapshot()
            await cart.load()
          } catch (e) {
            cart.restoreGuestSnapshot(desiredLines)
            useToasts().push(`Your basket is saved on this device. It could not finish syncing: ${mergeError?.message || e.message}`, 'error')
          }
        } else {
          await cart.load()
        }
      } else {
        cart.$reset()
      }
    },
    async logout() {
      try { await api.auth.logout(tokens.refresh) } catch { /* sign out locally regardless */ }
      this.clear()
    },
    clear() {
      tokens.clear()
      clearSessionId()
      this.user = null
      this.tenantRole = null
      this.unread = 0
      useCart().$reset()
    },
    async refreshUnread() {
      if (!this.user) return
      try {
        const r = await api.notifications.unread(this.user.id)
        this.unread = typeof r === 'number' ? r : (r?.unread_count ?? r?.count ?? 0)
      } catch { /* badge is optional */ }
    },
  },
})

export const useTenant = defineStore('tenant', {
  state: () => ({
    activeId: tenantContext.id || '', items: [], loading: false, loaded: false,
    storefront: null, storefrontError: '',
  }),
  getters: {
    active: (state) => state.items.find((item) => item.id === state.activeId) || null,
  },
  actions: {
    setActive(id) {
      this.activeId = id || ''
      this.storefront = null
      this.storefrontError = ''
      tenantContext.set(this.activeId || null)
    },
    setStorefront(value) {
      this.storefront = value
      this.storefrontError = ''
      tenantContext.setStorefront(value)
    },
    clearStorefront() {
      this.storefront = null
      this.storefrontError = ''
      tenantContext.setStorefront(null)
    },
    setStorefrontError(message) {
      this.storefront = null
      this.storefrontError = message
      tenantContext.setStorefront(null)
    },
    resetItems() {
      this.items = []
      this.loaded = false
      this.activeId = tenantContext.id || ''
    },
    async load(force = false) {
      if (this.loading) return this.items
      if (this.loaded && !force) return this.items
      this.loading = true
      try {
        this.items = rows(await api.tenants.list()).filter((item) => item.is_active !== false)
        const sessionTenant = tokens.tenantId
        if (sessionTenant && this.items.some((item) => item.id === sessionTenant)) this.setActive(sessionTenant)
        else if (this.activeId && !this.items.some((item) => item.id === this.activeId)) this.setActive('')
        else if (!this.activeId && this.items.length) this.setActive(this.items[0].id)
        this.loaded = true
        return this.items
      } finally {
        this.loading = false
      }
    },
    async resolve(slug) {
      const resolved = await api.tenants.resolve(slug)
      if (!resolved?.id || resolved.slug !== slug) throw new Error('The shop URL did not resolve to the requested storefront.')
      this.setStorefront(resolved)
      return resolved
    },
    async loadPaymentSettings() {
      if (!this.activeId) return null
      const settings = await api.payments.paystackSettings()
      if (settings?.currency) setCurrency(settings.currency)
      return settings
    },
  },
})

/** Online shop cart (held by the server). */
export const useCart = defineStore('cart', {
  state: () => ({ raw: null, scopeTenantId: '' }),
  getters: {
    lines: (s) => rows(s.raw).map((i) => ({
      product_id: i.product_id || i.product?.id,
      name: i.product_name || i.name || i.product?.name || 'Item',
      price: priceOf(i.unit_price != null ? i : i.product || i),
      quantity: i.quantity,
      image: imageOf(i.product || i),
    })),
    count() { return this.lines.reduce((n, l) => n + l.quantity, 0) },
    subtotal() { return this.lines.reduce((n, l) => n + l.price * l.quantity, 0) },
  },
  actions: {
    snapshotKey() { return `guest_cart:${tenantContext.requestId || 'default'}` },
    getGuestSnapshot() {
      try { return JSON.parse(storage.read(this.snapshotKey()) || '[]') } catch { return [] }
    },
    saveGuestSnapshot(lines = this.lines) { storage.write(this.snapshotKey(), JSON.stringify(lines)) },
    clearGuestSnapshot() { storage.write(this.snapshotKey(), null) },
    restoreGuestSnapshot(lines) {
      this.saveGuestSnapshot(lines)
      this.raw = { items: lines.map((line) => ({ product_id: line.product_id, product_name: line.name, unit_price: line.price, quantity: line.quantity, image_url: line.image })) }
    },
    async syncGuestSnapshot(userId) {
      const saved = this.getGuestSnapshot()
      if (!saved.length) return null
      let current = []
      try { current = rows(await api.cart.get(userId)) } catch (e) { if (!isMissingActiveCart(e)) throw e }
      const quantities = new Map(current.map((line) => [line.product_id || line.product?.id, Number(line.quantity) || 0]))
      for (const line of saved) {
        const quantity = quantities.get(line.product_id) || 0
        if (quantity >= line.quantity) continue
        if (quantity) await api.cart.setQuantity(userId, line.product_id, line.quantity)
        else await api.cart.add(userId, { product_id: line.product_id, quantity: line.quantity })
      }
      current = rows(await api.cart.get(userId))
      const confirmed = new Map(current.map((line) => [line.product_id || line.product?.id, Number(line.quantity) || 0]))
      if (saved.some((line) => (confirmed.get(line.product_id) || 0) < line.quantity)) throw new Error('Some saved basket items could not be confirmed by the shop.')
      this.clearGuestSnapshot()
      return await api.cart.get(userId)
    },
    userId() {
      const storefrontId = tenantContext.storefront?.id
      if (storefrontId && tokens.tenantId !== storefrontId) return undefined
      return useAuth().user?.id
    },
    async load() {
      if (!tenantContext.requestId) {
        this.raw = null
        return
      }
      const scopeTenantId = tenantContext.requestId
      this.scopeTenantId = scopeTenantId
      try {
        const userId = this.userId()
        const result = userId && this.getGuestSnapshot().length
          ? await this.syncGuestSnapshot(userId)
          : await api.cart.get(userId)
        if (tenantContext.requestId !== scopeTenantId) return
        this.raw = result
        if (!userId) this.saveGuestSnapshot(this.lines)
      } catch (e) {
        if (tenantContext.requestId !== scopeTenantId) return
        const snapshot = this.getGuestSnapshot()
        this.raw = snapshot.length
          ? { items: snapshot.map((line) => ({ product_id: line.product_id, product_name: line.name, unit_price: line.price, quantity: line.quantity, image_url: line.image })) }
          : null
        if (!isMissingActiveCart(e)) useToasts().push(`Basket could not be loaded: ${e.message}`, 'error')
      }
    },
    async add(product_id, quantity = 1) { await api.cart.add(this.userId(), { product_id, quantity }); await this.load() },
    async set(product_id, quantity) {
      if (quantity < 1) await api.cart.remove(this.userId(), product_id)
      else await api.cart.setQuantity(this.userId(), product_id, quantity)
      await this.load()
    },
    async clear() {
      await api.cart.clear(this.userId())
      if (!this.userId()) this.clearGuestSnapshot()
      await this.load()
    },
  },
})
