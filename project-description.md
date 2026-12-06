# MANOC — Complete Backend & Full-Stack Implementation Specification

## 1. Project overview

Build MANOC, a custom apparel and merchandise e-commerce platform with a customer-facing website and an admin management panel.

The existing React frontend and admin panel have already been generated using Figma Make and transferred into the AI IDE.

**Important:** The current design, layouts, styling, components and user experience are approved. Do not redesign them or replace them with a generic template. Your responsibility is to understand the existing frontend, fix functional inconsistencies, connect all screens to real data and implement the complete backend.

### Technology stack

| Layer              | Technology                          |
| ------------------ | ----------------------------------- |
| Frontend           | Existing React application          |
| Frontend hosting   | Vercel                              |
| Backend            | NestJS                              |
| Backend hosting    | Render                              |
| ORM                | Prisma                              |
| Database           | PostgreSQL on Aiven                 |
| Image/file storage | Cloudflare R2                       |
| API style          | REST API, versioned                 |
| Authentication     | JWT access + refresh tokens         |
| Validation         | class-validator / class-transformer |
| API documentation  | Swagger / OpenAPI                   |
| Initial messaging  | Database-backed polling             |
| Future messaging   | WebSockets                          |
| Payments initially | Cash on Delivery                    |
| Future payments    | Online payment gateway integration  |

Use a modular monolith architecture with clearly separated NestJS modules. Avoid unnecessary microservices.

---

# 2. Core business requirements

MANOC primarily sells custom-printed T-shirts, with the possibility of selling pants, mouse pads, mugs and other merchandise.

The business supports three customer purchasing workflows.

### Workflow A — Normal product purchase

1. Customer browses products.
2. Selects a product.
3. Selects available attributes such as colour, material and size.
4. Selects quantity.
5. Adds the product to cart.
6. Proceeds to checkout.
7. Enters delivery details.
8. Selects Cash on Delivery.
9. Places the order.
10. Receives order confirmation and tracking information.

This workflow should not require design customization.

### Workflow B — Predefined MANOC design customization

1. Customer selects a product.
2. Enables customization.
3. Browses designs from the MANOC Design Library.
4. Selects one or more compatible designs.
5. Selects the print zones where each design can be placed.
6. Customizes the design placement using the existing frontend functionality.
7. Selects product attributes and quantity.
8. Sees the applicable price.
9. Adds the customized product to the cart.
10. Completes COD checkout.
11. Order is created with the exact design and customization configuration.

This should be a direct purchasing workflow. It must not create a quotation enquiry.

### Workflow C — Customer uploads their own design

1. Customer selects a product.
2. Enables customer-uploaded design customization.
3. Selects product attributes.
4. Uploads their own design artwork.
5. Places the design in the available print zones using the customization interface.
6. Adds additional designs if allowed by the product configuration.
7. Submits a customization enquiry.
8. Admin reviews the enquiry and artwork.
9. Admin can request clarification or communicate with the customer.
10. Admin prepares a quotation.
11. Customer receives the quotation.
12. Customer accepts or rejects it.
13. When accepted, the system creates an order from the accepted quotation.
14. Customer completes checkout using the available payment method, initially COD.

**Important:** Customer-uploaded artwork must not automatically enter the normal checkout flow. It must go through admin review and quotation approval first.

The quotation must preserve its own version and pricing snapshot. Editing a quotation after sending it must create a new version rather than silently changing the original.

---

# 3. Architecture and project structure

Use a modular, feature-oriented NestJS architecture.

Suggested structure:

```text
backend/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
│
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   │
│   ├── common/
│   │   ├── decorators/
│   │   ├── guards/
│   │   ├── interceptors/
│   │   ├── filters/
│   │   ├── pipes/
│   │   ├── dto/
│   │   ├── enums/
│   │   ├── interfaces/
│   │   ├── constants/
│   │   └── utils/
│   │
│   ├── config/
│   ├── database/
│   ├── auth/
│   ├── users/
│   ├── addresses/
│   ├── catalog/
│   ├── categories/
│   ├── products/
│   ├── product-variants/
│   ├── inventory/
│   ├── designs/
│   ├── customization/
│   ├── printing/
│   ├── pricing/
│   ├── cart/
│   ├── checkout/
│   ├── orders/
│   ├── payments/
│   ├── enquiries/
│   ├── quotations/
│   ├── conversations/
│   ├── messages/
│   ├── production/
│   ├── shipments/
│   ├── uploads/
│   ├── notifications/
│   ├── audit-logs/
│   ├── dashboard/
│   └── health/
│
├── test/
├── .env.example
├── package.json
└── README.md
```

Each feature module should own its:

- Controller
- Service
- DTOs
- Module definition
- Relevant business logic
- Tests

Keep controllers thin. Business rules belong in services or dedicated domain services.

Avoid:

- Putting all logic in one service.
- Direct Prisma queries inside controllers.
- Duplicating business logic across modules.
- Returning raw Prisma entities directly from API endpoints.
- Circular module dependencies.
- Creating unnecessary abstractions for simple operations.

