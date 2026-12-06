# MANOC — REST API Specification (`/api/v1`)

## 1. Conventions

- **Base URL**: `/api/v1`
- **Swagger / OpenAPI**: `/api/docs` (disabled or auth-protected in production if desired, enabled in staging/dev)
- **Content-Type**: `application/json`
- **Authentication**: `Authorization: Bearer <accessToken>`
- **Idempotency**: Required on `POST /checkout` and `POST /orders/from-quotation/:quotationId` via `Idempotency-Key: <uuid>` header.

### Standard Success Envelope

```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 48,
    "totalPages": 3
  },
  "message": "Request completed successfully"
}
```

### Standard Error Envelope

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request",
  "details": [
    { "field": "postalCode", "message": "Must be a valid 6-digit Indian PIN code" }
  ]
}
```

### Standard Pagination & Filter Query Params
- `page` (default `1`, min `1`)
- `limit` (default `20`, max `100`)
- `sortBy` (whitelisted per resource)
- `sortOrder` (`asc` | `desc`)
- `search` (trimmed search term)
- Cursor pagination (`cursor`, `limit`) supported on high-volume admin endpoints (`GET /admin/audit-logs`, `GET /admin/inventory/movements`).

---

## 2. Health & Public Settings

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Liveness & PostgreSQL readiness check (`{ status: "ok", db: "up" }`) |
| `GET` | `/settings/public` | Public | Currency (`INR`), shipping defaults, free-shipping threshold, COD rules, public contact/social links |

---

## 3. Authentication & Customer Account

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public (Rate-limited) | Register `CUSTOMER`, hash password, issue access + refresh tokens |
| `POST` | `/auth/login` | Public (Rate-limited) | Authenticate email + password, issue access + refresh tokens, write `AuditLog` for admins |
| `POST` | `/auth/refresh` | Public | Validate & rotate hashed `RefreshToken`; revoke family on reuse |
| `POST` | `/auth/logout` | Authenticated | Revoke current refresh token |
| `GET` | `/auth/me` | Authenticated | Return current user profile + role |
| `POST` | `/auth/forgot-password` | Public (Rate-limited) | Generate hashed `PasswordResetToken` |
| `POST` | `/auth/reset-password` | Public (Rate-limited) | Verify reset token, update password hash, revoke all active sessions |
| `PATCH` | `/users/me` | `CUSTOMER` / `ADMIN` | Update name, phone, `newsletterOptIn`, `updatesOptIn` |
| `GET` | `/addresses` | `CUSTOMER` | List saved customer addresses |
| `POST` | `/addresses` | `CUSTOMER` | Create saved address (handles `isDefault` atomically) |
| `PATCH` | `/addresses/:id` | `CUSTOMER` (Owner) | Update saved address |
| `DELETE` | `/addresses/:id` | `CUSTOMER` (Owner) | Delete saved address |

---

## 4. Public Catalogue, Customization & Pricing

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/categories` | Public | Active categories tree/list with product counts |
| `GET` | `/categories/:slug` | Public | Single active category metadata |
| `GET` | `/products` | Public | Paginated active product cards (`id`, `name`, `slug`, `category`, `primaryImage`, `startingPrice`, `badge`, `inStock`, `colors`, `sizes`) |
| `GET` | `/products/:slug` | Public | Full active product detail, images, attributes, active variants (`availableStock = stockQuantity - reservedQuantity`), specs |
| `GET` | `/products/:id/variants` | Public | Active variants for a product |
| `GET` | `/products/:id/customization-config` | Public | `ProductCustomizationConfig`, enabled `ProductPrintZone`s + `PrintProfile`, allowed `ProductPrintSize`s |
| `GET` | `/products/:id/print-zones` | Public | Enabled print zones & printable dimensions |
| `GET` | `/products/:id/print-sizes` | Public | Enabled print sizes per product/zone |
| `GET` | `/products/:id/compatible-designs` | Public | Active MANOC designs compatible with this product |
| `GET` | `/designs` | Public | Paginated active MANOC Design Library entries (filter by `category`, `productId`, `inStock`, `search`) |
| `GET` | `/designs/:id` | Public | Design detail + compatible products, zones, sizes, and active variants |
| `POST` | `/pricing/calculate` | Public | Server-side price breakdown preview for `{ productId, variantId, quantity, placements[] }` |

