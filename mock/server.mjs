// Demo backend for trying the UI without the real API. In-memory, sample data, NOT the real contract:
// the schema does not describe success responses, so these shapes are assumptions.
//   node mock/server.mjs   then   npm run dev      (sign in: admin@example.com / password123)
import http from 'node:http'
import { randomUUID as uid } from 'node:crypto'

const now = () => new Date().toISOString()
const page = (all, q) => {
  const p = +q.get('page') || 1, s = +q.get('page_size') || 20
  return { items: all.slice((p - 1) * s, p * s), total: all.length, page: p, page_size: s, pages: Math.max(1, Math.ceil(all.length / s)) }
}
const cats = ['Drinks', 'Groceries', 'Household'].map((name) => ({ id: uid(), name, description: '' }))
const prods = [['Malt drink 330ml', 0, 8, 48], ['Bottled water 1.5L', 0, 6, 120], ['Cocoa powder 500g', 1, 42, 17], ['Jasmine rice 5kg', 1, 135, 4], ['Tomato paste', 1, 7.5, 63], ['Vegetable oil 1L', 1, 38, 22], ['Laundry soap bar', 2, 12, 0], ['Paper towels', 2, 19.5, 31]]
  .map(([name, c, price, quantity], i) => ({ id: uid(), name, sku: `SKU-${100 + i}`, barcode: `60300${i}`, category_id: cats[c].id, selling_price: price, cost_price: price * 0.7, quantity, reorder_level: 5, is_active: true, description: '' }))
const role = { id: uid(), name: 'Manager', description: 'Runs the shop', permissions: [] }
const admin = { id: uid(), first_name: 'Ama', last_name: 'Mensah', email: 'admin@example.com', is_active: true, is_superuser: true, roles: [role], profile: null }
const people = [admin], sales = [], carts = {}
const workspaces = [{ id: uid(), name: 'Counter Demo Shop', slug: 'counter-demo', is_active: true, created_at: now(), updated_at: now() }]
const memberships = new Map([[workspaces[0].id, [{ tenant_id: workspaces[0].id, user_id: admin.id, role: 'owner', is_active: true, created_at: now() }]]])
const find = (list, id) => list.find((x) => x.id === id)

function makeSale(body, items) {
  const lines = items.map((i) => { const p = find(prods, i.product_id); p.quantity -= i.quantity; return { id: uid(), product_id: p.id, product_name: p.name, quantity: i.quantity, unit_price: p.selling_price, line_total: p.selling_price * i.quantity } })
  const subtotal = lines.reduce((n, l) => n + l.line_total, 0)
  const sale = { id: uid(), receipt_number: `R-${1001 + sales.length}`, channel: body.channel || 'ecommerce', status: body.channel === 'pos' ? 'completed' : 'pending', created_at: now(), items: lines, subtotal, tax_amount: +body.tax_amount || 0, total_amount: subtotal + (+body.tax_amount || 0), amount_paid: body.amount_paid, payment_method: body.payment_method, delivery: body.delivery ? { status: 'pending', ...body.delivery } : null }
  sales.unshift(sale)
  return sale
}