Use dependency injection and clearly defined service boundaries.

---

# 4. Database architecture and Prisma schema planning

Design the PostgreSQL database carefully before implementing business APIs.

Use relational tables for core business data. Use JSON fields only for genuinely flexible snapshots or configuration metadata, not as a replacement for proper relationships.

Use UUID primary keys for business entities.

Use `createdAt` and `updatedAt` timestamps consistently. Use `Decimal` for all monetary values. Never use floating-point numbers for money.

Store monetary amounts with an explicit currency, initially INR.

Use database indexes, unique constraints and foreign keys appropriately.

## 4.1 User and authentication models

### User

Suggested fields:

- id
- name
- email
- phone
- passwordHash
- role
- isActive
- emailVerifiedAt
- phoneVerifiedAt
- createdAt
- updatedAt
- deletedAt (where appropriate)

Roles:

- ADMIN
- CUSTOMER

Do not create unnecessary role complexity. However, implement role-based authorization so additional roles can be added later.

### RefreshToken / Session

Suggested fields:

- id
- userId
- tokenHash
- expiresAt
- revokedAt
- createdAt
- userAgent (optional)
- ipAddress (optional)

Store hashed refresh tokens, not plaintext tokens.

Implement access-token expiry, refresh-token rotation, revocation and logout.

Do not store passwords or sensitive authentication tokens in logs.

## 4.2 Customer addresses

### Address

Fields:

- id
- userId
- fullName
- phone
- addressLine1
- addressLine2
- landmark
- city
- state
- postalCode
- country
- isDefault
- createdAt
- updatedAt

An order must preserve its delivery address as a snapshot. Changing a saved address must not modify an existing order.

## 4.3 Product catalogue

### Category

Fields:

- id
- name
- slug
- description
- image
- parentId (optional)
- isActive
- sortOrder

Support nested categories if required by the existing frontend.

### Product

Fields:

- id
- name
- slug
- description
- skuPrefix
- categoryId
- status
- basePrice
- hasVariants
- isCustomizable
- allowPredefinedDesigns
- allowCustomerUploads
- createdAt
- updatedAt
- deletedAt

Do not assume all products are T-shirts. Product types and configurations must support different merchandise categories.

### ProductImage

Fields:

- id
- productId
- fileAssetId
- altText
- sortOrder
- isPrimary

### Product attributes

Support product-specific attributes such as:

- Colour
- Material
- Size

Use a flexible relational attribute structure.

Suggested models:

- ProductAttribute
- ProductAttributeValue
- ProductVariant
- ProductVariantAttributeValue

A product can have multiple attributes, and variants represent valid combinations.

Example:

T-shirt:

- Colour: Black, White, Blue
- Size: S, M, L, XL
- Material: Cotton, Polyester

Each valid combination can have its own SKU, price, stock and active status.

### ProductVariant

Fields:

- id
- productId
- sku
- price
- compareAtPrice (optional)
- stockQuantity
- reservedQuantity
- isActive
- createdAt
- updatedAt

Enforce unique SKU values.

Do not generate variants by blindly creating every possible combination. Generate valid combinations and allow admins to disable invalid combinations.

Product variant prices should be authoritative for checkout.

## 4.4 Design library

### Design

Fields:

- id
- name
- slug
- description
- category
- fileAssetId
- previewAssetId
- status
- createdAt
- updatedAt

### DesignProductCompatibility

Connect designs to products they can be used on.

### DesignZoneCompatibility

Connect designs to permitted print zones.

### DesignPrintSizeCompatibility

Connect designs to supported print sizes.

Do not hardcode design compatibility in React.

The backend must validate that a selected design is active and compatible with the requested product, zone and print configuration.

## 4.5 Customization and printing configuration

The system must support product-specific customization settings.

Suggested models:

- ProductCustomizationConfig
- PrintProfile
- PrintZone
- ProductPrintZone
- PrintSize
- ProductPrintSize
- DesignPlacement

### ProductCustomizationConfig

Fields:

- id
- productId
- allowPredefinedDesigns
- allowCustomerUploads
- maxDesignsPerProduct
- isEnabled

### PrintProfile

Fields:

- id
- name
- printingMethod
- description
- isActive

Initially, use DTF printing.

Keep the printing method configurable for future expansion.

### PrintZone

Fields:

- id
- name
- slug
- description

Examples:

- Left chest
- Right chest
- Front
- Back
- Left thigh
- Right thigh
- Wrap

### ProductPrintZone

Fields:

- id
- productId
- printZoneId
- printProfileId
- isEnabled
- printableWidth
- printableHeight
- coordinate configuration
- createdAt
- updatedAt

### PrintSize

Fields:

- id
- name
- width
- height
- unit
- isActive

Support fixed print sizes and product-specific restrictions.

### DesignPlacement

The placement configuration should preserve:

- Design reference
- Print zone
- Position X
- Position Y
- Width
- Height
- Rotation
- Scale
- Layer/order if applicable
- Any other positioning values actually required by the existing customization interface

