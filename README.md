# MANOC — Custom Apparel & Merchandise Platform (Monorepo)

MANOC is a full-stack custom apparel and merchandise e-commerce platform supporting:
- **Workflow A**: Standard product purchases (T-shirts, pants, mugs, mouse pads) with Cash on Delivery (COD) checkout.
- **Workflow B**: Predefined MANOC Design Library customization with compatible product/zone/size validation, dynamic server-side pricing, and direct COD checkout.
- **Workflow C**: Customer-uploaded artwork customization via structured enquiries, private Cloudflare R2 file storage, customer-admin messaging, versioned quotations, acceptance-to-order conversion, and COD checkout.
- **Admin & Operations Panel**: Product/variant catalog, design library, customization & DTF print-zone configuration, pricing rules, enquiries & quotations, orders, 6-stage production board, shipments, inventory movements, customer messaging, settings, and append-only audit logs.

---

## Monorepo Structure

> [!WARNING]
> **Critical Discovery from Phase 1 Audit:** The two existing Figma Make frontend directories currently have **inverted contents** relative to their folder names:
> - `manoc-admin/` currently holds the **Customer Website** React app.
> - `manoc-website/` currently holds the **Admin Panel** React app.
> - `manoc-backend/` is currently empty.
>
> Before Phase 2 begins, these two folders should be swapped (so `manoc-website` = Customer Storefront and `manoc-admin` = Admin Panel) and wired into a `pnpm` workspace (`pnpm-workspace.yaml`). See [ARCHITECTURE.md](file:///d:/ProjectsRecent/Manoc-Website/ARCHITECTURE.md#L1-L40) for details.

Target workspace layout:

```text
Manoc-Website/
├── manoc-website/          # Customer-facing React + Vite + Tailwind v4 storefront
├── manoc-admin/            # Admin & operations React + Vite + Tailwind v4 panel
├── manoc-backend/          # NestJS modular monolith + Prisma + PostgreSQL (Aiven)
├── packages/
│   └── shared/             # (Optional Phase 2) Shared TypeScript enums & API DTO types
├── pnpm-workspace.yaml     # Monorepo workspace definition
├── package.json            # Root scripts (dev, build, lint, test)
├── ARCHITECTURE.md         # Phase 1: Frontend audit, integration map & architecture
├── DATABASE_DESIGN.md      # Phase 1: ER diagram & proposed Prisma schema
├── API_DOCUMENTATION.md    # Phase 1: REST /api/v1 specification & envelopes
├── BUSINESS_FLOWS.md       # Phase 1: Customer & admin workflows and business rules
├── DEPLOYMENT.md           # Phase 1: Vercel, Render, Aiven & Cloudflare R2 plan
└── project-description.md  # Master business & technical specification
```

---

## Tech Stack

| Layer | Technology | Hosting / Service |
| --- | --- | --- |
| Customer Frontend | React 19, Vite 8, Tailwind CSS v4, TypeScript 5.7 | Vercel |
| Admin Panel | React 19, Vite 8, Tailwind CSS v4, TypeScript 5.7 | Vercel |
| Backend API | NestJS (modular monolith), `class-validator`, Swagger/OpenAPI | Render |
| ORM & Database | Prisma ORM, PostgreSQL (UUID PKs, `Decimal(12,2)` INR) | Aiven PostgreSQL |
| Object Storage | S3-compatible presigned uploads (public vs private assets) | Cloudflare R2 |
| Auth & Security | JWT access + rotated/hashed refresh tokens, Argon2/bcrypt, RBAC | NestJS Guards |
| Messaging | REST polling initially, WebSocket-ready schema | NestJS + PostgreSQL |
| Payments | Provider-independent `PaymentProvider` interface (COD initially) | Extensible |

---

## Implementation Roadmap & Checklist

### Phase 1 — Audit & Technical Planning *(Current Deliverable)*
- [x] Inspect complete existing customer storefront and admin panel codebases
- [x] Document frontend audit (existing routes, controls, hardcoded data, missing flows)
- [x] Identify and resolve frontend-vs-specification conflicts (folder swap, INR vs USD, Workflows B & C, order/quotation states)
- [x] Prepare complete frontend-to-backend API integration map
- [x] Finalize relational database design & proposed `schema.prisma`
- [x] Document REST `/api/v1` specification, security model, business flows, and deployment architecture

### Phase 2 — Monorepo Setup & Backend Foundation *(Completed)*
- [x] Swap `manoc-admin` and `manoc-website` folder contents cleanly in Git
- [x] Configure `pnpm-workspace.yaml` and root `package.json`
- [x] Scaffold NestJS application in `manoc-backend/` with strict TypeScript
- [x] Configure Prisma with Aiven PostgreSQL (`DATABASE_URL` + `DIRECT_URL`), String columns & code-level TS enums
- [x] Implement env validation, global validation pipe (`whitelist`, `forbidNonWhitelisted`), standard response/error interceptors & filters, logging, Swagger (`/api/docs`), and `/api/v1/health`
- [x] Implement `AuthModule` (register, login, refresh rotation, logout, forgot/reset password, `GET /auth/me`, RBAC guards)
- [x] Build seed script (`prisma/seed.ts`) with categories, products, variants, print profiles/zones/sizes, designs, pricing rules, and initial admin account
- [x] Add centralized API client + auth login/refresh flow to both React apps (including `AdminLoginPage` in `manoc-admin`)
- [x] Run `prisma migrate dev` (`20261202165046_init`) & `prisma:seed` against Aiven PostgreSQL

### Phase 3 — Catalogue & Admin Product Management *(Completed)*
- [x] `UploadsModule` with Cloudflare R2 S3v4 presigned URL flow (`FileAsset`, zero AWS packages, plus non-prod local dev upload fallback)
- [x] `CategoriesModule`, `ProductsModule`, `ProductVariantsModule`, `InventoryMovement` initial stock & variant updates
- [x] `PrintingModule` (`PrintProfile`, `PrintZone`, `PrintSize`)
- [x] `DesignsModule` (`Design`, product/zone/size compatibility matrices)
- [x] `CustomizationModule` (`ProductCustomizationConfig`, `ProductPrintZone`, `ProductPrintSize`)
- [x] `AuditLogsService` recording transactional audit entries for all catalog/design/customization admin mutations
- [x] Integrated Admin Panel (`Products`, `ProductFormPage` create/edit, `ProductVariantsPage`, `DesignLibraryPage`, `CustomizationPage`, `Settings -> Categories`) with live APIs
- [x] Updated dev ports (`manoc-website`: `5173`, `manoc-admin`: `5174`)

### Phase 4 — Pricing Engine & Customer Customization *(Completed)*
- [x] `PricingModule` (`PricingRule`, `PricingRuleCondition`, `BulkPricingTier`, breakdown calculation)
- [x] `CustomizationValidationService`, `SettingsModule` (`/settings/public`), and Admin `PricingRulesPage` live CRUD + calculator
- [x] Public catalogue & customization endpoints (`/categories`, `/products`, `/designs`, `/pricing/calculate`)
- [x] Integrate Customer Storefront Shop, Product Detail (Workflow B & C options), Explore Designs, Design Preview (Workflow B), and Custom Studio (Workflow C) with live backend data & INR currency (`₹`)

### Phase 5 — Cart & COD Checkout *(Completed)*
- [x] `UsersModule` address CRUD (`/users/me/addresses`)
- [x] `CartModule` (persistent DB cart for authenticated users + guest merge `/cart/sync`)
- [x] `CheckoutModule` (server-authoritative price recalculation, atomic conditional stock reservation transaction, `Idempotency-Key` handling, address snapshot)
- [x] `PaymentsModule` (provider-independent `PaymentProviderAdapter` interface + `ManualCodProvider`)
- [x] `OrdersModule` (order creation, status history, customer `My Orders`, tracking & cancellation with stock release)
- [x] Storefront Cart sync, Saved Addresses, COD Checkout & Order Confirmation/Cancellation wired to real APIs

### Phase 6 — Enquiries, Artwork & Versioned Quotations *(Completed)*
- [x] `EnquiriesModule` (private R2/LOCAL_DEV artwork upload validation, `Enquiry`, `EnquiryItem`, `ArtworkAsset`, bulk/general enquiries via `@OptionalAuth()`)
- [x] `QuotationsModule` (create draft, edit `DRAFT`, send, immutable versioned revise marking prior `SENT` as `SUPERSEDED`, customer accept/reject, atomic idempotent COD conversion to `Order`)
- [x] `ConversationsModule` (polling-based enquiry & order messaging with strict ownership checks, `?after=` cursor, auto `readAt` updates, private attachment validation)
- [x] Integrated Customer Storefront (`CustomStudio` private upload + submit, `Bulk Orders`/`Contact` live enquiries, `My Enquiries` + quotation accept/reject + conversation, `Custom Order` conversion) and Admin Panel (`Enquiries` + `EnquiryDetailPage` artwork review + versioned quotation builder + `Messages`)

### Phase 7 — Production, Shipments, Inventory & Dashboard *(Completed)*
- [x] `ProductionModule` (6-stage production board independent of customer order status, fulfillment sync, printable specs & private artwork access)
- [x] `ShipmentsModule` (manual courier/tracking creation, delivery status sync, fulfillment stock deduction, COD payment confirmation)
- [x] Full `InventoryModule` (movement ledger, manual adjustments guarded against reserved stock, low-stock alerts, shared fulfillment deduction & cancellation release)
- [x] `DashboardModule` (live aggregated KPIs, 14-day chart series, 6-stage production overview, pending enquiries & low-stock alerts)
- [x] Admin `Orders`, `Order Details`, `Quotations`, `Customers`, `Settings`, and Admin team accounts connected to backend APIs

### Phase 8 — Audit Logs, Security Hardening, Caching & Testing *(Completed)*
- [x] `AuditLogsModule` (transactional append-only audit writes with sensitive-key redaction + read-only `GET /admin/audit-logs` & `AuditLogsPage`)
- [x] Rate limiting (`@nestjs/throttler`) on auth, enquiry & upload endpoints, Helmet headers, strict CORS & validation pipes, and removal of debug auth log
- [x] Selective in-memory TTL + deterministic prefix-invalidation caching (`CatalogCacheService`) for public categories, products, designs, and settings
- [x] Expanded unit tests + Supertest E2E suite covering Auth guards, validation, RBAC (`CUSTOMER` blocked with `403` on admin/audit endpoints), Checkout idempotency, Quotation versioning/conversion, Production, Shipments & Inventory

### Phase 9 — Deployment Preparation & Verification
- [x] Aiven PostgreSQL connected and Prisma migrations up to date (`prisma migrate status` / `deploy`)
- [x] Cloudflare R2 dual-bucket (`manoc-assets` public + `manoc-private` private) configured and verified live
- [x] Production deployment blueprints & SPA configs added (`render.yaml`, `manoc-website/vercel.json`, `manoc-admin/vercel.json`, `DEPLOYMENT.md`)
- [ ] Push to Render & Vercel dashboards with production env vars (`FRONTEND_URL`, `ADMIN_URL`, `VITE_API_BASE_URL`, `JWT_*_SECRET`, `R2_*`) and verify live domain CORS preflight & smoke checks
