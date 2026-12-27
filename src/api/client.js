const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

const read = (k) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch { /* storage unavailable */ } }
export const storage = { read, write }

const configuredTenantId = String(import.meta.env.VITE_TENANT_ID || '').trim()
let activeTenantId = read('active_tenant_id') || read('token_tenant_id') || configuredTenantId || null
let activeStorefront = null
export const tenantContext = {
  get id() { return activeTenantId },
  get storefront() { return activeStorefront },
  get requestId() { return activeStorefront?.id || activeTenantId },
  set(id) {
    const selected = id ? String(id).trim() : ''
    activeTenantId = selected || configuredTenantId || null
    write('active_tenant_id', selected || null)
    if (activeStorefront && activeStorefront.id !== activeTenantId) activeStorefront = null
  },
  setStorefront(tenant) {
    activeStorefront = tenant || null
  },
}

const memory = { access: read('access'), refresh: read('refresh'), tenantId: read('token_tenant_id') }
export const tokens = {
  get access() { return memory.access },
  get refresh() { return memory.refresh },
  get tenantId() { return memory.tenantId },
  set({ access_token, refresh_token, tenant_id }) {
    memory.access = access_token
    memory.refresh = refresh_token || memory.refresh
    if (tenant_id !== undefined) {
      memory.tenantId = tenant_id || null
      write('token_tenant_id', memory.tenantId)
      if (tenant_id) tenantContext.set(tenant_id)
    }
    write('access', memory.access)
    write('refresh', memory.refresh)
  },
  clear() {
    memory.access = memory.refresh = memory.tenantId = null
    write('access', null)
    write('refresh', null)
    write('token_tenant_id', null)
  },
}

/** Guest carts are tracked with the X-Session-Id header. */
export function sessionId() {
  const tenantId = tenantContext.requestId
  const key = `session_id:${tenantId || 'default'}`
  let id = read(key) || (!tenantId ? read('session_id') : null)
  if (!id) {
    id = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`
    write(key, id)
    if (!tenantId) write('session_id', id)
  }
  return id
}

export function clearSessionId() {
  const tenantId = tenantContext.requestId
  write(`session_id:${tenantId || 'default'}`, null)
  if (!tenantId) write('session_id', null)
}

export class ApiError extends Error {
  constructor(message, status, fields = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

/** The schema leaves most success bodies untyped, so accept both `x` and `{ data: x }`. */
export function unwrap(body) {
  if (body && typeof body === 'object' && !Array.isArray(body) && body.data && typeof body.data === 'object') return body.data
  return body
}

function toError(status, body) {
  const detail = body?.detail ?? body?.message ?? body?.error
  if (Array.isArray(detail)) {
    const fields = {}
    for (const d of detail) fields[d.loc?.at(-1)] = d.msg
    const text = detail.map((d) => `${String(d.loc?.at(-1) ?? 'Field').replaceAll('_', ' ')}: ${d.msg}`).join('. ')
    return new ApiError(text, status, fields)
  }
  if (typeof detail === 'string') return new ApiError(detail, status)
  if (detail?.message) return new ApiError(detail.message, status)
  if (status === 401) return new ApiError('Please sign in to continue.', status)
  if (status === 403) return new ApiError('Your account does not have permission to do this.', status)
  if (status === 404) return new ApiError('Nothing was found.', status)
  return new ApiError(`The server could not complete the request (${status}).`, status)
}

let refreshing = null
export let onSignedOut = () => {}
export const setSignedOutHandler = (fn) => { onSignedOut = fn }

async function refreshTokens() {
  // Shared promise: refresh tokens rotate, so only one refresh may run at a time.
  refreshing ||= send('POST', '/users/token/refresh', { body: { refresh_token: tokens.refresh }, noAuth: true })
    .then((b) => {
      const t = unwrap(b)
      if (!t?.access_token) throw new ApiError('Session expired', 401)
      if (tokens.tenantId && t.tenant_id !== undefined && t.tenant_id !== tokens.tenantId) {
        throw new ApiError('Your shop session changed. Please sign in again.', 401)
      }
      tokens.set(t)
    })
    .finally(() => { refreshing = null })
  return refreshing
}

async function send(method, path, { query, body, form, headers = {}, noAuth, tenantId, allowTenantOverride = false } = {}) {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(query || {})) if (v !== '' && v != null) qs.set(k, v)
  const h = { Accept: 'application/json', ...headers }
  if (body !== undefined) h['Content-Type'] = 'application/json'
  const anonymousStorefrontRequest = !!(tenantContext.storefront && tokens.access && tokens.tenantId !== tenantContext.storefront.id)
  if (!noAuth && !anonymousStorefrontRequest && tokens.access) h.Authorization = `Bearer ${tokens.access}`
  const tenantScoped = /^\/(inventory|services|discount|cart|sales|payments|notifications|newsletter)(\/|$)|^\/tenants\/[^/]+\/storefront(\/|$)/.test(path)
  const requestTenantId = tenantId || tenantContext.requestId
  if (tenantScoped && (!noAuth || path === '/newsletter/subscribe') && !path.startsWith('/payments/webhooks/') && requestTenantId) {
    h['X-Tenant-ID'] = requestTenantId
  }
  if (tenantScoped && !tenantContext.storefront && tokens.access && tokens.tenantId && requestTenantId !== tokens.tenantId && !allowTenantOverride) {
    throw new ApiError('Your selected shop does not match your sign-in. Sign in to that shop to continue.', 403)
  }
  let res
  try {
    res = await fetch(`${BASE}${path}${qs.size ? `?${qs}` : ''}`, {
      method,
      headers: h,
      body: form || (body !== undefined ? JSON.stringify(body) : undefined),
    })
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and that the backend is running.', 0)
  }
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch {
    if (res.ok) throw new ApiError('The backend returned an invalid response. Check API_TARGET and proxy configuration.', 502)
    data = { detail: text.slice(0, 200) }
  }
  if (!res.ok) throw toError(res.status, data)
  return data
}

export async function request(method, path, opts = {}) {
  try {
    return unwrap(await send(method, path, opts))
  } catch (e) {
    const anonymousStorefrontRequest = !!(tenantContext.storefront && tokens.access && tokens.tenantId !== tenantContext.storefront.id)
    const canRefresh = e.status === 401 && tokens.refresh && !opts.noAuth && !anonymousStorefrontRequest && path !== '/users/logout'
    if (!canRefresh) throw e
    try {
      await refreshTokens()
    } catch (err) {
      if (err.status === 0) throw err
      tokens.clear()
      onSignedOut()
      throw new ApiError('Your session ended. Please sign in again.', 401)
    }
    return unwrap(await send(method, path, opts))
  }
}