Define coordinate units and normalization consistently between frontend and backend.

The frontend must not be trusted to validate printable boundaries.

The backend must validate that the placement fits within the permitted print zone and configured print dimensions.

## 4.6 Pricing engine

Pricing must be managed centrally by the backend.

Suggested models:

- PricingRule
- PricingRuleCondition
- PricingRuleAdjustment
- BulkPricingTier

Support rules based on:

- Product
- Variant
- Material
- Size
- Print size
- Printing method
- Number of designs
- Quantity
- Bulk order quantity ranges
- Fixed adjustments
- Percentage adjustments
- Discounts

The exact rules and precedence should be configurable.

Do not hardcode the current frontend calculator's ₹399 base price or adjustment logic into production services.

The backend must calculate the final price.

The frontend may display an estimated calculation, but checkout must recalculate and validate all prices server-side.

Persist a complete price breakdown with every order item or quotation item.

## 4.7 Cart

Suggested models:

- Cart
- CartItem
- CartItemCustomization
- CartItemDesignPlacement

A cart item should preserve:

- Product
- Product variant
- Quantity
- Selected attributes
- Selected predefined designs
- Print zones
- Design placements
- Applicable customization options
- Calculated price preview

Do not treat frontend cart totals as authoritative.

When checkout begins, revalidate the cart against current product availability, pricing, variant status and customization configuration.

## 4.8 Enquiries and uploaded artwork

### Enquiry

Fields:

- id
- enquiryNumber
- customerId
- status
- enquiryType
- customerNotes
- adminNotes
- assignedAdminId (optional)
- createdAt
- updatedAt

Suggested statuses:

- SUBMITTED
- UNDER_REVIEW
- NEEDS_INFORMATION
- QUOTATION_SENT
- ACCEPTED
- REJECTED
- CONVERTED
- CANCELLED

### EnquiryItem

Fields:

- id
- enquiryId
- productId
- variantId
- quantity
- selected attributes snapshot
- customization snapshot
- requested details

### ArtworkAsset

Connect uploaded artwork to the enquiry and relevant item.

Store file metadata and R2 references in PostgreSQL, not the binary file itself.

Support:

- Original file
- Preview
- File type
- File size
- Upload status
- Ownership
- Visibility/access level

## 4.9 Quotations

### Quotation

Fields:

- id
- quotationNumber
- enquiryId
- version
- status
- subtotal
- discount
- tax
- shippingCharge
- total
- currency
- validUntil
- customerNotes
- adminNotes
- createdByAdminId
- createdAt
- updatedAt

### QuotationItem

Fields:

- id
- quotationId
- productId
- variantId
- product snapshot
- customization snapshot
- quantity
- unitPrice
- totalPrice
- priceBreakdown

Once a quotation version has been sent to the customer, it must be immutable.

Changes should create a new quotation version.

Record acceptance or rejection timestamps and the user who performed the action.

When accepted, create the order from the accepted quotation using a database transaction. Prevent duplicate order creation if the acceptance request is repeated.

## 4.10 Orders

### Order

Fields:

- id
- orderNumber
- customerId
- source
- status
- paymentStatus
- fulfillmentStatus
- subtotal
- discount
- tax
- shippingCharge
- total
- currency
- paymentMethod
- deliveryAddressSnapshot
- customerNotes
- createdAt
- updatedAt

Suggested order statuses:

- PENDING
- CONFIRMED
- PROCESSING
- SHIPPED
- DELIVERED
- CANCELLED

Use separate payment and fulfillment statuses rather than forcing every business process into one status field.

### OrderItem

Preserve snapshots of:

- Product name
- Product SKU
- Variant SKU
- Selected attributes
- Unit price
- Quantity
- Design selections
- Print zones
- Design placements
- Printing configuration
- Price breakdown

An order must remain historically accurate even if the admin changes the product, design, pricing rules or customization settings later.

### OrderStatusHistory

Fields:

- id
- orderId
- previousStatus
- newStatus
- changedByUserId
- note
- createdAt

Record every meaningful order state transition.

## 4.11 Payments

Implement a provider-independent payment architecture from the beginning.

### Payment

Fields:

- id
- orderId
- provider
- method
- status
- amount
- currency
- providerReference
- transactionReference
- failureReason
- paidAt
- createdAt
- updatedAt

Initial methods:

- COD

Future methods:

- UPI
- Cards
- Net banking
- Payment gateway supported methods

For COD, payment status should initially be PENDING and become PAID only after the appropriate delivery/payment confirmation.

Do not mark COD orders as paid when the order is created.

Design a payment provider interface so a future gateway can be added without rewriting checkout or order services.

For online payments, verify gateway signatures and payment status on the backend. Never trust a frontend success redirect as proof of payment.

## 4.12 Inventory

### InventoryMovement

Fields:

- id
- productVariantId
- movementType
- quantity
- referenceType
- referenceId
- note
- createdByUserId
- createdAt

Support:

- Initial stock
- Stock addition
- Stock reduction
- Order reservation
- Order cancellation release
- Delivery/fulfilment adjustment
- Manual stock correction

