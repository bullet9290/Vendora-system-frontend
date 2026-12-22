# Counter: Vue storefront and shop management

## Run it

```sh
npm install
# Set API_TARGET in .env to your backend root URL.
npm run dev
```

The development proxy forwards `/api/*` to `API_TARGET` and strips `/api`. Production builds use
`VITE_API_URL` or a reverse proxy for `/api`, and need SPA fallback routing to `index.html`.

## Docker and VPS production deployment

The Docker image builds the Vue app and serves it with Nginx. The host Nginx site for
`vendora.sbpafrica.group` proxies frontend traffic to the container. Container Nginx provides SPA
history fallback and forwards same-origin `/api/*` requests to the backend at
`https://vend.sbpafrica.group`, removing the `/api` prefix just like the Vite development proxy.

To run it directly with Docker Compose:

```sh
cp .env.example .env
docker compose up -d --build
docker compose ps
```

Set `API_UPSTREAM` in `.env` to the backend origin. The frontend binds to `127.0.0.1:8081` by
default so it can sit behind the host Nginx reverse proxy.

The deployment workflow installs Nginx and Certbot, writes the host site config, updates its
upstream to the selected container port, and requests an HTTPS certificate for
`vendora.sbpafrica.group`. Point that domain to the VPS and allow ports 80 and 443 through its
firewall. The SSH deploy account must have sudo access. Set the optional `LETSENCRYPT_EMAIL`
environment variable under `production` to receive certificate expiry notices; without it, the
workflow registers with Let's Encrypt without an email address. Keep the Docker frontend port
private; don't expose it publicly.

### GitHub Actions deploy

`.github/workflows/deploy-vps.yml` builds the app for every push to `main` and can also be started
from the Actions tab. It transfers a source archive over SSH, builds the Docker image on the VPS,
and runs `docker compose up`. No VPS credential is committed to the repository.

Add these **environment secrets** under the GitHub `production` environment:

| Secret | Value |
| --- | --- |
| `VPS_HOST` | VPS IP address or SSH hostname |
| `VPS_USERNAME` | Non-root deployment account |
| `VPS_PASSWORD` | That account's SSH password |

Optional **environment variables** under `production`:

| Variable | Default | Value |
| --- | --- | --- |
| `VPS_PORT` | `22` | SSH port if the VPS uses a different port |
| `VPS_APP_DIR` | `/opt/vendora-frontend` | Deployment directory owned by the deploy account |

On Ubuntu, install Docker Engine and the Docker Compose plugin, then make sure the deployment
account can run Docker and write its deployment directory. For example, after creating the account:

```sh
sudo install -d -o "$USER" -g "$USER" /opt/vendora-frontend
sudo usermod -aG docker "$USER"
```

Log out and back in after adding the account to the `docker` group. Create `/opt/vendora-frontend/.env`
on the VPS with the backend origin:

```dotenv
API_UPSTREAM=https://vend.sbpafrica.group
WEB_PORT=8081
```

The workflow leaves this VPS `.env` file in place during deployments. If the frontend container is
not already running, it scans from `WEB_PORT` (default `8081`) for the next free loopback port and
saves the choice in `.env`; the workflow log prints the selected port. Point host Nginx to that port
if it selected a value other than `8081`. Later deployments reuse the saved port. Run
the first deploy by pushing to `main` or selecting **Run workflow**. Check the workflow log and
`docker compose ps` on the VPS.
Use GitHub environment protection rules if production pushes should require review.

This workflow accepts password-based SSH because the VPS account uses a password. Protect
`VPS_PASSWORD` as a GitHub Actions secret, use a dedicated non-root account with only the access it
needs, and rotate the password if it is ever exposed. Membership in the Docker group grants
root-equivalent control of the VPS, so protect this deploy account accordingly. Switching the deployment to an SSH key is the
recommended next security improvement.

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
# Installable PWA

The frontend can be installed as a standalone app on supported browsers. It registers `public/sw.js` on HTTPS (and localhost during development), precaches the app shell and icons, and serves the cached shell when the network is unavailable. API requests are deliberately never cached, so shop data and account details are not stored by the service worker.
After deployment, use the browser's install option (for example, **Install app** in Chrome or **Add to Home Screen** in iOS Safari). Live shop data, checkout, POS actions, and sign-in still require a backend connection.
