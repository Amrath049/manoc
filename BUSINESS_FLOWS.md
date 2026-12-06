# MANOC — Business Flows & Core Domain Rules

## 1. Customer Workflows

### Workflow A & B — Direct Purchase (Standard & Predefined MANOC Designs)

```mermaid
flowchart TD
    A["Browse Shop / Product Detail"] --> B{"Enable Customization?"}
    B -- "No (Workflow A)" --> C["Select Variant (Colour, Material, Size) & Qty"]
    B -- "Yes: MANOC Design (Workflow B)" --> D["Browse Compatible MANOC Designs"]
    D --> E["Select Design(s), Print Zone(s) & Print Size(s)"]
    E --> F["Adjust Placement / Preview 3D or 2D Canvas"]
    F --> C
    C --> G["Backend POST /pricing/calculate (Estimate)"]
    G --> H["POST /cart/items (Server validates stock, compatibility & bounds)"]
    H --> I["Review Cart (GET /cart revalidates stock & price)"]
    I --> J["Enter/Select Delivery Address & Select COD"]
    J --> K["POST /checkout (Idempotency-Key)"]
    K --> L["Atomic Tx: Reserve Stock, Create Order + Snapshots + Payment(COD, PENDING) + ProductionJob(QUEUED)"]
    L --> M["Order Confirmation & Live Tracking"]
```

### Workflow C — Customer-Uploaded Design Enquiry & Versioned Quotation

```mermaid
flowchart TD
    A["Select Customizable Product (allowCustomerUploads = true)"] --> B["Choose Variant(s) & Size-wise Quantities"]
    B --> C["Select Enabled Print Zone(s) & Print Size(s)"]
    C --> D["Request Presigned R2 URL (POST /uploads/presign)"]
    D --> E["Upload Private Artwork directly to Cloudflare R2"]
    E --> F["Confirm Upload (POST /uploads/confirm)"]
    F --> G["Assign Artwork & Placement to Each Zone -> POST /enquiries"]
    G --> H["Enquiry Created (SUBMITTED) + Conversation Opened"]
    H --> I["Admin Reviews Artwork & Clarifies via Polling Messages"]
    I --> J["Admin Creates Draft Quotation v1 -> Sends (SENT, immutable)"]
    J --> K{"Customer Decision"}
    K -- "Requests Changes" --> L["Admin Revises -> v1 SUPERSEDED, v2 DRAFT -> SENT"]
    L --> K
    K -- "Rejects" --> M["POST /quotations/:id/reject (No order created)"]
    K -- "Accepts" --> N["POST /quotations/:id/accept (ACCEPTED)"]
    N --> O["Customer Enters Delivery Address & Confirms COD"]
    O --> P["POST /orders/from-quotation/:id (Idempotent Tx -> Order Created, Enquiry CONVERTED)"]
```

---

## 2. Admin Order, Production, Shipment & Inventory Lifecycle

```mermaid
flowchart LR
    O1["Order PENDING / Payment PENDING (COD)"] --> O2["Admin Confirms -> CONFIRMED"]
    O2 --> O3["ProductionJob: QUEUED -> DESIGN_REVIEW -> READY_FOR_PRINT -> PRINTING -> QUALITY_CHECK -> COMPLETED"]
    O2 --> O4["Order PROCESSING"]
    O3 --> O5["Shipment Created (READY_TO_SHIP -> SHIPPED / IN_TRANSIT)"]
    O4 --> O5
    O5 --> O6["Order SHIPPED"]
    O6 --> O7["Delivered -> Shipment DELIVERED, Order DELIVERED"]
    O7 --> O8["COD Payment Confirmed -> Payment PAID + Stock Permanently Deducted"]
    O1 -. "Customer or Admin Cancel" .-> C1["Order CANCELLED -> Release Reserved Stock (ORDER_CANCELLATION_RELEASE)"]
    O2 -. "Admin Cancel before Dispatch" .-> C1
```

---

## 3. Mandatory Business Rules

### 3.1 Inventory Reservation & Deduction Rules (No Double Deduction)
- **Available Stock**: `available = stockQuantity - reservedQuantity`.
- **At Checkout (`POST /checkout` or `POST /orders/from-quotation/:id`)**:
  - Execute atomic conditional update inside `prisma.$transaction`:
    `UPDATE "ProductVariant" SET "reservedQuantity" = "reservedQuantity" + qty WHERE id = $1 AND "isActive" = true AND ("stockQuantity" - "reservedQuantity") >= qty`.
  - If affected rows = `0`, roll back transaction and return `409 Conflict` (`Insufficient stock`).
  - Record `InventoryMovement` (`ORDER_RESERVATION`, `quantityDelta: 0`, `reservedDelta: +qty`).