Keep an auditable inventory movement history.

Do not allow concurrent checkouts to oversell stock. Use transactions and atomic conditional updates or an equivalent safe reservation mechanism.

Define when stock is reserved and when it is permanently deducted. Do not deduct the same stock twice during order status changes.

## 4.13 Production and shipments

### ProductionJob

Fields:

- id
- orderId
- status
- assignedTo (optional)
- startedAt
- completedAt
- notes

Suggested statuses:

- QUEUED
- DESIGN_REVIEW
- READY_FOR_PRINT
- PRINTING
- QUALITY_CHECK
- COMPLETED

### Shipment

Fields:

- id
- orderId
- courier
- trackingNumber
- trackingUrl
- status
- shippedAt
- deliveredAt

Keep production and shipment processes separate from payment status.

## 4.14 Conversations and messages

### Conversation

Fields:

- id
- customerId
- enquiryId (optional)
- orderId (optional)
- status
- createdAt
- updatedAt

### Message

Fields:

- id
- conversationId
- senderId
- messageType
- content
- fileAssetId (optional)
- readAt
- createdAt

Initially use REST APIs with polling.

Design the messaging service so WebSockets can be introduced later without changing the underlying message model.

Enforce conversation access permissions. Customers must not read another customer's conversations.

## 4.15 Admin audit logs

This is a required feature, not an optional enhancement.

### AuditLog

Fields:

- id
- actorUserId
- action
- entityType
- entityId
- beforeData
- afterData
- metadata
- ipAddress
- userAgent
- createdAt

Record important admin actions, including:

- Login/logout and security events
- Product creation, update and deletion
- Product activation/deactivation
- Variant and price changes
- Stock adjustments
- Design uploads and status changes
- Customization configuration changes
- Printing configuration changes
- Pricing rule changes
- Enquiry status changes
- Quotation creation, editing and sending
- Order status changes
- Shipment updates
- Customer account changes
- Admin settings changes

Audit logs should be append-only from normal application workflows.

Do not allow admins to edit or delete audit records through the normal admin API.

Capture the actor, entity, action, timestamp and relevant before/after values.

Avoid storing passwords, access tokens, payment secrets or sensitive personal information in audit payloads.

For important business operations, write the business update and audit record in the same database transaction.

---

# 5. API design standards

Use a consistent REST API structure.

Base URL:

```text
/api/v1
```

Use plural resource names, HTTP methods correctly and consistent response formats.

Suggested response format:

```json
{
  "success": true,
  "data": {},
  "meta": {},
  "message": "Request completed successfully"
}
```

Use a consistent error structure:

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request",
  "details": []
}
```

Do not expose internal stack traces or database errors in production.

## 5.1 Authentication APIs

```text
POST   /auth/register
POST   /auth/login
POST   /auth/refresh
POST   /auth/logout
GET    /auth/me
POST   /auth/forgot-password
POST   /auth/reset-password
```

Implement appropriate email/phone verification if required by the existing account flows.

## 5.2 Public catalogue APIs

```text
GET    /categories
GET    /categories/:slug

GET    /products
GET    /products/:slug
GET    /products/:id/variants
GET    /products/:id/customization-config
GET    /products/:id/print-zones
GET    /products/:id/print-sizes

GET    /designs
GET    /designs/:id
GET    /products/:id/compatible-designs
```

Public endpoints must only return active and published products, designs and configurations.

Avoid returning internal admin-only data.

## 5.3 Cart and checkout APIs

```text
GET    /cart
POST   /cart/items
PATCH  /cart/items/:id
DELETE /cart/items/:id

POST   /checkout/validate
POST   /checkout
GET    /orders/:orderNumber
```

Checkout must be server-authoritative.

The frontend sends selected product/variant IDs, quantities, design references, customization placements and delivery details. The backend validates all of them and calculates the final amount.

Never accept a client-submitted total as the final order amount.

## 5.4 Enquiry APIs

```text
POST   /enquiries
GET    /enquiries/my
GET    /enquiries/:id
POST   /enquiries/:id/messages
```

Enquiry submission must validate uploaded artwork ownership, product compatibility, quantity and customization limits.

## 5.5 Quotation APIs

```text
GET    /quotations/my
GET    /quotations/:id
POST   /quotations/:id/accept
POST   /quotations/:id/reject
```

Only the intended customer can accept or reject their quotation.

## 5.6 Customer order APIs

```text
GET    /orders/my
GET    /orders/:orderNumber
POST   /orders/:id/cancel
```

Cancellation must follow defined business rules and update stock reservations safely.

## 5.7 Admin APIs

Use the same versioned API, protected by authentication and ADMIN role authorization.

```text
GET    /admin/dashboard

GET    /admin/products
POST   /admin/products
GET    /admin/products/:id
PATCH  /admin/products/:id
DELETE /admin/products/:id

GET    /admin/variants
POST   /admin/variants
PATCH  /admin/variants/:id

GET    /admin/designs
POST   /admin/designs
PATCH  /admin/designs/:id
DELETE /admin/designs/:id