---

## 5. File Uploads (Cloudflare R2)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/uploads/presign` | Authenticated (Rate-limited) | Validates `category`, `mimeType`, `size`; creates `PENDING` `FileAsset` with server-generated unique `objectKey`; returns short-lived R2 PUT URL |
| `POST` | `/uploads/confirm` | Authenticated (Owner) | Verifies object exists in R2 (`HeadObject`), marks `UPLOADED`, returns asset metadata (`id`, `publicUrl` if public) |
| `GET` | `/uploads/:assetId/signed-url` | Authenticated (`OWNER` or `ADMIN`) | Returns short-lived R2 GET signed URL for private customer artwork or message attachments |

---

## 6. Cart, Checkout & Customer Orders

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/cart` | `CUSTOMER` | Revalidated cart items, server-calculated subtotal, shipping, discount, total, and any availability warnings |
| `POST` | `/cart/items` | `CUSTOMER` | Add normal or predefined-design item; validates variant stock, design/zone/size compatibility & placement bounds |
| `PATCH` | `/cart/items/:id` | `CUSTOMER` (Owner) | Update quantity (validates stock & recalculates pricing preview) |
| `DELETE` | `/cart/items/:id` | `CUSTOMER` (Owner) | Remove cart item |
| `POST` | `/cart/sync` | `CUSTOMER` | Merge guest local bag items into DB cart after login (validating every item server-side) |
| `POST` | `/checkout/validate` | `CUSTOMER` | Validates cart, stock, customization rules, address & COD eligibility; returns authoritative totals |
| `POST` | `/checkout` | `CUSTOMER` | **Transactional & Idempotent (`Idempotency-Key`)**: creates `Order` + `OrderItem` snapshots + `Payment (COD, PENDING)` + `OrderStatusHistory` + `ProductionJob (QUEUED)`, reserves variant stock atomically, clears cart |
| `GET` | `/orders/my` | `CUSTOMER` | Paginated customer orders |
| `GET` | `/orders/:orderNumber` | `CUSTOMER` (Owner) | Order detail + tracking timeline (`status`, `fulfillmentStatus`, `shipments`, `statusHistory`) |
| `POST` | `/orders/:id/cancel` | `CUSTOMER` (Owner) | Cancels eligible order (`PENDING` / `CONFIRMED`), releases reserved stock (`ORDER_CANCELLATION_RELEASE`), updates `OrderStatusHistory` |

---

## 7. Customer Enquiries, Quotations & Messaging

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/enquiries` | Authenticated (or Public for `BULK`/`GENERAL` contact) | Creates `CUSTOM_DESIGN` (requires auth + private `FileAsset` ownership validation + placement/zone/maxDesigns validation), `BULK`, or `GENERAL` enquiry + opens `Conversation` |
| `GET` | `/enquiries/my` | `CUSTOMER` | Paginated customer enquiries |
| `GET` | `/enquiries/:id` | `CUSTOMER` (Owner) | Enquiry detail, items, `ArtworkAsset`s, quotation history, conversation summary |
| `GET` | `/quotations/my` | `CUSTOMER` | Customer quotations (excludes `DRAFT`) |
| `GET` | `/quotations/:id` | `CUSTOMER` (Owner) | Single quotation version with item breakdown |
| `POST` | `/quotations/:id/accept` | `CUSTOMER` (Owner) | Marks `SENT` non-expired quotation `ACCEPTED` and enquiry `ACCEPTED` |
| `POST` | `/quotations/:id/reject` | `CUSTOMER` (Owner) | Marks `SENT` quotation `REJECTED` and enquiry `REJECTED` |
| `POST` | `/orders/from-quotation/:quotationId` | `CUSTOMER` (Owner) | **Transactional & Idempotent**: creates COD `Order` from `ACCEPTED` quotation with `deliveryAddressSnapshot`, sets `Enquiry.status = CONVERTED`, reserves variant stock where applicable |
| `GET` | `/conversations/:id/messages` | `CUSTOMER` (Owner) | Paginated messages (supports `?after=<timestamp>` for 30s polling) |
| `POST` | `/conversations/:id/messages` | `CUSTOMER` (Owner) | Send message with optional private attachment |

---

## 8. Admin APIs (`/api/v1/admin/*` — `ADMIN` Role Required)

