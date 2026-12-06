# MANOC — System Architecture & Phase 1 Frontend Audit

## 1. Executive Summary & Critical Audit Findings

An inspection of the entire workspace (`manoc-admin/`, `manoc-website/`, `manoc-backend/`) revealed **three structural issues** that must be explicitly resolved before writing Phase 2 code:

1. **Swapped Frontend Folders**:
   - [manoc-admin/src/App.tsx](file:///d:/ProjectsRecent/Manoc-Website/manoc-admin/src/App.tsx) actually contains the **Customer Storefront** (`MANOC®` e-commerce site, 3D WebGL design viewer, Custom Studio, Cart, COD Checkout, Account pages, `public/designs/*.svg`, `public/images/manoc-*.png`).
   - [manoc-website/src/App.tsx](file:///d:/ProjectsRecent/Manoc-Website/manoc-website/src/App.tsx) (together with [AdminPages.tsx](file:///d:/ProjectsRecent/Manoc-Website/manoc-website/src/AdminPages.tsx), [SalesPages.tsx](file:///d:/ProjectsRecent/Manoc-Website/manoc-website/src/SalesPages.tsx), [OperationsPages.tsx](file:///d:/ProjectsRecent/Manoc-Website/manoc-website/src/OperationsPages.tsx), and [ui.tsx](file:///d:/ProjectsRecent/Manoc-Website/manoc-website/src/components/ui.tsx)) actually contains the **Admin Panel**.
   - `manoc-backend/` is currently empty.
   - **Resolution**: At the start of Phase 2, swap the contents of `manoc-admin/` and `manoc-website/` in Git so directory names match their actual applications (`manoc-website` = customer storefront, `manoc-admin` = admin panel).

2. **UI Preservation Rule**:
   - Per specification (§1 & §16), the approved visual design, typography (`DM Sans` + `Instrument Serif` in storefront; `Inter` + Indigo/Slate design tokens in admin), layouts, 3D WebGL viewer, and step-by-step Custom Studio UX must be **preserved**. Functional bugs, disconnected controls, missing auth/routing, and demo adapters will be replaced cleanly with backend API integration.

3. **Data & Workflow Conflicts**:
   - Currency mismatch (`$` USD in customer storefront vs `₹` INR in admin panel and spec §4).
   - Workflow B (Predefined MANOC Designs) mismatch (storefront treats `readyDesigns` as standalone products instead of designs mapped via compatibility rules to catalog products/zones/sizes).
   - Workflow C (Quotation Acceptance → Order Creation) two-step delivery confirmation vs atomic order conversion.
   - Missing Admin Auth, Audit Logs, Quotations list, Customers list, Variants list, and URL routing in the Admin Panel.

---

## 2. Complete Existing Frontend Audit

### 2.1 Customer Storefront Audit (currently in `manoc-admin/`)

**Tech & Routing**: React 19, Vite 8, Tailwind CSS v4, TypeScript 5.7. Uses hash-based routing (`window.location.hash`) in `App.tsx` (lines 798–817). All state is persisted locally in `localStorage` (`manoc-bag`, `manoc-commerce`, `manoc-customer`, `manoc-support`, `manoc-bulk-enquiry`, `manoc-checkout-draft`, `manoc-newsletter`) and `IndexedDB` (`manoc-artwork` via `artworkStore`).

| Screen / Route (`#hash`) | Existing Controls & Behaviour | Hardcoded / Demo Data | Missing Functionality / Gaps |
| --- | --- | --- | --- |
| **Home** (`#home`) | Hero CTAs (`Shop Collection`, `Create Your Own`, `Explore Designs`), 4 category cards, 3 featured ready designs, 4 trending products, Custom Studio teaser, How it Works, Why MANOC, Bulk Orders teaser, newsletter form, WhatsApp FAB | `products` (lines 24–47), `readyDesigns` (431–438), `support` empty object (71), `$75+` USD shipping banner | Live categories/trending products/featured designs from API; newsletter endpoint; configured support contact details |
| **Shop / Categories** (`#shop/:cat`, `#categories`) | Category tabs (`All`, `T-shirts`, `Pants`, `Mouse pads`, `Mugs`), search, price/size/colour/stock filters, sort (`Popularity`, `Newest`, `Price`), Quick View modal, mobile filter drawer | Client-side array filtering, hardcoded USD price buckets (`Under $25`, `$25–$40`, `Over $40`), modulo-based `variantStock()` (239–243) | Server-side pagination (`page`, `limit`, `sortBy`, `sortOrder`, `search`), INR price filter buckets, real category counts |
| **Product Detail** (`#product/:slug`) | 3-crop gallery + zoom modal, colour/material/size selectors, stock indicator, qty stepper, `Add to Cart`, `Customise This Product`, accordions, related products | `Product.materials` with hardcoded `+extra` USD, `variantStock()` modulo formula, static spec/care text | Real variants & attributes from DB; `Customise This Product` only jumps to `CustomStudio` (upload flow) instead of also offering Workflow B (predefined designs); server-side pricing preview |
| **Explore Designs** (`#explore-designs`) | Search, product-type filter (`T-shirt`, `Mug`, `Mouse Pad`), design category pills, `In stock only` toggle, sort, design cards | `readyDesigns` (6 hardcoded items), `/designs/*.svg`, hardcoded `designColours` & stock array | Fetch active designs + compatibility + live variant stock & INR prices from `/designs` and `/products/:id/compatible-designs` |
| **Design Preview** (`#design-preview/:id/:product`) | Custom WebGL 360° 3D viewer (`DesignViewer`, lines 501–578) with 2D SVG fallback, piece/colour/size/qty selectors, size guide, `Add to Cart` | Fixed `placements` per `readyDesigns`, fixed USD prices, canvas `toDataURL` stored in `localStorage` | Needs backend product/zone/size compatibility, dynamic placement support where allowed by `ProductCustomizationConfig`, backend pricing engine calculation |
| **Custom Studio** (`#customise-your-design`) | 6-step wizard (`Product` → `Quantities` → `Print zones` → `Print sizes` → `Artwork` → `Review`), interactive SVG zone canvas (front/back/mug/pad), file upload (PNG/JPG/WebP/PDF ≤10MB), rights checkbox | `printSetup` hardcoded zones/sizes/maxDesigns (245–255), base64 `FileReader` + `IndexedDB`, `"To be confirmed"` estimate | Must load `ProductCustomizationConfig`, `ProductPrintZone`, `ProductPrintSize`, and active variants from API; upload artwork to **private Cloudflare R2** via presigned URL; submit `POST /enquiries`; capture/allow placement coordinates (`x`, `y`, `width`, `height`, `rotation`, `scale`) |
| **Cart** (`#cart`, Bag Modal) | Retail item list (`purchaseBag`, excludes `custom`), qty stepper, remove, subtotal/shipping/total, `Proceed to COD Checkout` | `$6` shipping / free at `$75+`, `localStorage` `manoc-bag` | Authenticated DB cart (`GET/POST/PATCH/DELETE /cart`) + guest cart sync on login; server-authoritative totals & INR shipping rules |
| **Checkout** (`#checkout`) | Delivery form (India mobile & 6-digit PIN validation), saved address dropdown, `Cash on Delivery (COD)` radio, demo acknowledgement checkbox, `Place Demo COD Order` | Demo checkbox (`I understand this is a frontend demo`), client-side `uid('MNC')` order creation, no idempotency key | Call `POST /checkout/validate` then `POST /checkout` with `Idempotency-Key`; replace demo consent with real order confirmation terms; require/handle customer auth |
| **Custom Order** (`#custom-order/:ref`) | Separate checkout for an `Accepted` quotation (`shownEnquiry`), address form, `Place Accepted-Quote Order` | Local `trade.orders` mutation | Connect to `POST /quotations/:id/accept` / `POST /orders/from-quotation/:quotationId` with delivery address snapshot |
| **My Enquiries** (`#my-enquiries/:ref`) | Status filter, enquiry list, detail view, artwork download, quotation breakdown, `Accept`/`Reject` modal, conversation thread, `"Load sample journeys"` & `"Simulate admin update"` controls | `sampleEnquiries()`, `"MANOC · demo"` messages, single `quote` object (no versioning) | Remove demo simulation controls in production; connect to `/enquiries/my`, `/quotations/my`, `/quotations/:id/accept|reject`, `/conversations/:id/messages` (30s polling + manual refresh), signed private artwork URLs |
| **My Orders & Order Confirmation** (`#my-orders`, `#order-confirmation/:ref`) | Order history list, 6-stage `OrderTracking` stepper, status update log, linked enquiry link | `sampleAddress`, `"Simulate next stage"` button, no cancel order button | Connect to `/orders/my`, `/orders/:orderNumber`, and `POST /orders/:id/cancel`; map backend `status` + `fulfillmentStatus` + `OrderStatusHistory` |
| **Auth & Account** (`#login`, `#sign-up`, `#profile`, `#addresses`, `#account-settings`) | Login/Sign Up forms, sample account button, Profile edit, Saved Addresses CRUD, Notification prefs | Password not stored/verified, single local profile object, `"Sign out of demo"` | Real JWT auth (`/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/me`), **Forgot Password & Reset Password** screens, multi-address API with `isDefault` |
| **Bulk Orders / Contact / Policies** (`#bulk-orders`, `#contact`, policy pages) | Bulk enquiry form, contact form, WhatsApp CTA, 4 policy pages | Saved to `manoc-support` / `manoc-bulk-enquiry` in `localStorage` | Connect Bulk Orders (`enquiryType: BULK`) and Contact (`GENERAL`) to backend; populate `support` from public settings API |

---

### 2.2 Admin Panel Audit (currently in `manoc-website/`)

**Tech & Routing**: React 19, Vite 8, Tailwind CSS v4, TypeScript 5.7. Uses a single `useState("Dashboard")` in `App.tsx` (lines 1173–1244) — **no URL routing** and **no authentication guard**. Every dataset is static in-file mock arrays.

| Admin Screen | File & Location | Existing UI & Controls | Nonfunctional Controls & Missing Features |
| --- | --- | --- | --- |
| **Authentication** | *(Missing)* | None; Topbar & Sidebar hardcode `"Ashwin Shetty / Administrator"` | Must add Admin Login page, JWT session + refresh, `ADMIN` role guard, Profile & Logout buttons (currently dead buttons in Sidebar lines 540–547 & Topbar 674–681) |
| **Global Shell** | `src/App.tsx` (442–688) | Collapsible Sidebar, Topbar breadcrumbs, Global search input, Notifications bell popover | Global search is unattached; Notifications bell shows hardcoded `"3 orders need attention"`; sidebar counts (`12`, `5`, `8`, `3`) are hardcoded |
| **Dashboard** | `src/App.tsx` (776–993) | 4 KPI `MetricCard`s, `LineChart` (7/30 days), `Production overview` bars, `Recent orders` table, `Pending enquiries` list | All metrics & chart points hardcoded; `Open production board`, `View all`, and row eye icons have no `onClick` handlers; missing **Inventory alerts** widget required by spec §10 |
| **Products & Product Form** | `src/App.tsx` (995–1155), `AdminPages.tsx` (218–617) | Products table with search/category/status/pagination; 5-tab `ProductFormPage` (Basic Info, Attributes `TagEditor`, Variants table, Customization toggles/zones/designs, Printing Config) | `Edit` button opens `Add Product` with hardcoded `"Classic Cotton T-Shirt"`; `Save draft` / `Save product` just call `onBack()`; `More` action menu empty; image upload buttons (`+`, `Upload`) have no file picker/R2 flow; `Add attribute` & `Regenerate combinations` buttons are dead; `Available print sizes` `TagEditor` passes `onChange={() => {}}` |
| **Product Variants** | *(Missing — renders `ComingSoon`)* | Sidebar link exists (`Product Variants`), renders `ComingSoon` | Needs dedicated cross-product variants search/filter/inline-edit view (or redirect/filter into Variants manager) |
| **Design Library** | `AdminPages.tsx` (668–972) | Grid/table toggle, search/category filter, inline `Upload design` panel (name, category, description, compatible products/zones/sizes, status, artwork dropzone) | `Upload`, `Save draft`, `Publish design`, `Edit`, `Preview` buttons do not persist or upload files; no delete/deactivate endpoint integration |
| **Customization Settings** | `AdminPages.tsx` (982–1163) | Product selector, customization fields, interactive SVG Garment/Pants print-zone preview, left zone list + zone editor (`width`, `height`, `sizes`, `Active` toggle) | `Save configuration`, `Edit` colours, `Add custom zone`, zone `Toggle` (`onChange={() => {}}`) are nonfunctional; no `PrintProfile` selector per zone; missing `allowPredefinedDesigns` / `allowCustomerUploads` toggles here |
| **Pricing Rules** | `AdminPages.tsx` (1165–1408) | Pricing rules table, variant-based pricing summary cards, live interactive **Pricing calculator** sidebar | Calculator hardcodes `399` base price & `if/else` discounts in React; `Add rule`, `Edit`, `Manage variants`, `Review changes`, `Save pricing` buttons are nonfunctional |
| **Orders & Order Detail** | `SalesPages.tsx` (142–622) | Status filter tabs, search, pagination, Order Detail with 5-step timeline, item & customization snapshot, artwork/PDF download, internal notes, customer/payment/delivery cards, `ConfirmDialog` for status update | `Create order` button dead; `Eye` icon opens hardcoded `#MN-1048` regardless of row; status update only mutates local React state; `Preview`/`Download` artwork buttons dead; missing **Payment status** update control (e.g., marking COD as `PAID` on delivery) and **Cancel order** flow |
| **Enquiries & Enquiry Detail** | `SalesPages.tsx` (624–1027) | Status filter tabs, search, table; Detail view with customer/size breakdown, uploaded artwork box, conversation thread, sticky **Quotation builder** (line items, shipping, expiry, notes, Draft/Send/lifecycle buttons) | Clicking `View` opens hardcoded `#ENQ-0291`; reply input & send button dead; quotation builder mutates local state only without **quotation versioning** (spec §4.9: editing a sent quote must create v2, not overwrite v1) or `Quotation` conversion status |
| **Quotations** | *(Missing — renders `ComingSoon`)* | Sidebar link exists (`Quotations`), renders `ComingSoon` | Needs dedicated Quotations list page (filter by Draft/Sent/Accepted/Rejected/Expired, version badge, jump to Enquiry) |
| **Customers** | *(Missing — renders `ComingSoon`)* | Sidebar link exists (`Customers`), renders `ComingSoon` | Needs Customers list + detail drawer/page (profile, addresses, order count, enquiry count, active/inactive toggle) per `/admin/customers` |
| **Inventory** | `OperationsPages.tsx` (327–478) | 3 summary KPIs, search & low-stock filter, variant stock table (`Available`, `Reserved`, `Stock level`), `Adjust stock` modal | Search & filter inputs unconnected; `Record adjustment` closes modal without saving; `Export inventory` dead; missing **Inventory Movement History** tab/drawer |
| **Production & Detail** | `OperationsPages.tsx` (480–669) | 6-column Kanban board (`Artwork Verification` → `Packed and Ready to Ship`), Production Detail with 6-step progress, artwork preview, specs, checklist, `ConfirmDialog` | Clicking any job opens hardcoded `#MN-1048`; stage update & checklist checkboxes don't persist; `Open artwork preview` dead |
| **Shipments** | `OperationsPages.tsx` (671–842) | Shipments table + `Update shipment` modal (courier, tracking #, date, status, COD amount, internal note) | `Create shipment` button, search input, and `Save shipment` modal submit are nonfunctional |
| **Messages** | `OperationsPages.tsx` (145–325) | Split-pane inbox, search, 30s polling timestamp + manual refresh spinner, attachment card, message composer | Uses hardcoded `conversations` array; reply `sent` state is global across threads rather than per-conversation; attachment clip button has no file upload |
| **Settings** | `OperationsPages.tsx` (844–1142) | 8-tab settings UI (Business, Contact, Categories, Shipping, COD, Notifications, Admin accounts, General) | `Save changes` button dead; Category CRUD (`Add category`, `Edit`), `Add administrator`, `Manage` are nonfunctional |
| **Audit Logs** | *(Missing completely)* | Not present in Sidebar or any page | **Mandatory requirement** (§4.15 & §10): Must add `Audit Logs` under `SYSTEM` nav with read-only searchable, filterable, paginated table + before/after JSON diff modal |

---

## 3. Explicit Conflict Resolutions (Before Implementation)

| Conflict | Current Frontend | Backend Specification Requirement | Explicit Resolution |
| --- | --- | --- | --- |
| **Folder Names** | `manoc-admin` = Storefront; `manoc-website` = Admin | Separate Customer Website and Admin Panel | Swap folder contents in Git at the start of Phase 2 (`manoc-website` = storefront, `manoc-admin` = admin). |
| **Currency** | Storefront uses USD (`$`); Admin uses INR (`₹`) | Explicit currency, **initially INR** (§4) | Standardize **both** frontends and backend on `INR` (`₹`, `en-IN` formatting). Shipping thresholds & pricing rules come from backend `SystemSetting` / `PricingRule`. |
| **Workflow B (Predefined Designs)** | `Explore Designs` uses standalone `readyDesigns` with fixed product/placement/price; Product page `"Customise"` only opens upload studio | Customer picks a product → enables customization → selects compatible MANOC designs → selects print zones & placements → attributes/qty → backend price → Cart → COD (§2) | Support **both** entry points cleanly: (1) From `Explore Designs` → `Design Preview`: select compatible product/variant/zones/placements backed by `/designs` & `/products/:id/compatible-designs`, calculate price via `/pricing/calculate`, add to Cart; (2) From `Product Detail` → `"Customise This Product"`: let user choose **MANOC Designs (Direct Purchase)** or **Upload Your Own Artwork (Enquiry)**. |
| **Workflow C (Quotation → Order)** | Customer accepts quote (`Accepted`), then goes to `Custom Order` page to enter address & place COD order | §2 steps 12–14 & §4.9: Accept quotation → create order in transaction, prevent duplicates, preserve delivery address snapshot | Keep the customer's 2-step UX while keeping data integrity strict: `POST /quotations/:id/accept` marks quotation `ACCEPTED` (and enquiry `ACCEPTED`). Then `POST /orders/from-quotation/:quotationId` (with `deliveryAddress` / `addressId`, `paymentMethod: COD`, and `Idempotency-Key`) atomically creates the `Order` with delivery snapshot and transitions `Enquiry` to `CONVERTED`. DB enforces `Order.quotationId @unique` so duplicate orders are impossible. |
| **Category, Zone & Size Naming** | Storefront: `Mouse pads`/`Mugs`, `Front`/`Chest`; Admin: `Accessories`/`Drinkware`, `Front centre`/`Left chest` | Single source of truth in PostgreSQL | Seed canonical `Category`, `PrintZone`, `PrintSize`, and `PrintProfile` records in PostgreSQL; both React apps render names/slugs from API responses. |
| **Artwork File Formats** | Storefront accepts PNG/JPG/WebP/PDF (≤10MB); Admin shows `.ai` and `.svg` | Validate file size & allowed MIME types on backend (§7) | Customer artwork uploads accept `image/png`, `image/jpeg`, `image/webp`, `application/pdf`, `image/svg+xml` (up to 15 MB, configurable). Admin design uploads also accept `image/svg+xml`, `image/png`, `application/pdf`, `application/postscript` (`.ai`). Stored privately (customer) or publicly (published design previews) on Cloudflare R2. |
| **Design Placement Coordinates** | Storefront uses `{ x: 50, y: 50 }` zone center + fixed size string | `DesignPlacement` stores `posX, posY, width, height, rotation, scale, layerOrder` and backend validates printable bounds (§4.5) | Normalize coordinates in `%` (`0..100`) relative to printable zone bounds (`printableWidth × printableHeight` in `mm`). When a user selects a zone + print size without dragging, frontend populates default centered placement; if positioned/scaled, backend validates bounding box fits `[0, printableWidth]` × `[0, printableHeight]`. |
| **Order & Production Statuses** | Storefront has 6 combined stages; Admin splits Orders (`Processing`, etc.) and Production (6 stages) | Separate `Order.status`, `Order.paymentStatus`, `Order.fulfillmentStatus`, and `ProductionJob.status` (§4.10, §4.13) | Backend maintains all 4 status enums independently. Customer `OrderTracking` derives its 6 progress milestones cleanly from `Order.status` + `ProductionJob.status` + `Shipment.status` without coupling them in the DB. |

---

## 4. Target Monorepo & Backend Architecture

### 4.1 Monorepo Tooling (`pnpm` Workspaces)
- `pnpm-workspace.yaml` managing:
  - `manoc-website` (Customer Storefront, port `5173`)
  - `manoc-admin` (Admin Panel, port `5174`)
  - `manoc-backend` (NestJS API, port `3000`)
  - `packages/shared` *(optional lightweight shared constants/types)*

### 4.2 NestJS Modular Monolith (`manoc-backend/src/`)

```text
manoc-backend/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
└── src/
    ├── main.ts                      # Helmet, CORS, Global ValidationPipe, Swagger, Versioning (/api/v1)
    ├── app.module.ts
    ├── common/
    │   ├── decorators/              # @CurrentUser(), @Roles(), @Public(), @IdempotencyKey()
    │   ├── guards/                  # JwtAuthGuard, RolesGuard, ThrottlerGuard
    │   ├── interceptors/            # TransformResponseInterceptor, LoggingInterceptor
    │   ├── filters/                 # AllExceptionsFilter (safe prod errors)
    │   ├── dto/                     # PaginationQueryDto, IdParamDto
    │   └── utils/                   # slugify, money/Decimal helpers, crypto hashers
    ├── config/                      # Joi/Zod env schema validation
    ├── database/                    # PrismaModule + PrismaService (graceful shutdown)
    ├── health/                      # GET /api/v1/health (liveness + DB readiness)
    ├── auth/                        # Register, Login, Refresh rotation, Logout, Password Reset
    ├── users/                       # Customer & Admin user management
    ├── addresses/                   # Saved customer addresses
    ├── uploads/                     # Provider-independent StorageService (Cloudflare R2 S3 SDK) + FileAsset
    ├── categories/                  # Nested categories CRUD + public read
    ├── products/                    # Products + ProductImages CRUD + public paginated catalogue
    ├── product-variants/            # Attributes, AttributeValues, valid variant generation, SKUs
    ├── designs/                     # Design library + Product/Zone/PrintSize compatibility
    ├── printing/                    # PrintProfile, PrintZone, PrintSize, ProductPrintZone, ProductPrintSize
    ├── customization/               # ProductCustomizationConfig + placement bounds validator
    ├── pricing/                     # PricingRule, BulkPricingTier + deterministic PricingEngineService
    ├── cart/                        # Persistent cart + placement validation + server price preview
    ├── checkout/                    # Transactional COD checkout, idempotency, stock reservation
    ├── payments/                    # PaymentProvider interface + ManualCodProvider (extensible for Razorpay/UPI)
    ├── orders/                      # Customer & admin order views, cancellation, OrderStatusHistory
    ├── enquiries/                   # Custom & bulk enquiries, private ArtworkAsset links
    ├── quotations/                  # Versioned immutable quotations, send, accept/reject, convert to order
    ├── conversations/               # Conversation access control (enquiry/order scoped)
    ├── messages/                    # Polling-ready REST messages + attachments
    ├── production/                  # 6-stage ProductionJob workflow
    ├── shipments/                   # Shipment & tracking management
    ├── inventory/                   # InventoryMovement ledger, safe atomic reserve/release/deduct/adjust
    ├── audit-logs/                  # Transactional append-only AuditLogsService + read-only query API
    ├── settings/                    # SystemSetting (business profile, shipping, COD, prefixes)
    └── dashboard/                   # Live aggregated KPIs, revenue chart, production summary, low stock
```

### 4.3 Frontend Shared Client Pattern (Both React Apps)
Replace scattered `localStorage` adapters with:
- `src/lib/api.ts`: Centralized `fetch`/Axios client reading `import.meta.env.VITE_API_BASE_URL`, attaching `Authorization: Bearer <accessToken>`, automatically handling `401` token refresh with single-flight promise lock, normalizing API errors, and supporting `AbortController`.
- `src/context/AuthContext.tsx`: Holds authenticated user, login/logout/register, silent refresh on boot.
- `src/types/api.ts`: Typed request/response interfaces matching Swagger DTOs.
- React Router (`react-router-dom`) in both apps (migrating Admin Panel from `useState` and Storefront from ad-hoc hash parsing, or preserving backward-compatible hash redirects if desired).

---

## 5. Frontend-to-Backend Integration Map

### 5.1 Customer Storefront Screens

| Screen | Data Required | API Endpoints | Loading / Empty / Error States | Auth / Permission |
| --- | --- | --- | --- | --- |
| **Home** | Categories, featured designs, trending products, public settings | `GET /categories`, `GET /products?limit=4&sortBy=popularity`, `GET /designs?limit=3`, `GET /settings/public` | Skeleton cards; fallback copy if empty; inline retry banner on error | Public |
| **Shop & Categories** | Paginated products, category counts, filter facets | `GET /categories`, `GET /products?page&limit&category&search&minPrice&maxPrice&size&color&inStock&sortBy&sortOrder` | Grid skeleton; `"Nothing here just yet"` empty state with reset; error banner | Public |
| **Product Detail** | Product info, images, active attributes & variants, customization config, compatible designs | `GET /products/:slug`, `GET /products/:id/variants`, `GET /products/:id/customization-config`, `GET /products/:id/compatible-designs`, `POST /pricing/calculate` | Page skeleton; 404 product-not-found state; disabled unavailable combinations | Public |
| **Explore Designs** | Active designs, compatible product summaries, starting prices | `GET /designs?page&limit&category&productId&inStock&search&sortBy` | Card skeletons; `"Nothing in this corner"` empty state; retry state | Public |
| **Design Preview (Workflow B)** | Design detail, compatible products/variants/zones/sizes, dynamic price | `GET /designs/:id`, `GET /products/:id/customization-config`, `POST /pricing/calculate`, `POST /cart/items` | 3D canvas loading overlay + 2D SVG fallback; out-of-stock disablement; inline add-to-cart error | Public read; `POST /cart/items` (Auth or guest cart merged on login) |
| **Custom Studio (Workflow C)** | Customizable products, variants, print zones & sizes, R2 upload presign | `GET /products?isCustomizable=true&allowCustomerUploads=true`, `GET /products/:id/customization-config`, `POST /uploads/presign`, `POST /uploads/confirm`, `POST /enquiries` | Step validation errors; upload progress bar; disabled submit during upload; error alert | Auth required for `POST /uploads/*` & `POST /enquiries` (prompt login/register seamlessly) |
| **Cart** | Cart items with live variant availability & server-calculated totals | `GET /cart`, `PATCH /cart/items/:id`, `DELETE /cart/items/:id` | Loading spinner; empty cart illustration; stock-changed warning banner | Auth (`CUSTOMER`) + local guest bag synced on login |
| **Checkout** | Validated cart totals, saved addresses, COD availability | `GET /addresses`, `POST /checkout/validate`, `POST /checkout` (with `Idempotency-Key`) | Validation field errors; stock/price mismatch alert; button spinner preventing double submit | Auth (`CUSTOMER`) |
| **My Enquiries & Custom Order** | Enquiry list, detail, signed artwork URLs, quotation versions, messages | `GET /enquiries/my`, `GET /enquiries/:id`, `GET /uploads/:assetId/signed-url`, `POST /quotations/:id/accept\|reject`, `POST /orders/from-quotation/:id`, `GET/POST /conversations/:id/messages` (30s poll) | List skeleton; `"Every idea starts somewhere"` empty state; quote expired/superseded error | Auth (`CUSTOMER` owner only) |
| **My Orders & Tracking** | Order list, detail, status history, shipment tracking | `GET /orders/my`, `GET /orders/:orderNumber`, `POST /orders/:id/cancel` | Order cards skeleton; empty state; cancellation confirmation & error toast | Auth (`CUSTOMER` owner only) |
| **Auth & Account** | Profile, addresses CRUD, password reset | `POST /auth/login\|register\|refresh\|logout\|forgot-password\|reset-password`, `GET/PATCH /users/me`, `GET/POST/PATCH/DELETE /addresses` | Form validation; rate-limit / invalid-credentials alert; saved toast | Public (auth endpoints) / `CUSTOMER` |
| **Bulk / Contact** | Public contact config, enquiry submission | `GET /settings/public`, `POST /enquiries` (`BULK`/`GENERAL`) | Submitting state; confirmation reference card; error alert | Public/Optional Auth |

### 5.2 Admin Panel Screens

| Screen | Data Required | API Endpoints | Loading / Empty / Error States | Auth / Permission |
| --- | --- | --- | --- | --- |
| **Admin Login** | Admin JWT session | `POST /auth/login`, `GET /auth/me` | Submitting spinner; invalid credentials or non-admin rejection | Public → requires `ADMIN` |
| **Dashboard** | Live KPIs, revenue time series, production stage counts, low-stock alerts, recent orders/enquiries | `GET /admin/dashboard?range=7d\|30d` | Card & chart skeletons; zero-state badges; error retry | `ADMIN` |
| **Products & Form** | Paginated products, categories, single product + attributes + variants + customization + images | `GET/POST /admin/products`, `GET/PATCH/DELETE /admin/products/:id`, `POST /admin/products/:id/variants/generate`, `POST /uploads/presign\|confirm` | Table skeleton; `"No products found"`; validation errors per tab | `ADMIN` |
| **Product Variants** | Cross-product variants SKU/price/stock/active list | `GET /admin/variants`, `PATCH /admin/variants/:id` | Table skeleton; empty filter state; inline save error | `ADMIN` |
| **Design Library** | Designs, compatibility relations, R2 artwork upload | `GET/POST /admin/designs`, `PATCH/DELETE /admin/designs/:id`, `POST /uploads/presign\|confirm` | Grid/table skeleton; empty state; upload failure alert | `ADMIN` |
| **Customization Settings** | Products, `ProductCustomizationConfig`, `PrintProfile`, `PrintZone`, `PrintSize` | `GET /admin/products/:id`, `PUT /admin/products/:id/customization-config`, `GET/POST/PATCH /admin/print-profiles`, `GET/POST/PATCH /admin/print-zones`, `GET/POST/PATCH /admin/print-sizes` | Loading overlay on product switch; dimension validation errors | `ADMIN` |
| **Pricing Rules** | Rules, conditions, bulk tiers, live server-side calculation preview | `GET/POST /admin/pricing-rules`, `PATCH/DELETE /admin/pricing-rules/:id`, `POST /pricing/calculate` | Table skeleton; preview spinner; rule conflict error | `ADMIN` |
| **Orders & Detail** | Paginated orders, full snapshot detail, status updates, payment confirmation | `GET /admin/orders`, `GET /admin/orders/:id`, `PATCH /admin/orders/:id/status`, `PATCH /admin/orders/:id/payment-status`, `POST /admin/orders/:id/notes` | Table skeleton; empty filter state; invalid status transition error | `ADMIN` |
| **Enquiries & Quotations** | Enquiries list, detail, private artwork signed URL, quotation versions, send/revise | `GET /admin/enquiries`, `GET/PATCH /admin/enquiries/:id`, `PATCH /admin/enquiries/:id/status`, `GET /admin/quotations`, `POST /admin/enquiries/:id/quotations`, `PATCH /admin/quotations/:id`, `POST /admin/quotations/:id/send`, `POST /admin/quotations/:id/revise` | Artwork loading placeholder; immutable sent-quote guard (prompts creating v2); error banner | `ADMIN` |
| **Customers** | Paginated customers, order/enquiry summaries | `GET /admin/customers`, `GET /admin/customers/:id`, `PATCH /admin/customers/:id/status` | Table skeleton; empty search state | `ADMIN` |
| **Inventory** | Variant stock + reserved counts, movement history, manual adjustments | `GET /admin/inventory`, `GET /admin/inventory/movements`, `POST /admin/inventory/adjustments` | Summary skeletons; negative-stock rejection error | `ADMIN` |
| **Production** | 6-stage Kanban jobs, job detail, checklist, stage transitions | `GET /admin/production`, `GET /admin/production/:id`, `PATCH /admin/production/:id` | Column skeletons; empty column `"0"` badge; transition error | `ADMIN` |
| **Shipments** | Shipments list, create/update modal | `GET /admin/shipments`, `POST /admin/shipments`, `PATCH /admin/shipments/:id` | Table skeleton; tracking validation error | `ADMIN` |
| **Messages** | Conversations list, messages thread (30s poll), R2 attachment upload | `GET /admin/conversations`, `GET/POST /admin/conversations/:id/messages`, `POST /uploads/presign\|confirm` | Thread skeleton; `"No messages yet"`; send failure retry | `ADMIN` |
| **Settings** | Business, Contact, Categories, Shipping, COD, Notifications, Admin users, General | `GET/PATCH /admin/settings`, `GET/POST/PATCH /admin/categories`, `GET/POST/PATCH /admin/users/admins` | Tab loading skeleton; saved confirmation toast | `ADMIN` |
| **Audit Logs** | Read-only searchable/filterable/paginated audit records + JSON diff modal | `GET /admin/audit-logs`, `GET /admin/audit-logs/:id` | Table skeleton; empty filter state | `ADMIN` |

---

## 6. Security, Authorization & Performance Plan

1. **Authentication & Tokens**:
   - Passwords hashed with `argon2` (or `bcrypt` cost ≥ 12).
   - Short-lived JWT Access Token (15 min) + opaque/JWT Refresh Token (7 days) stored **SHA-256 hashed** in `RefreshToken`.
   - Refresh rotation revokes the previous token and issues a new pair; reuse of a revoked refresh token revokes the entire user token family.
2. **Authorization & Ownership**:
   - Global `JwtAuthGuard` + opt-in `@Public()` decorator + `@Roles('ADMIN')` guard on `/admin/*`.
   - Strict resource ownership checks in services (`where: { id, customerId: user.id }`) for orders, enquiries, quotations, conversations, addresses, and private `FileAsset` signed URLs.
3. **Validation & Hardening**:
   - Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`.
   - `@nestjs/throttler` rate limits on `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/uploads/presign`.
   - Helmet security headers, strict `CORS` allowlist (`STOREFRONT_URL`, `ADMIN_URL`).
   - Production exception filter strips Prisma/SQL stack traces.
4. **Performance & Caching**:
   - Select-only Prisma projections on product cards (`GET /products`) — never load all variants, rules, and placements in list endpoints.
   - Database indexes on slugs, statuses, foreign keys, `createdAt`, `orderNumber`, `enquiryNumber`.
   - Selective in-memory / cache-manager TTL caching for public `/categories`, `/products`, `/designs` invalidated on admin mutations; **never** cache carts, checkout, pricing for specific users, quotations, or orders.