GET    /admin/customization-configs
PUT    /admin/products/:id/customization-config

GET    /admin/print-profiles
POST   /admin/print-profiles
PATCH  /admin/print-profiles/:id

GET    /admin/pricing-rules
POST   /admin/pricing-rules
PATCH  /admin/pricing-rules/:id

GET    /admin/enquiries
GET    /admin/enquiries/:id
PATCH  /admin/enquiries/:id/status

POST   /admin/enquiries/:id/quotations
PATCH  /admin/quotations/:id
POST   /admin/quotations/:id/send

GET    /admin/orders
GET    /admin/orders/:id
PATCH  /admin/orders/:id/status

GET    /admin/inventory
POST   /admin/inventory/adjustments

GET    /admin/production
PATCH  /admin/production/:id

GET    /admin/shipments
POST   /admin/shipments
PATCH  /admin/shipments/:id

GET    /admin/customers
GET    /admin/customers/:id

GET    /admin/conversations
GET    /admin/conversations/:id/messages
POST   /admin/conversations/:id/messages

GET    /admin/audit-logs
GET    /admin/audit-logs/:id
```

These are resource and capability requirements. Adjust exact routes to fit a consistent API design, but do not omit the underlying functionality.

---

# 6. Checkout and order consistency

Checkout is one of the most important parts of this application.

Implement checkout as a dedicated backend use case.

The checkout process must:

1. Validate customer identity.
2. Validate delivery address.
3. Load current product and variant data from PostgreSQL.
4. Verify that all products and variants are active.
5. Verify available stock.
6. Validate customization permissions.
7. Validate predefined design compatibility.
8. Validate print zones and print sizes.
9. Validate design placements and maximum design count.
10. Recalculate product and customization prices.
11. Calculate discounts, shipping and applicable taxes.
12. Validate the selected payment method.
13. Create the order and order items with snapshots.
14. Reserve stock safely.
15. Create the payment record.
16. Write order history and audit records.
17. Commit all related database changes atomically.

Use Prisma transactions for operations that must succeed or fail together.

Implement idempotency for order creation so repeated requests caused by network retries do not create duplicate orders.

Use an idempotency key for checkout requests and store the resulting order reference.

Define a clear order confirmation response for the frontend.

Do not let the browser determine whether an order is successfully placed based only on a local state change.

---

# 7. File uploads and Cloudflare R2

Use Cloudflare R2 for:

- Product images
- Design artwork
- Design previews
- Customer-uploaded artwork
- Customization previews, if persisted
- Relevant message attachments

Use a dedicated `UploadsModule` and provider-independent storage service.

The application should not store binary files directly in PostgreSQL.

Suggested flow:

1. Frontend requests an upload authorization from the backend.
2. Backend authenticates the user and validates the requested file category.
3. Backend generates a short-lived presigned upload URL.
4. Frontend uploads directly to R2.
5. Frontend confirms the upload with the backend.
6. Backend validates the asset metadata and ownership.
7. Backend associates the asset with the relevant product, design, enquiry or message.

Use an `Asset` or `FileAsset` table containing:

- id
- ownerId
- storageProvider
- bucket
- objectKey
- originalFilename
- mimeType
- size
- visibility
- uploadStatus
- createdAt

Important security requirements:

- Validate file size and allowed MIME types.
- Do not trust the extension alone.
- Use unique object keys.
- Restrict customer uploads to permitted file types.
- Keep original customer artwork private.
- Use authorized access or short-lived signed URLs for private assets.
- Avoid exposing private bucket credentials to the frontend.
- Do not allow arbitrary object-key uploads.
- Clean up abandoned uploads and unreferenced assets.

Public product images and private customer artwork should have different access policies.

---

# 8. Efficient data fetching and performance

The website must load efficiently, especially catalogue and product-detail pages.

Implement:

### Pagination

Use server-side pagination for large datasets.

Support:

- `page`
- `limit`
- `sortBy`
- `sortOrder`
- `search`
- Relevant filters

For large or frequently changing admin lists, consider cursor-based pagination.

Set sensible maximum page sizes.

### Product listing

Return only the data needed for product cards:

- Product ID
- Name
- Slug
- Category
- Primary image
- Starting price or price range
- Relevant badges
- Availability

Do not fetch every variant, image, customization rule and design for every product card.

### Product details

Return the data needed for the product-detail page:

- Product information
- Images
- Active variants
- Attribute options
- Customization availability
- Applicable print zones
- Print sizes
- Compatible designs where requested

Use separate endpoints where that avoids fetching large unnecessary payloads.

### Prisma query optimization

- Select only required fields.
- Avoid unnecessary nested includes.
- Avoid N+1 queries.
- Add indexes for frequently filtered fields.
- Use database pagination.
- Use transactions for consistency.
- Avoid loading all records into memory for filtering.
- Review query plans for expensive catalogue and admin queries.

### Caching

Use caching selectively for relatively stable public catalogue data.

Do not cache personalized carts, checkout calculations, customer-specific quotations or order authorization results in a way that can leak information or create stale business decisions.

Use appropriate cache invalidation when products, designs, prices or customization configurations change.

---

# 9. Security requirements

Implement security from the beginning.

- Password hashing using Argon2 or bcrypt with appropriate settings.
- JWT authentication.
- Refresh-token rotation and revocation.
- Role-based access control.
- DTO validation on all write endpoints.
- Global validation pipe with whitelist and rejection of unexpected fields.
- Rate limiting on login, registration, password reset and upload authorization.
- CORS restricted to approved frontend origins.
- Secure HTTP headers.
- Safe error handling.
- SQL injection prevention through Prisma parameterized operations.
- Ownership checks for customer resources.
- Authorization checks for every admin endpoint.
- Protection against mass assignment.
- Upload validation.
- Audit logging for sensitive operations.
- Secrets stored in environment variables.
- No hardcoded production credentials.
- No sensitive information in logs.

Use HTTPS in production.

The frontend must never receive database credentials, R2 secret keys or payment gateway secrets.

---

# 10. Admin panel functionality

The admin panel must be connected to real backend data.

Implement the following functional areas.

### Dashboard

Display actual metrics:

- Total orders
- Pending orders
- Total enquiries
- Pending quotations
- Revenue
- Recent orders
- Recent enquiries
- Production overview
- Inventory alerts

Define metric calculations consistently. Do not use hardcoded sample values in production.

### Product management

- Create/edit/archive products.
- Upload product images.
- Manage categories.
- Manage attributes.
- Generate valid variant combinations.
- Edit individual variant SKU, price and stock.
- Activate/deactivate variants.
- Configure product customization modes.

### Design library

- Upload designs.
- Edit design metadata.
- Assign compatible products.
- Assign compatible print zones.
- Assign supported print sizes.
- Activate/deactivate designs.
- Preview designs.

### Customization settings

- Enable/disable predefined design customization.
- Enable/disable customer-upload customization.
- Set maximum designs per product.
- Configure available print zones.
- Configure print dimensions.
- Configure supported print sizes.
- Configure compatible printing profiles.

Ensure these settings are actually used by the customer website and validated by the backend.

### Pricing rules

- Create/edit/disable pricing rules.
- Configure product-specific adjustments.
- Configure material and size adjustments.
- Configure printing and design charges.
- Configure quantity-based discounts.
- Preview price calculations.
- View the final calculation breakdown.

### Enquiries and quotations

- View enquiries.
- Review artwork.
- Change enquiry status.
- Communicate with customers.
- Request additional information.
- Create quotations.
- Edit quotations by creating new versions.
- Send quotations.
- Track acceptance/rejection.
- Convert accepted quotations into orders.

### Orders and production

- View orders.
- Filter and search orders.
- View order details and customization snapshots.
- Update order status.
- View order history.
- Manage production jobs.
- Manage shipments and tracking.
- Handle cancellation rules.

### Inventory

- View stock by variant.
- Adjust stock.
- View stock movements.
- Identify low-stock items.
- Prevent unsafe manual stock changes.

### Messages

- View customer conversations.
- Send and receive messages.
- Support enquiry- and order-related conversations.
- Enforce customer/admin access restrictions.

### Audit logs

Provide an admin page with:

- Actor/admin
- Action
- Entity type
- Entity ID
- Date and time
- Relevant change summary
- Search and filtering
- Pagination

Audit history should be searchable and read-only.

---

# 11. Frontend integration requirements

Inspect the entire existing React frontend before modifying it.

Identify:

- Existing routes.
- Customer pages.
- Admin pages.
- Forms and inputs.
- Buttons and actions.
- Modal interactions.
- Tables and filters.
- Pagination.
- Existing local sample data.
- Existing state management.
- Existing API service layer.
- Current customization data structures.

Prepare a frontend-to-backend integration map.

For every screen, identify:

1. Data required.
2. API endpoint required.
3. Request payload.
4. Response structure.
5. Loading state.
6. Empty state.
7. Error state.
8. Permission requirements.

Replace static sample data with API integration.

Do not remove working frontend components merely to simplify backend integration.

Fix nonfunctional controls and incorrect navigation, but preserve the approved UI.

Use a centralized API client with:

- Base URL from environment variables.
- Authentication handling.
- Refresh-token handling.
- Standard error handling.
- Request cancellation where useful.
- Typed request/response definitions.

Avoid putting fetch logic directly in every component.

Use a consistent data-fetching approach and avoid unnecessary duplicate requests.

Ensure customer-facing and admin API permissions remain separate.

---

# 12. Deployment and environment configuration

## Frontend — Vercel

Deploy the existing React frontend to Vercel.

Environment variables should include:

```env
VITE_API_BASE_URL=https://your-backend-domain/api/v1
```

Use the appropriate variable prefix if the existing frontend uses a different build tool.

Do not place secrets in frontend environment variables.

## Backend — Render

Deploy the NestJS application as a Render web service.

Configure:

- Production build.
- Production start command.
- Environment variables.
- Health check endpoint.
- CORS.
- Database connection.
- Logging.
- Graceful shutdown.

Use a health endpoint such as:

```text
GET /api/v1/health
```

Keep application startup and database readiness separate where appropriate.

Do not run development migrations automatically on every application startup.

## Database — Aiven PostgreSQL

Use Aiven's connection string and SSL requirements.

Configure Prisma correctly for production.

Use Prisma migrations for schema changes.

Never use `prisma db push` as the normal production deployment strategy.

Use a controlled deployment process:

1. Generate Prisma Client.
2. Build the application.
3. Run reviewed production migrations.
4. Start the application.
5. Verify health checks.

Keep development, staging and production environments separate where practical.

## Cloudflare R2

Configure storage through environment variables:

```env
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=
R2_PUBLIC_BASE_URL=
```

Use private storage by default for customer artwork.

Configure public delivery only for assets intended to be public.

## Example backend environment

```env
NODE_ENV=production
PORT=3000

