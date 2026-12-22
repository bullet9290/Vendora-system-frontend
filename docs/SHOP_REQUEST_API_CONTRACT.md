# Shop request and owner administration API contract

The frontend uses these authenticated routes. The backend must derive the requester from the access token and authorize all `/admin/*` routes for the super-admin role.

## Submit a shop request

`POST /tenants/requests`

Request:

```json
{
  "shop_name": "Sunday Market",
  "requested_slug": "sunday-market",
  "message": "Optional business details"
}
```

`shop_name` is required (1–120 characters), `requested_slug` is required (2–80 lowercase letters, numbers, and hyphens), and `message` is nullable (up to 1000 characters). Do not accept a requester `user_id` from the body.

Return the created request, including `id`, `user_id`, `user_name`, `user_email`, `shop_name`, `requested_slug`, `message`, `status` (`pending`), and `created_at`.

## List pending requests

`GET /admin/tenant-requests?status=pending&page=1&page_size=100`

Return a paginated object with `items`, `total`, `page`, `page_size`, and `pages`. Each item includes the request fields above.

## Create a shop from an admin action

`POST /admin/tenants`

Request:

```json
{
  "name": "Sunday Market",
  "slug": "sunday-market",
  "owner_user_id": "user UUID"
}
```

Create the tenant and its active `owner` membership in one transaction. Return the tenant record. Reject duplicate slugs and unknown or inactive users without leaving a partially created tenant.

## Approve a shop request

`POST /admin/tenant-requests/{request_id}/approve`

Request:

```json
{
  "tenant_name": "Sunday Market",
  "tenant_slug": "sunday-market",
  "owner_user_id": "requester UUID"
}
```

Create the tenant, set the selected user (normally the requester) as its active owner, and mark the request approved in one transaction. Return `{ "request": ..., "tenant": ... }`. Reject non-pending requests, duplicate slugs, and unknown or inactive users without partial writes.

## Reject a shop request

`POST /admin/tenant-requests/{request_id}/reject`

Optional request body: `{ "admin_note": "Reason" }`. Mark only a pending request as rejected and return the updated request.

## Change the owner of an existing shop

`PUT /admin/tenants/{tenant_id}/owner`

Request:

```json
{ "user_id": "user UUID" }
```

Transfer ownership atomically: activate or add the selected user as `owner`, and demote the previous owner to `admin` (or the backend's documented non-owner role). Return the updated tenant and owner membership. Only an authorized super-admin may call this route.