### 8.1 Dashboard & Customers
- `GET /admin/dashboard?range=7d|30d` — Live order/enquiry/revenue KPIs, revenue chart points, production stage counts, low-stock alerts, recent orders & enquiries
- `GET /admin/customers` — Paginated customer search
- `GET /admin/customers/:id` — Customer profile, addresses, orders, enquiries
- `PATCH /admin/customers/:id/status` — Activate/deactivate customer account (+ `AuditLog`)

### 8.2 Categories, Products, Attributes & Variants
- `GET /admin/categories`, `POST /admin/categories`, `PATCH /admin/categories/:id`, `DELETE /admin/categories/:id`
- `GET /admin/products`, `POST /admin/products`, `GET /admin/products/:id`, `PATCH /admin/products/:id`, `DELETE /admin/products/:id` (soft archive)
- `POST /admin/products/:id/attributes` / `PATCH /admin/products/:id/attributes/:attrId`
- `POST /admin/products/:id/variants/generate` — Generates valid attribute combinations without duplicates
- `GET /admin/variants`, `POST /admin/variants`, `PATCH /admin/variants/:id`

### 8.3 Design Library, Printing & Customization
- `GET /admin/designs`, `POST /admin/designs`, `GET /admin/designs/:id`, `PATCH /admin/designs/:id`, `DELETE /admin/designs/:id`
- `GET /admin/print-profiles`, `POST /admin/print-profiles`, `PATCH /admin/print-profiles/:id`
- `GET /admin/print-zones`, `POST /admin/print-zones`, `PATCH /admin/print-zones/:id`
- `GET /admin/print-sizes`, `POST /admin/print-sizes`, `PATCH /admin/print-sizes/:id`
- `GET /admin/customization-configs`, `PUT /admin/products/:id/customization-config` (updates config, `ProductPrintZone`s, `ProductPrintSize`s, compatible designs transactionally)

### 8.4 Pricing Rules & Bulk Tiers
- `GET /admin/pricing-rules`, `POST /admin/pricing-rules`, `PATCH /admin/pricing-rules/:id`, `DELETE /admin/pricing-rules/:id`
- `GET /admin/bulk-tiers`, `POST /admin/bulk-tiers`, `PATCH /admin/bulk-tiers/:id`, `DELETE /admin/bulk-tiers/:id`

### 8.5 Enquiries & Versioned Quotations
- `GET /admin/enquiries`, `GET /admin/enquiries/:id`, `PATCH /admin/enquiries/:id/status`, `PATCH /admin/enquiries/:id/assign`
- `PATCH /admin/artwork/:artworkAssetId/review` — Approve or request revision on uploaded artwork
- `GET /admin/quotations` — List quotations across enquiries
- `POST /admin/enquiries/:id/quotations` — Create `DRAFT` quotation (`version = 1` or next version)
- `PATCH /admin/quotations/:id` — Edit **only while `DRAFT`**
- `POST /admin/quotations/:id/send` — Locks quotation (`SENT`), sets `sentAt`, updates `Enquiry.status = QUOTATION_SENT`
- `POST /admin/quotations/:id/revise` — Marks prior `SENT` version `SUPERSEDED` and clones into a new `DRAFT` with `version + 1`

### 8.6 Orders, Production, Shipments, Inventory, Messages, Settings & Audit Logs
- `GET /admin/orders`, `GET /admin/orders/:id`, `PATCH /admin/orders/:id/status`, `PATCH /admin/orders/:id/payment-status`, `POST /admin/orders/:id/notes`
- `GET /admin/inventory`, `GET /admin/inventory/movements`, `POST /admin/inventory/adjustments`
- `GET /admin/production`, `GET /admin/production/:id`, `PATCH /admin/production/:id`
- `GET /admin/shipments`, `POST /admin/shipments`, `PATCH /admin/shipments/:id`
- `GET /admin/conversations`, `GET /admin/conversations/:id/messages`, `POST /admin/conversations/:id/messages`
- `GET /admin/settings`, `PATCH /admin/settings`
- `GET /admin/users/admins`, `POST /admin/users/admins`, `PATCH /admin/users/admins/:id`
- `GET /admin/audit-logs`, `GET /admin/audit-logs/:id` *(Read-only; no POST/PATCH/DELETE endpoints exposed)*
