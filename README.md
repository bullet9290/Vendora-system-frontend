# Counter: Vue storefront and shop management

## Run it

```sh
npm install
# Set API_TARGET in .env to your backend root URL.
npm run dev
```

The development proxy forwards `/api/*` to `API_TARGET` and strips `/api`. Production builds use
`VITE_API_URL` or a reverse proxy for `/api`, and need SPA fallback routing to `index.html`.

The platform home is `/`. Customers visit tenant storefronts at `/s/{shop-slug}`. Shop owners create
workspaces at **Create your shop**; signed-in staff manage accessible shops under **Workspaces**.
The frontend resolves a shop slug before loading its storefront and sends its ID as `X-Tenant-ID`
on tenant-scoped business requests. `VITE_TENANT_ID` is an optional development fallback; normal
multi-tenant use should select a shop through its slug or the staff workspace picker. `VITE_SHOP_NAME`
and `VITE_CURRENCY` are platform defaults because storefront resolution currently returns only ID,
name and slug.

## Try it without your backend

```sh
node mock/server.mjs
npm run dev
```

The in-memory mock has sample credentials: `admin@example.com` / `password123`.

## Screens

| Screen | Features |
|---|---|
| Today | Recent sales, pending orders and low stock |
| Workspaces | Accessible shops, storefront links, shop selection |
| Super-admin portal | Platform-wide shop directory, create/pause/reactivate tenants |
| System health | Backend availability and last successful health check |
| Sell | Search or scan, POS basket, discounts, payments, shifts, tags, customer and delivery |
| Sales / receipt | Filter, print, status, delivery, payments and customer messages |
| Products / Categories | Catalog editing, photos, stock movements and stock counts |
| Discounts | Create, edit, pause, code lookup and usage |
| Team | Accounts, roles, permissions, shop members and messages |
| Payments | Tenant-scoped Paystack settings and settlement currency |
| Storefront | Shop-specific catalog, cart, checkout, tracking and account |
| Account / Alerts | Profile, photo, password and notifications |

## Backend contract and assumptions

- Login accepts an optional `tenant_id` and returns `access_token`, `refresh_token` and the session
  tenant ID, optionally wrapped in `data`.
- `GET /tenants` returns only shops the user can access. Creating a tenant should make its creator
  an owner atomically. Tenant membership responses supply `owner`, `admin`, `staff` or `customer`.
- Super-admin access is recognized from `is_superuser` or a `super_admin` role. The portal relies
  on backend authorization for `GET/POST /tenants` and `PATCH /tenants/{tenant_id}`.
- Storefront colors, logo, font, currency, locale, announcement, hero copy, button label/shape,
  catalog copy/layout/colors, footer copy/color, and footer contact/social links are persisted with
  `PATCH /tenants/{tenant_id}/storefront` and returned on tenant/storefront reads.
- Tenant-scoped business routes accept `X-Tenant-ID`. The backend must verify active membership and
  scope every data lookup/mutation to that tenant; frontend guards are not authorization.
- Lists return `{ items, total, page, pages }` or a plain array. Product/sale field names are
  normalized in `src/utils.js` and `src/store.js`.
- A missing active cart is treated as empty when the API returns `404 Active cart not found`.
- Payment initiation can use Paystack, Stripe or manual providers. Verification and provider return
  URLs are controlled by backend endpoints and webhooks.
- The API has no current-shift endpoint, so the POS remembers an open shift in browser storage.
- Tokens are kept in localStorage; HttpOnly cookies require backend support.

## Before production

Confirm backend tenant authorization on every endpoint, especially `/users` and roles APIs which
may be global. Test that changing a tenant header or guessing another tenant's object ID cannot
read or change its products, inventory, carts, discounts, sales, members, notifications or payment
settings. Confirm that super-admin tenant access is globally scoped as intended and that tenant
storefront settings are returned by both `/tenants` and `/tenants/resolve/{slug}` so saved themes
render consistently across devices. Uploaded logo and hero image files remain browser-local; use
public image URLs for those assets. Hero presets, image URL, overlay tint and opacity, plus footer
phone, location, Instagram, Facebook, TikTok and WhatsApp settings are persisted with the
storefront configuration endpoint.
