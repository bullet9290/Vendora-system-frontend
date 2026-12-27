import { request, sessionId } from './client'

const id = encodeURIComponent
const get = (p, query) => request('GET', p, { query })
const post = (p, body, opts) => request('POST', p, { body, ...opts })
const patch = (p, body) => request('PATCH', p, { body })
const del = (p, query) => request('DELETE', p, { query })
const open = (p, body) => post(p, body, { noAuth: true })
const upload = (p, file) => { const form = new FormData(); form.append('file', file); return request('POST', p, { form }) }
const cartReq = (method, path, { userId, query, body } = {}) =>
  request(method, path, { query: { user_id: userId, ...query }, body, headers: { 'X-Session-Id': sessionId() } })

export const auth = {
  login: (b) => open('/users/login', {
    ...b,
  }),
  logout: (refresh_token) => post('/users/logout', { refresh_token }),
  me: () => get('/users/me'),
  myTenants: () => get('/users/me/tenants'),
  register: (b) => open('/users', b),
  activate: (token) => open('/users/activate', { token }),
  resendActivation: (email) => open('/users/activate/resend', { email }),
  requestReset: (email) => open('/users/password-reset/request', { email }),
  confirmReset: (b) => open('/users/password-reset/confirm', b),
}

export const tenants = {
  list: () => get('/tenants'),
  create: (body) => post('/tenants', body),
  adminCreate: (body) => post('/admin/tenants', body),
  update: (tenantId, body) => patch(`/tenants/${id(tenantId)}`, body),
  updateStorefront: (tenantId, body) => request('PATCH', `/tenants/${id(tenantId)}/storefront`, { body, tenantId }),
  uploadLogo: (tenantId, file) => {
    const form = new FormData()
    form.append('file', file)
    return request('POST', `/tenants/${id(tenantId)}/storefront/logo`, { form, tenantId })
  },
  uploadHeroImage: (tenantId, file) => {
    const form = new FormData()
    form.append('file', file)
    return request('POST', `/tenants/${id(tenantId)}/storefront/hero-image`, { form, tenantId })
  },
  resolve: (slug) => request('GET', `/tenants/resolve/${id(slug)}`, { noAuth: true }),
  members: (tenantId) => get(`/tenants/${id(tenantId)}/members`),
  addMember: (tenantId, body) => post(`/tenants/${id(tenantId)}/members`, body),
  updateMember: (tenantId, userId, body) => patch(`/tenants/${id(tenantId)}/members/${id(userId)}`, body),
  removeMember: (tenantId, userId) => del(`/tenants/${id(tenantId)}/members/${id(userId)}`),
  setOwner: async (tenantId, userId) => {
    try {
      return await request('PUT', `/admin/tenants/${id(tenantId)}/owner`, { body: { user_id: userId } })
    } catch (error) {
      if (error.status !== 404) throw error
      try {
        return await patch(`/tenants/${id(tenantId)}/members/${id(userId)}`, { role: 'owner', is_active: true })
      } catch (memberError) {
        if (memberError.status !== 404) throw memberError
        try {
          return await post(`/tenants/${id(tenantId)}/members`, { user_id: userId, role: 'owner' })
        } catch (addError) {
          if (addError.status !== 409) throw addError
          return patch(`/tenants/${id(tenantId)}/members/${id(userId)}`, { role: 'owner', is_active: true })
        }
      }
    }
  },
  requestShop: (body) => post('/tenants/requests', body),
  shopRequests: (query) => get('/admin/tenant-requests', query),
  approveShopRequest: (requestId, body) => post(`/admin/tenant-requests/${id(requestId)}/approve`, body),
  rejectShopRequest: (requestId, body = {}) => post(`/admin/tenant-requests/${id(requestId)}/reject`, body),
}

export const users = {
  list: (q) => get('/users', q),
  get: (u) => get(`/users/${id(u)}`),
  create: (b) => post('/users', b),
  update: (u, b) => patch(`/users/${id(u)}`, b),
  setStatus: (u, is_active) => patch(`/users/${id(u)}/status`, { is_active }),
  remove: (u) => del(`/users/${id(u)}`),
  updateProfile: (u, b) => patch(`/users/${id(u)}/profile`, b),
  uploadAvatar: (u, f) => upload(`/users/${id(u)}/profile/avatar`, f),
  setRoles: (u, role_ids) => request('PUT', `/users/${id(u)}/roles`, { body: { role_ids } }),
  changePassword: (u, b) => post(`/users/${id(u)}/change-password`, b),
  roles: (q) => get('/users/roles', q),
  role: (r) => get(`/users/roles/${id(r)}`),
  createRole: (b) => post('/users/roles', b),
  permissions: (q) => get('/users/permissions', q),
  createPermission: (b) => post('/users/permissions', b),
}

export const categories = {
  list: (q) => get('/inventory/categories', q),
  get: (c) => get(`/inventory/categories/${id(c)}`),
  create: (b) => post('/inventory/categories', b),
  update: (c, b) => patch(`/inventory/categories/${id(c)}`, b),
  remove: (c) => del(`/inventory/categories/${id(c)}`),
  uploadImage: (c, f) => upload(`/inventory/categories/${id(c)}/image`, f),
}