DATABASE_URL=
DIRECT_URL=

JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
JWT_ACCESS_EXPIRES_IN=
JWT_REFRESH_EXPIRES_IN=

FRONTEND_URL=

R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=
R2_PUBLIC_BASE_URL=

LOG_LEVEL=
```

Adapt the Prisma connection configuration to the Aiven and Prisma versions in use. If connection pooling is used, configure the application and migration connection paths appropriately.

---

# 13. Testing requirements

Do not consider the backend complete just because endpoints return successful responses.

Write tests for critical business flows.

### Authentication

- Register.
- Login.
- Invalid credentials.
- Token refresh.
- Token revocation.
- Admin/customer authorization.

### Product catalogue

- Product listing.
- Filtering and pagination.
- Product details.
- Variant availability.
- Inactive product protection.

### Customization

- Valid predefined design selection.
- Incompatible design rejection.
- Invalid print-zone rejection.
- Exceeding maximum design count.
- Invalid placement rejection.
- Disabled customization rejection.

### Enquiries and quotations

- Customer enquiry creation.
- Artwork ownership validation.
- Admin quotation creation.
- Quotation versioning.
- Customer acceptance.
- Customer rejection.
- Duplicate acceptance protection.
- Order conversion.

### Checkout

- Normal COD purchase.
- Predefined-design COD purchase.
- Invalid product/variant.
- Price changes before checkout.
- Insufficient inventory.
- Duplicate checkout requests.
- Invalid delivery information.
- Failed transaction rollback.

### Inventory and order management

- Stock reservation.
- Order cancellation.
- Reservation release.
- Duplicate stock deduction prevention.
- Concurrent checkout attempts.

### Security

- Customer accessing another customer's order.
- Customer accessing another customer's enquiry.
- Customer accessing private artwork without permission.
- Customer accessing admin APIs.
- Invalid upload requests.

Use unit tests for business logic and integration/e2e tests for important API workflows.

---

# 14. Implementation phases

Do not attempt to implement everything in one massive code-generation step.

Follow these phases and maintain a working application after each phase.

## Phase 1 — Audit and technical planning

- Inspect the complete existing frontend.
- Understand all customer and admin flows.
- Identify missing functionality.
- Identify frontend/backend data mismatches.
- Identify hardcoded data and nonfunctional controls.
- Prepare an API integration map.
- Finalize database relationships and Prisma schema.
- Document key business rules.

Do not redesign the UI.

**Deliverable:** Architecture document, API plan, database model plan and implementation checklist.

## Phase 2 — Backend foundation

- Create NestJS structure.
- Configure Prisma.
- Connect Aiven PostgreSQL.
- Configure environment validation.
- Add global validation and error handling.
- Configure Swagger.
- Configure logging.
- Configure health checks.
- Implement authentication and authorization.
- Create initial migrations and seed data.

**Deliverable:** Working, deployable backend foundation.

## Phase 3 — Catalogue and admin product management

- Categories.
- Products.
- Product images.
- Attributes.
- Variants.
- Inventory basics.
- Design library.
- Printing profiles.
- Print zones.
- Product customization configuration.

**Deliverable:** Admin can manage products and all related configurations through real APIs.

## Phase 4 — Pricing and customer customization

- Pricing engine.
- Compatible design retrieval.
- Product customization configuration retrieval.
- Print-zone validation.
- Design placement validation.
- Dynamic pricing.
- Customer website integration.

**Deliverable:** Both customization workflows can use actual backend configuration.

## Phase 5 — Cart and COD checkout

- Cart APIs.
- Cart persistence.
- Checkout validation.
- Server-side price calculation.
- Stock validation and reservation.
- COD payment records.
- Order creation.
- Order snapshots.
- Order history.
- Customer order tracking.

**Deliverable:** Complete working normal and predefined-design COD purchase flows.

## Phase 6 — Enquiries and quotations

- Customer artwork upload.
- Enquiry creation.
- Admin enquiry management.
- Conversation integration.
- Quotation creation.
- Quotation versioning.
- Customer quotation acceptance/rejection.
- Accepted quotation conversion to order.

**Deliverable:** Complete custom-upload enquiry and quotation workflow.

## Phase 7 — Production, shipment and inventory

- Production management.
- Shipment management.
- Tracking.
- Inventory movement history.
- Stock adjustments.
- Cancellation handling.
- Admin operational dashboards.

**Deliverable:** Complete operational order lifecycle.

## Phase 8 — Audit, security and optimization

- Complete audit logs.
- Review authorization.
- Add rate limiting.
- Optimize database queries.
- Add indexes.
- Add caching where appropriate.
- Add automated tests.
- Review error handling.
- Verify file access restrictions.
- Review logs for sensitive information.

**Deliverable:** Production-ready application.

## Phase 9 — Deployment

- Deploy frontend to Vercel.
- Deploy backend to Render.
- Connect Aiven PostgreSQL.
- Configure Cloudflare R2.
- Run production migrations.
- Verify CORS and authentication.
- Test complete customer and admin workflows in production.

**Deliverable:** Live MANOC application.

---

# 15. Important engineering principles

These are mandatory implementation rules.

1. The backend is the source of truth for product prices, inventory, customization limits, order status and payment status.
2. Never trust client-submitted prices, totals, discounts or stock availability.
3. Use database transactions for operations that affect multiple related records.
4. Use idempotency for checkout and other critical retryable operations.
5. Preserve immutable snapshots for orders and quotations.
6. Keep customer-uploaded artwork private.
7. Validate product, variant, design and print-zone compatibility on the server.
8. Keep the predefined-design and customer-upload enquiry workflows separate.
9. Do not automatically create orders from unapproved customer-upload enquiries.
10. Do not mark COD payments as paid at order creation.
11. Make payment gateway integration possible without rewriting the checkout module.
12. Record meaningful admin actions in audit logs.
13. Maintain inventory movement history.
14. Use consistent API response and error formats.
15. Use database pagination and query optimization.
16. Use proper DTO validation and authorization.
17. Do not expose database models directly through APIs.
18. Do not hardcode product configurations or business pricing rules.
19. Do not store file binaries in PostgreSQL.
20. Do not sacrifice existing approved frontend design to simplify implementation.

---

# 16. Instructions to the AI IDE

Act as a senior software architect and senior full-stack engineer.

Your task is to turn the existing MANOC frontend into a complete, maintainable and production-ready application.

Follow these instructions:

### First: Inspect before coding

Read the complete existing frontend codebase, including customer pages, admin pages, components, routing, types and current state management.

Do not assume that the generated UI is functionally correct.

Identify missing flows, incorrect assumptions, disconnected controls, inconsistent data structures and integration requirements.

Do not delete or replace the existing UI.

### Second: Plan before implementation

Before writing large amounts of code, provide:

1. Frontend audit.
2. Final architecture.
3. Database entity relationship plan.
4. Proposed Prisma schema.
5. API endpoint specification.
6. Customer workflow diagrams.
7. Admin workflow diagrams.
8. Security and authorization plan.
9. Deployment plan.
10. Implementation milestones.

Highlight any conflicts between the current frontend and the business requirements in this document.

Resolve those conflicts explicitly before implementation.

### Third: Implement incrementally

Implement one phase at a time.

For each phase:

- Explain what will be implemented.
- Identify affected frontend and backend files.
- Implement the backend.
- Implement required frontend integration.
- Add validation.
- Add tests.
- Verify the complete flow.
- Update documentation.

Do not proceed with an incomplete database foundation or unresolved business-critical logic.

### Fourth: Maintain engineering quality

Use TypeScript strict mode.

Follow NestJS conventions.

Use Prisma correctly.

Keep modules maintainable.

Write reusable business services.

Use explicit DTOs.

Avoid `any` wherever possible.

Use appropriate enums and relational constraints.

Keep code readable and production-oriented.

Do not introduce unnecessary dependencies.

Do not duplicate logic.

Do not use fake API responses or hardcoded production data.

### Fifth: Documentation

Maintain:

- README.md
- ARCHITECTURE.md
- DATABASE_DESIGN.md
- API_DOCUMENTATION.md
- BUSINESS_FLOWS.md
- DEPLOYMENT.md
- .env.example

Update documentation as implementation progresses.

### Final acceptance criteria

The project is not complete until:

- The customer website uses real backend data.
- Admin pages use real backend data.
- Product and variant management works.
- The design library works.
- Customization configurations are enforced by the backend.
- Normal COD checkout works.
- Predefined-design COD checkout works.
- Customer-upload enquiries work.
- Admin quotations and quotation versioning work.
- Accepted quotations create orders safely.
- Inventory updates are consistent.
- Order and production management work.
- Customer/admin messaging works.
- Audit logs record important admin actions.
- Customer data and private artwork are properly protected.
- API documentation is available.
- Critical business flows have automated tests.
- The application deploys successfully to Vercel, Render, Aiven and Cloudflare R2.

**Most important instruction: Do not just make the frontend buttons work. Implement the actual business rules, database relationships, validation, transactions and complete workflows behind them.**