- **At Order Cancellation (`PENDING` or `CONFIRMED` before shipment)**:
  - Decrement `reservedQuantity` by `qty` (guarded by `reservedQuantity >= qty`) and log `InventoryMovement` (`ORDER_CANCELLATION_RELEASE`, `quantityDelta: 0`, `reservedDelta: -qty`).
- **At Fulfillment / Dispatch (`SHIPPED`)**:
  - Permanently deduct physical stock once (`stockQuantity -= qty`, `reservedQuantity -= qty`) and log `InventoryMovement` (`FULFILLMENT_DEDUCTION`, `quantityDelta: -qty`, `reservedDelta: -qty`).
  - Guard via `Order.fulfillmentStatus` / movement existence check so repeated status updates never deduct stock twice.
- **Manual Stock Corrections**:
  - Admin cannot reduce `stockQuantity` below `reservedQuantity`. Every manual change writes an `InventoryMovement` + `AuditLog` in the same transaction.

### 3.2 Pricing Engine Precedence
1. Start from **authoritative variant price** (`ProductVariant.price`) — or `Product.basePrice` if `hasVariants = false`.
2. Evaluate active `PricingRule`s matching `scope` (`GLOBAL`, `CATEGORY`, `PRODUCT`), active date window (`startsAt <= now <= endsAt`), and all `PricingRuleCondition`s (`ATTRIBUTE_VALUE`, `VARIANT`, `PRINT_SIZE`, `PRINTING_METHOD`, `DESIGN_COUNT_MIN/MAX`, `QUANTITY_MIN/MAX`), ordered by `priority ASC`.
3. Apply fixed per-unit adjustments (`FIXED_PER_UNIT`) and flat adjustments (`FIXED_FLAT`) before percentage adjustments (`PERCENTAGE`).
4. Apply highest qualifying `BulkPricingTier` discount for the item's quantity (unless excluded).
5. Apply shipping rules from `SystemSetting` (default charge, free-shipping threshold, COD charge if configured).
6. **Never accept client totals**. Recompute server-side on `GET /cart`, `POST /checkout/validate`, and inside the `POST /checkout` transaction.

### 3.3 Customization & Placement Validation
- Product must have `status = ACTIVE`, `isCustomizable = true`, and `ProductCustomizationConfig.isEnabled = true`.
- Predefined designs (Workflow B) require `allowPredefinedDesigns = true` and design `status = ACTIVE` with rows in `DesignProductCompatibility`, `DesignZoneCompatibility`, and `DesignPrintSizeCompatibility`.
- Customer uploads (Workflow C) require `allowCustomerUploads = true` and `FileAsset.ownerId === customer.id` with `uploadStatus = UPLOADED`.
- Total placements/designs must be `<= ProductCustomizationConfig.maxDesignsPerProduct`.
- Every `ProductPrintZone` must be `isEnabled = true`, every `PrintSize` enabled for that product/zone, and normalized placement bounds `(posX, posY, width, height, scale)` must stay within `[0, 100]%` (and physical print dimensions within `printableWidth × printableHeight`).

### 3.4 Quotation Versioning & Immutability
- Only `DRAFT` quotations can be edited (`PATCH /admin/quotations/:id`).
- `POST /admin/quotations/:id/send` locks the quotation (`status = SENT`), freezes all `QuotationItem` prices & snapshots, and sets `Enquiry.status = QUOTATION_SENT`.
- Modifying a sent quotation requires `POST /admin/quotations/:id/revise`, which marks the old version `SUPERSEDED` and creates `version + 1` in `DRAFT`.
- Customers can only accept/reject the **latest `SENT`** quotation before `validUntil`.
- `Order.quotationId` is `@unique` in PostgreSQL, guaranteeing at most one Order per accepted quotation even under concurrent retries.

### 3.5 Payments (COD & Future Gateways)
- `PaymentsModule` uses a `PaymentProvider` interface (`initiatePayment`, `verifyPayment`, `confirmCodCollection`, `refund`).
- For `COD`, `Order.paymentStatus` and `Payment.status` **always** start as `PENDING` at order creation and transition to `PAID` only when an admin confirms COD delivery/collection.

### 3.6 Append-Only Audit Logging
- Every admin mutation (products, variants, designs, customization config, pricing rules, inventory adjustments, enquiry status, quotation create/send/revise, order status/payment updates, production/shipments, settings, admin auth events) writes an `AuditLog` record **inside the same Prisma transaction** as the business mutation.
- Secrets (`passwordHash`, tokens, R2 keys) are explicitly stripped before writing `beforeData`/`afterData`.
- No `PUT`/`PATCH`/`DELETE` endpoints exist for `AuditLog`.