export const products = {
  list: (q) => get('/inventory/products', q),
  get: (p) => get(`/inventory/products/${id(p)}`),
  lookup: (code) => get(`/inventory/lookup/${id(code)}`),
  create: (b) => post('/inventory/products', b),
  update: (p, b) => patch(`/inventory/products/${id(p)}`, b),
  remove: (p) => del(`/inventory/products/${id(p)}`),
  uploadImage: (p, f) => upload(`/inventory/products/${id(p)}/image`, f),
  transactions: (p, q) => get(`/inventory/products/${id(p)}/transactions`, q),
  audits: (p, q) => get(`/inventory/products/${id(p)}/audits`, q),
  addTransaction: (b) => post('/inventory/transactions', b),
  receiveStock: (code, quantity) => post('/inventory/receive', { code, quantity: Number(quantity) }),
  addAudit: (b) => post('/inventory/audits', b),
}

export const services = {
  list: (q) => get('/services', q),
  get: (s) => get(`/services/${id(s)}`),
  create: (b) => post('/services', b),
  update: (s, b) => patch(`/services/${id(s)}`, b),
  remove: (s) => del(`/services/${id(s)}`),
}

export const discounts = {
  validate: (b) => post('/discount/validate', b),
  byCode: (c) => get(`/discount/code/${id(c)}`),
  list: (q) => get('/discount', q),
  get: (d) => get(`/discount/${id(d)}`),
  create: (b) => post('/discount', b),
  update: (d, b) => patch(`/discount/${id(d)}`, b),
  remove: (d) => del(`/discount/${id(d)}`),
  usages: (d, q) => get(`/discount/${id(d)}/usages`, q),
}

export const cart = {
  get: (userId) => cartReq('GET', '/cart', { userId }),
  clear: (userId) => cartReq('DELETE', '/cart', { userId }),
  add: (userId, body) => cartReq('POST', '/cart/items', { userId, body, query: { channel: 'ecommerce' } }),
  setQuantity: (userId, p, quantity) => cartReq('PATCH', `/cart/items/${id(p)}`, { userId, body: { quantity } }),
  remove: (userId, p) => cartReq('DELETE', `/cart/items/${id(p)}`, { userId }),
  merge: (userId) => cartReq('POST', '/cart/merge', { userId }),
  checkout: (userId, body) => cartReq('POST', '/cart/checkout', { userId, body }),
}

export const sales = {
  list: (q) => get('/sales', q),
  dashboard: (q) => get('/sales/dashboard', q),
  get: (s) => get(`/sales/${id(s)}`),
  create: (b) => post('/sales', b),
  setStatus: (s, status) => patch(`/sales/${id(s)}/status`, { status }),
  updateDelivery: (s, b) => patch(`/sales/${id(s)}/delivery`, b),
  byReceipt: (n) => get(`/sales/receipt/${id(n)}`),
  byTracking: (n) => get(`/sales/tracking/${id(n)}`),
  tags: (q) => get('/sales/tags', q),
  createTag: (b) => post('/sales/tags', b),
  openShift: (b) => post('/sales/shifts/open', b),
  closeShift: (s, b) => post(`/sales/shifts/${id(s)}/close`, b),
  zReport: (s) => get(`/sales/shifts/${id(s)}/z-report`),
}

export const payments = {
  paystackSettings: () => get('/payments/paystack/settings'),
  updatePaystackSettings: (b) => request('PUT', '/payments/paystack/settings', { body: b }),
  // The API request carries the target tenant explicitly. The backend must authorize
  // cross-tenant access from the signed-in super-admin role.
  paystackSettingsForTenant: (tenantId) => request('GET', '/payments/paystack/settings', { tenantId, allowTenantOverride: true }),
  updatePaystackSettingsForTenant: (tenantId, body) => request('PUT', '/payments/paystack/settings', { tenantId, allowTenantOverride: true, body }),
  initiate: (b) => post('/payments/initiate', b),
  verify: (reference) => post('/payments/verify', { reference }),
  byReference: (r) => get(`/payments/reference/${id(r)}`),
  forSale: (s, q) => get(`/payments/sale/${id(s)}`, q),
}

export const notifications = {
  list: (user_id, q) => get('/notifications', { user_id, ...q }),
  unread: (user_id) => get('/notifications/unread-count', { user_id }),
  send: (b) => post('/notifications', b),
  readAll: (user_id) => request('POST', '/notifications/read-all', { query: { user_id } }),
  read: (n, user_id) => request('PATCH', `/notifications/${id(n)}/read`, { query: { user_id } }),
  remove: (n, user_id) => del(`/notifications/${id(n)}`, { user_id }),
}

export const platformAdmin = {
  auditLogs: (query) => get('/admin/audit-logs', query),
}

export const newsletter = {
  subscribe: (email) => post('/newsletter/subscribe', { email }, { noAuth: true }),
  subscribers: (q) => get('/newsletter/subscribers', q),
}

export const health = () => get('/health')