function handle(m, path, q, body, headers) {
  const s = path.split('/').filter(Boolean)
  if (path === '/health') return { status: 'ok' }
  if (path === '/users/login') return body.password === 'password123' ? { access_token: 'demo', refresh_token: 'demo-r', token_type: 'bearer', tenant_id: body.tenant_id || workspaces[0].id, user: admin } : [401, { detail: 'Incorrect email or password.' }]
  if (path === '/users/token/refresh') return { access_token: 'demo', refresh_token: 'demo-r', tenant_id: workspaces[0].id }
  const authed = headers.authorization === 'Bearer demo'
  if (path === '/users/me') return authed ? { ...admin, tenant_role: 'owner' } : [401, { detail: 'Not authenticated' }]
  if (s[0] === 'tenants' && s[1] === 'resolve' && m === 'GET') return workspaces.find((item) => item.slug === s[2] && item.is_active) || [404, { detail: 'Shop not found' }]
  if (path === '/tenants') {
    if (!authed) return [401, { detail: 'Not authenticated' }]
    if (m === 'GET') return workspaces
    const tenant = { ...body, id: uid(), is_active: true, created_at: now(), updated_at: now() }
    workspaces.push(tenant)
    memberships.set(tenant.id, [{ tenant_id: tenant.id, user_id: admin.id, role: 'owner', is_active: true, created_at: now() }])
    return tenant
  }
  if (s[0] === 'tenants' && s[2] === 'members') {
    if (!authed) return [401, { detail: 'Not authenticated' }]
    const tenantId = s[1]
    const entries = memberships.get(tenantId) || []
    if (m === 'GET') return entries
    if (m === 'POST') {
      const member = { ...body, tenant_id: tenantId, role: body.role || 'staff', is_active: true, created_at: now() }
      entries.push(member)
      memberships.set(tenantId, entries)
      return member
    }
    const member = entries.find((entry) => entry.user_id === s[3])
    if (m === 'PATCH') { if (member) Object.assign(member, body); return member || [404, { detail: 'Member not found' }] }
    if (m === 'DELETE') { memberships.set(tenantId, entries.filter((entry) => entry.user_id !== s[3])); return {} }
  }
  if (path === '/users/roles') return m === 'GET' ? page([role], q) : role
  if (s[1] === 'roles') return role
  if (path === '/users/permissions') return page([], q)
  if (path === '/users') return m === 'GET' ? page(people, q) : (people.push({ ...body, id: uid(), is_active: true, roles: [] }), {})
  if (s[0] === 'users') return find(people, s[1]) || {}
  if (s[1] === 'categories') {
    if (!s[2]) return m === 'GET' ? page(cats, q) : (cats.push({ ...body, id: uid() }), cats.at(-1))
    return find(cats, s[2]) || [404, {}]
  }
  if (s[1] === 'lookup') return prods.find((p) => p.barcode === s[2] || p.sku === s[2]) || [404, { detail: 'No product with that code' }]
  if (s[1] === 'products') {
    if (s[3] === 'transactions' || s[3] === 'audits') return page([], q)
    if (s[2]) { const p = find(prods, s[2]); if (m === 'PATCH') Object.assign(p, body); return p || [404, {}] }
    if (m === 'POST') { prods.push({ ...body, id: uid() }); return prods.at(-1) }
    const term = (q.get('search') || '').toLowerCase()
    return page(prods.filter((p) => p.name.toLowerCase().includes(term) && (!q.get('category_id') || p.category_id === q.get('category_id')) && (q.get('low_stock_only') !== 'true' || p.quantity <= p.reorder_level)), q)
  }
  if (s[1] === 'transactions') { const p = find(prods, body.product_id); p.quantity += (body.transaction_type === 'removal' ? -1 : 1) * body.quantity; return {} }
  if (path === '/discount/validate') return body.code === 'SAVE10' ? { valid: true, discount_amount: Math.round(body.subtotal * 10) / 100 } : { valid: false, message: 'That code is not recognised.' }
  if (s[0] === 'discount') return page([], q)
  if (s[0] === 'cart') {
    const key = q.get('user_id') || headers['x-session-id']
    const c = (carts[key] ||= [])
    if (path === '/cart/checkout') { const sale = makeSale(body, c); c.length = 0; return sale }
    if (s[1] === 'items' && m === 'POST') { const l = c.find((i) => i.product_id === body.product_id); l ? (l.quantity += body.quantity) : c.push({ ...body }) }
    else if (s[1] === 'items') { const i = c.findIndex((x) => x.product_id === s[2]); m === 'DELETE' ? c.splice(i, 1) : (c[i].quantity = body.quantity) }
    else if (m === 'DELETE') c.length = 0
    return { items: c.map((i) => ({ ...i, product_name: find(prods, i.product_id).name, unit_price: find(prods, i.product_id).selling_price })) }
  }
  if (path === '/sales/tags') return page([], q)
  if (path === '/sales/shifts/open') return { id: uid(), opened_at: now() }
  if (s[1] === 'shifts') return { total_sales: sales.length, expected_cash: 100 }
  if (s[1] === 'receipt') return sales.find((x) => x.receipt_number === s[2]) || [404, {}]
  if (path === '/sales') return m === 'POST' ? makeSale(body, body.items) : page(sales.filter((x) => !q.get('status') || x.status === q.get('status')), q)
  if (s[0] === 'sales') { const x = find(sales, s[1]); if (s[2] === 'status') x.status = body.status; return x || [404, {}] }
  if (s[0] === 'payments') return page([], q)
  if (path === '/notifications/unread-count') return { count: 0 }
  if (s[0] === 'notifications') return page([], q)
  return [404, { detail: 'Not mocked' }]
}

http.createServer((req, res) => {
  let raw = ''
  req.on('data', (d) => (raw += d))
  req.on('end', () => {
    const url = new URL(req.url, 'http://x')
    let out
    try { out = handle(req.method, url.pathname, url.searchParams, raw && req.headers['content-type']?.includes('json') ? JSON.parse(raw) : {}, req.headers) } catch (e) { out = [500, { detail: e.message }] }
    const [status, data] = Array.isArray(out) && typeof out[0] === 'number' ? out : [200, out]
    res.writeHead(status, { 'content-type': 'application/json' })
    res.end(JSON.stringify(data))
  })
}).listen(process.env.PORT || 8000, () => console.log('Mock API on :' + (process.env.PORT || 8000)))
