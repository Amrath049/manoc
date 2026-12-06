# MANOC â€” Database Design & Proposed Prisma Schema

## 1. Design Principles

- **PostgreSQL (Aiven)** via **Prisma ORM**.
- **UUID primary keys** (`@id @default(uuid())`) on all business entities.
- **Monetary precision**: All money fields use `Decimal @db.Decimal(12, 2)` paired with an explicit `currency String @default("INR")`. Never use floating-point numbers for money.
- **Immutable Snapshots**: `Order`, `OrderItem`, and `Quotation` / `QuotationItem` store JSON/scalar snapshots of delivery addresses, product metadata, variants, design placements, printing configs, and price breakdowns so later admin edits never alter historical records.
- **Relational Integrity**: Core relationships (attributes, variants, compatibility matrices, inventory movements, audit logs, quotation versions) use normalized relational tables rather than dumping everything into JSON.
- **Object Storage**: Binary assets live on **Cloudflare R2**; PostgreSQL stores only `FileAsset` metadata (`bucket`, `objectKey`, `visibility`, `mimeType`, `size`).
- **Code-Level Enums Only**: No PostgreSQL/Prisma `enum` types are created in the database. All role, status, type, method, and unit fields are `String` columns in PostgreSQL and strictly enforced in TypeScript (`src/common/enums/*.enum.ts`) and DTO validation (`@IsEnum`).

---

## 2. Entity Relationship Diagram

```mermaid
erDiagram
    User ||--o{ RefreshToken : has
    User ||--o{ Address : saves
    User ||--o| Cart : owns
    User ||--o{ Order : places
    User ||--o{ Enquiry : submits
    User ||--o{ Conversation : participates
    User ||--o{ FileAsset : uploads
    User ||--o{ AuditLog : triggers

    Category ||--o{ Category : parent_of
    Category ||--o{ Product : contains

    Product ||--o{ ProductImage : has
    Product ||--o{ ProductAttribute : defines
    ProductAttribute ||--o{ ProductAttributeValue : has
    Product ||--o{ ProductVariant : has
    ProductVariant ||--o{ ProductVariantAttributeValue : maps
    ProductAttributeValue ||--o{ ProductVariantAttributeValue : maps
    ProductVariant ||--o{ InventoryMovement : logs

    Product ||--o| ProductCustomizationConfig : configures
    Product ||--o{ ProductPrintZone : enables
    PrintZone ||--o{ ProductPrintZone : used_in
    PrintProfile ||--o{ ProductPrintZone : applies
    Product ||--o{ ProductPrintSize : allows
    PrintSize ||--o{ ProductPrintSize : used_in

    Design ||--o{ DesignProductCompatibility : compatible_with
    Product ||--o{ DesignProductCompatibility : allows
    Design ||--o{ DesignZoneCompatibility : fits_zone
    PrintZone ||--o{ DesignZoneCompatibility : allows
    Design ||--o{ DesignPrintSizeCompatibility : fits_size
    PrintSize ||--o{ DesignPrintSizeCompatibility : allows

    Product ||--o{ PricingRule : prices
    PricingRule ||--o{ PricingRuleCondition : requires
    Product ||--o{ BulkPricingTier : discounts

    Cart ||--o{ CartItem : contains
    CartItem ||--o{ CartItemDesignPlacement : places

    Enquiry ||--o{ EnquiryItem : contains
    Enquiry ||--o{ ArtworkAsset : attaches
    EnquiryItem ||--o{ EnquiryDesignPlacement : places
    Enquiry ||--o{ Quotation : receives
    Quotation ||--o{ QuotationItem : breaks_down
    Quotation ||--o| Order : converts_to

    Order ||--o{ OrderItem : contains
    Order ||--o{ OrderStatusHistory : tracks
    Order ||--o{ Payment : records
    Order ||--o| ProductionJob : manufactures
    Order ||--o{ Shipment : dispatches

    Enquiry ||--o| Conversation : discusses
    Order ||--o| Conversation : discusses
    Conversation ||--o{ Message : contains
```

---

## 3. Proposed `manoc-backend/prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

// Note: Per architecture standard, no PostgreSQL/Prisma `enum` types are defined in the schema.
// All role, status, type, method, and unit fields are stored as `String` in PostgreSQL
// and validated strictly at the NestJS code layer via TypeScript enums (`src/common/enums/*.enum.ts`)
// and `class-validator` `@IsEnum(...)` DTOs.

// ---------------------------------------------------------------------------
// USERS, AUTHENTICATION & ADDRESSES
// ---------------------------------------------------------------------------

model User {
  id              String    @id @default(uuid())
  name            String
  email           String    @unique
  phone           String?
  passwordHash    String
  role            String    @default("CUSTOMER") // UserRole: ADMIN | CUSTOMER
  adminSubRole    String?   // AdminSubRole: OWNER | SALES | PRODUCTION | SUPPORT
  isActive        Boolean   @default(true)
  newsletterOptIn Boolean   @default(false)
  updatesOptIn    Boolean   @default(true)
  emailVerifiedAt DateTime?
  phoneVerifiedAt DateTime?
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
  deletedAt       DateTime?

  refreshTokens         RefreshToken[]
  passwordResetTokens   PasswordResetToken[]
  addresses             Address[]
  cart                  Cart?
  fileAssets            FileAsset[]
  orders                Order[]
  enquiries             Enquiry[]            @relation("CustomerEnquiries")
  assignedEnquiries     Enquiry[]            @relation("AssignedAdminEnquiries")
  createdQuotations     Quotation[]          @relation("CreatedQuotations")
  respondedQuotations   Quotation[]          @relation("RespondedQuotations")
  orderStatusChanges    OrderStatusHistory[]
  inventoryMovements    InventoryMovement[]
  assignedProduction    ProductionJob[]
  customerConversations Conversation[]       @relation("CustomerConversations")
  sentMessages          Message[]
  auditLogs             AuditLog[]
  updatedSettings       SystemSetting[]

  @@index([role, isActive])
  @@index([createdAt])
}

model RefreshToken {
  id                String    @id @default(uuid())
  userId            String
  tokenHash         String    @unique
  familyId          String
  expiresAt         DateTime
  revokedAt         DateTime?
  replacedByTokenId String?
  userAgent         String?
  ipAddress         String?
  createdAt         DateTime  @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([familyId])
  @@index([expiresAt])
}

model PasswordResetToken {
  id        String    @id @default(uuid())
  userId    String
  tokenHash String    @unique
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime  @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
}

model Address {
  id           String   @id @default(uuid())
  userId       String
  label        String   @default("Home")
  fullName     String
  phone        String
  email        String?
  addressLine1 String
  addressLine2 String?
  landmark     String?
  city         String
  state        String
  postalCode   String
  country      String   @default("India")
  isDefault    Boolean  @default(false)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, isDefault])
}

// ---------------------------------------------------------------------------
// FILE ASSETS (CLOUDFLARE R2 METADATA)
// ---------------------------------------------------------------------------

model FileAsset {
  id               String   @id @default(uuid())
  ownerId          String
  storageProvider  String   @default("CLOUDFLARE_R2")
  bucket           String
  objectKey        String   @unique
  originalFilename String
  mimeType         String
  size             Int
  category         String   // FileCategory: PRODUCT_IMAGE | DESIGN_ARTWORK | DESIGN_PREVIEW | CUSTOMER_ARTWORK | CUSTOMIZATION_PREVIEW | MESSAGE_ATTACHMENT
  visibility       String   @default("PRIVATE") // FileVisibility: PUBLIC | PRIVATE
  uploadStatus     String   @default("PENDING") // UploadStatus: PENDING | UPLOADED | FAILED | DELETED
  publicUrl        String?
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  owner             User             @relation(fields: [ownerId], references: [id])
  categoryImages    Category[]
  productImages     ProductImage[]
  variantImages     ProductVariant[]
  designFiles       Design[]         @relation("DesignFile")
  designPreviews    Design[]         @relation("DesignPreview")
  artworkOriginals  ArtworkAsset[]   @relation("ArtworkOriginal")
  artworkPreviews   ArtworkAsset[]   @relation("ArtworkPreview")
  messageAttachment Message[]

  @@index([ownerId, category])
  @@index([uploadStatus, createdAt])
}

// ---------------------------------------------------------------------------
// PRODUCT CATALOGUE, ATTRIBUTES & VARIANTS
// ---------------------------------------------------------------------------

model Category {
  id           String   @id @default(uuid())
  name         String
  slug         String   @unique
  description  String?
  imageAssetId String?
  parentId     String?
  isActive     Boolean  @default(true)
  sortOrder    Int      @default(0)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  imageAsset FileAsset? @relation(fields: [imageAssetId], references: [id])
  parent     Category?  @relation("CategoryTree", fields: [parentId], references: [id])
  children   Category[] @relation("CategoryTree")
  products   Product[]

  @@index([isActive, sortOrder])
  @@index([parentId])
}

model Product {
  id                     String    @id @default(uuid())
  name                   String
  slug                   String    @unique
  description            String
  skuPrefix              String
  categoryId             String
  status                 String    @default("DRAFT") // ProductStatus: DRAFT | ACTIVE | INACTIVE | ARCHIVED
  basePrice              Decimal   @db.Decimal(12, 2)
  currency               String    @default("INR")
  hasVariants            Boolean   @default(true)
  isCustomizable         Boolean   @default(false)
  allowPredefinedDesigns Boolean   @default(false)
  allowCustomerUploads   Boolean   @default(false)
  badge                  String?
  specifications         Json?
  careInstructions       String?
  popularityScore        Int       @default(0)
  createdAt              DateTime  @default(now())
  updatedAt              DateTime  @updatedAt
  deletedAt              DateTime?

  category            Category                     @relation(fields: [categoryId], references: [id])
  images              ProductImage[]
  attributes          ProductAttribute[]
  variants            ProductVariant[]
  customizationConfig ProductCustomizationConfig?
  printZones          ProductPrintZone[]
  printSizes          ProductPrintSize[]
  compatibleDesigns   DesignProductCompatibility[]
  pricingRules        PricingRule[]
  bulkPricingTiers    BulkPricingTier[]
  cartItems           CartItem[]
  enquiryItems        EnquiryItem[]
  quotationItems      QuotationItem[]
  orderItems          OrderItem[]

  @@index([categoryId, status])
  @@index([status, deletedAt])
  @@index([popularityScore])
}

model ProductImage {
  id          String   @id @default(uuid())
  productId   String
  fileAssetId String
  altText     String?
  sortOrder   Int      @default(0)
  isPrimary   Boolean  @default(false)
  createdAt   DateTime @default(now())

  product   Product   @relation(fields: [productId], references: [id], onDelete: Cascade)
  fileAsset FileAsset @relation(fields: [fileAssetId], references: [id])

  @@index([productId, sortOrder])
}

model ProductAttribute {
  id          String   @id @default(uuid())
  productId   String
  name        String
  slug        String
  displayType String   @default("TEXT") // AttributeDisplayType: TEXT | COLOR_SWATCH | MATERIAL | SIZE
  sortOrder   Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  product Product                 @relation(fields: [productId], references: [id], onDelete: Cascade)
  values  ProductAttributeValue[]

  @@unique([productId, slug])
}

model ProductAttributeValue {
  id          String @id @default(uuid())
  attributeId String
  value       String
  metadata    Json?
  sortOrder   Int    @default(0)

  attribute     ProductAttribute               @relation(fields: [attributeId], references: [id], onDelete: Cascade)
  variantValues ProductVariantAttributeValue[]

  @@unique([attributeId, value])
}

model ProductVariant {
  id                String   @id @default(uuid())
  productId         String
  sku               String   @unique
  price             Decimal  @db.Decimal(12, 2)
  compareAtPrice    Decimal? @db.Decimal(12, 2)
  currency          String   @default("INR")
  stockQuantity     Int      @default(0)
  reservedQuantity  Int      @default(0)
  lowStockThreshold Int      @default(10)
  imageAssetId      String?
  isActive          Boolean  @default(true)
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  product            Product                        @relation(fields: [productId], references: [id], onDelete: Cascade)
  imageAsset         FileAsset?                     @relation(fields: [imageAssetId], references: [id])
  attributeValues    ProductVariantAttributeValue[]
  inventoryMovements InventoryMovement[]
  cartItems          CartItem[]
  enquiryItems       EnquiryItem[]
  quotationItems     QuotationItem[]
  orderItems         OrderItem[]

  @@index([productId, isActive])
  @@index([stockQuantity, reservedQuantity])
}

model ProductVariantAttributeValue {
  variantId        String
  attributeValueId String

  variant        ProductVariant        @relation(fields: [variantId], references: [id], onDelete: Cascade)
  attributeValue ProductAttributeValue @relation(fields: [attributeValueId], references: [id], onDelete: Cascade)

  @@id([variantId, attributeValueId])
}

// ---------------------------------------------------------------------------
// PRINTING & CUSTOMIZATION CONFIGURATION
// ---------------------------------------------------------------------------

model PrintProfile {
  id             String   @id @default(uuid())
  name           String
  slug           String   @unique
  printingMethod String   @default("DTF") // PrintingMethod: DTF | SCREEN_PRINT | SUBLIMATION | EMBROIDERY
  description    String?
  isActive       Boolean  @default(true)
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  productZones         ProductPrintZone[]
  customizationConfigs ProductCustomizationConfig[]
  cartPlacements       CartItemDesignPlacement[]
  enquiryPlacements    EnquiryDesignPlacement[]
}

model PrintZone {
  id          String   @id @default(uuid())
  name        String
  slug        String   @unique
  side        String   @default("FRONT") // PrintSide: FRONT | BACK | LEFT | RIGHT | WRAP | TOP
  description String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  productZones      ProductPrintZone[]
  productPrintSizes ProductPrintSize[]
  compatibleDesigns DesignZoneCompatibility[]
  cartPlacements    CartItemDesignPlacement[]
  enquiryPlacements EnquiryDesignPlacement[]
}

model PrintSize {
  id          String   @id @default(uuid())
  name        String
  slug        String   @unique
  width       Decimal  @db.Decimal(8, 2)
  height      Decimal  @db.Decimal(8, 2)
  unit        String   @default("CM") // MeasurementUnit: MM | CM | PERCENT
  description String?
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  productPrintSizes ProductPrintSize[]
  compatibleDesigns DesignPrintSizeCompatibility[]
  cartPlacements    CartItemDesignPlacement[]
  enquiryPlacements EnquiryDesignPlacement[]
}

model ProductCustomizationConfig {
  id                     String   @id @default(uuid())
  productId              String   @unique
  allowPredefinedDesigns Boolean  @default(true)
  allowCustomerUploads   Boolean  @default(true)
  maxDesignsPerProduct   Int      @default(2)
  isEnabled              Boolean  @default(true)
  defaultPrintProfileId  String?
  createdAt              DateTime @default(now())
  updatedAt              DateTime @updatedAt

  product             Product       @relation(fields: [productId], references: [id], onDelete: Cascade)
  defaultPrintProfile PrintProfile? @relation(fields: [defaultPrintProfileId], references: [id])
}

model ProductPrintZone {
  id               String   @id @default(uuid())
  productId        String
  printZoneId      String
  printProfileId   String?
  isEnabled        Boolean  @default(true)
  printableWidth   Decimal  @db.Decimal(8, 2)
  printableHeight  Decimal  @db.Decimal(8, 2)
  unit             String   @default("MM") // MeasurementUnit: MM | CM | PERCENT
  coordinateConfig Json
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  product      Product       @relation(fields: [productId], references: [id], onDelete: Cascade)
  printZone    PrintZone     @relation(fields: [printZoneId], references: [id])
  printProfile PrintProfile? @relation(fields: [printProfileId], references: [id])

  @@unique([productId, printZoneId])
}

model ProductPrintSize {
  id          String  @id @default(uuid())
  productId   String
  printZoneId String?
  printSizeId String
  isEnabled   Boolean @default(true)

  product   Product    @relation(fields: [productId], references: [id], onDelete: Cascade)
  printZone PrintZone? @relation(fields: [printZoneId], references: [id])
  printSize PrintSize  @relation(fields: [printSizeId], references: [id])

  @@unique([productId, printZoneId, printSizeId])
}

// ---------------------------------------------------------------------------
// DESIGN LIBRARY
// ---------------------------------------------------------------------------

model Design {
  id             String    @id @default(uuid())
  name           String
  slug           String    @unique
  description    String?
  story          String?
  category       String
  fileAssetId    String
  previewAssetId String?
  status         String    @default("DRAFT") // DesignStatus: DRAFT | ACTIVE | INACTIVE | ARCHIVED
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt
  deletedAt      DateTime?

  fileAsset          FileAsset                      @relation("DesignFile", fields: [fileAssetId], references: [id])
  previewAsset       FileAsset?                     @relation("DesignPreview", fields: [previewAssetId], references: [id])
  compatibleProducts DesignProductCompatibility[]
  compatibleZones    DesignZoneCompatibility[]
  compatibleSizes    DesignPrintSizeCompatibility[]
  cartPlacements     CartItemDesignPlacement[]

  @@index([status, category, deletedAt])
}

model DesignProductCompatibility {
  id        String @id @default(uuid())
  designId  String
  productId String

  design  Design  @relation(fields: [designId], references: [id], onDelete: Cascade)
  product Product @relation(fields: [productId], references: [id], onDelete: Cascade)

  @@unique([designId, productId])
}

model DesignZoneCompatibility {
  id          String @id @default(uuid())
  designId    String
  printZoneId String

  design    Design    @relation(fields: [designId], references: [id], onDelete: Cascade)
  printZone PrintZone @relation(fields: [printZoneId], references: [id], onDelete: Cascade)

  @@unique([designId, printZoneId])
}

model DesignPrintSizeCompatibility {
  id          String @id @default(uuid())
  designId    String
  printSizeId String

  design    Design    @relation(fields: [designId], references: [id], onDelete: Cascade)
  printSize PrintSize @relation(fields: [printSizeId], references: [id], onDelete: Cascade)

  @@unique([designId, printSizeId])
}

// ---------------------------------------------------------------------------
// PRICING ENGINE
// ---------------------------------------------------------------------------

model PricingRule {
  id              String    @id @default(uuid())
  name            String
  description     String?
  productId       String?
  scope           String    @default("GLOBAL") // PricingScope: GLOBAL | CATEGORY | PRODUCT
  priority        Int       @default(100)
  adjustmentType  String    // AdjustmentType: FIXED_PER_UNIT | FIXED_FLAT | PERCENTAGE
  adjustmentValue Decimal   @db.Decimal(12, 2)
  isDiscount      Boolean   @default(false)
  isActive        Boolean   @default(true)
  startsAt        DateTime?
  endsAt          DateTime?
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  product    Product?               @relation(fields: [productId], references: [id], onDelete: Cascade)
  conditions PricingRuleCondition[]

  @@index([isActive, scope, priority])
  @@index([productId])
}

model PricingRuleCondition {
  id            String @id @default(uuid())
  pricingRuleId String
  conditionType String // PricingConditionType: VARIANT | ATTRIBUTE_VALUE | PRINT_SIZE | PRINTING_METHOD | DESIGN_COUNT_MIN | DESIGN_COUNT_MAX | QUANTITY_MIN | QUANTITY_MAX
  operator      String @default("EQ") // ConditionOperator: EQ | IN | GTE | LTE
  value         Json

  pricingRule PricingRule @relation(fields: [pricingRuleId], references: [id], onDelete: Cascade)

  @@index([pricingRuleId])
}

model BulkPricingTier {
  id            String   @id @default(uuid())
  productId     String?
  minQuantity   Int
  maxQuantity   Int?
  discountType  String   @default("PERCENTAGE") // AdjustmentType: PERCENTAGE | FIXED_PER_UNIT
  discountValue Decimal  @db.Decimal(12, 2)
  isActive      Boolean  @default(true)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  product Product? @relation(fields: [productId], references: [id], onDelete: Cascade)

  @@index([productId, isActive, minQuantity])
}

// ---------------------------------------------------------------------------
// CART
// ---------------------------------------------------------------------------

model Cart {
  id        String   @id @default(uuid())
  userId    String   @unique
  currency  String   @default("INR")
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  user  User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  items CartItem[]
}

model CartItem {
  id                     String   @id @default(uuid())
  cartId                 String
  productId              String
  variantId              String
  quantity               Int
  isCustomized           Boolean  @default(false)
  customizationType      String   @default("NONE") // CartCustomizationType: NONE | PREDEFINED_DESIGN
  unitPriceSnapshot      Decimal  @db.Decimal(12, 2)
  priceBreakdownSnapshot Json?
  createdAt              DateTime @default(now())
  updatedAt              DateTime @updatedAt

  cart       Cart                      @relation(fields: [cartId], references: [id], onDelete: Cascade)
  product    Product                   @relation(fields: [productId], references: [id])
  variant    ProductVariant            @relation(fields: [variantId], references: [id])
  placements CartItemDesignPlacement[]

  @@index([cartId])
}

model CartItemDesignPlacement {
  id             String  @id @default(uuid())
  cartItemId     String
  designId       String
  printZoneId    String
  printSizeId    String
  printProfileId String?
  posX           Decimal @db.Decimal(8, 2)
  posY           Decimal @db.Decimal(8, 2)
  width          Decimal @db.Decimal(8, 2)
  height         Decimal @db.Decimal(8, 2)
  rotation       Decimal @default(0) @db.Decimal(6, 2)
  scale          Decimal @default(1) @db.Decimal(6, 3)
  layerOrder     Int     @default(0)
  unit           String  @default("PERCENT") // MeasurementUnit: MM | CM | PERCENT
  metadata       Json?

  cartItem     CartItem      @relation(fields: [cartItemId], references: [id], onDelete: Cascade)
  design       Design        @relation(fields: [designId], references: [id])
  printZone    PrintZone     @relation(fields: [printZoneId], references: [id])
  printSize    PrintSize     @relation(fields: [printSizeId], references: [id])
  printProfile PrintProfile? @relation(fields: [printProfileId], references: [id])

  @@index([cartItemId])
}

// ---------------------------------------------------------------------------
// ENQUIRIES, UPLOADED ARTWORK & VERSIONED QUOTATIONS
// ---------------------------------------------------------------------------

model Enquiry {
  id              String   @id @default(uuid())
  enquiryNumber   String   @unique
  customerId      String?
  enquiryType     String   @default("CUSTOM_DESIGN") // EnquiryType: CUSTOM_DESIGN | BULK | GENERAL
  status          String   @default("SUBMITTED") // EnquiryStatus: SUBMITTED | UNDER_REVIEW | NEEDS_INFORMATION | QUOTATION_SENT | ACCEPTED | REJECTED | CONVERTED | CANCELLED
  contactName     String
  contactEmail    String
  contactPhone    String?
  customerNotes   String?
  adminNotes      String?
  rightsConfirmed Boolean  @default(false)
  assignedAdminId String?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  customer      User?          @relation("CustomerEnquiries", fields: [customerId], references: [id])
  assignedAdmin User?          @relation("AssignedAdminEnquiries", fields: [assignedAdminId], references: [id])
  items         EnquiryItem[]
  artworkAssets ArtworkAsset[]
  quotations    Quotation[]
  orders        Order[]
  conversation  Conversation?

  @@index([customerId, status])
  @@index([status, createdAt])
}

model EnquiryItem {
  id                         String   @id @default(uuid())
  enquiryId                  String
  productId                  String?
  variantId                  String?
  quantity                   Int
  selectedAttributesSnapshot Json?
  customizationSnapshot      Json?
  requestedDetails           Json?
  createdAt                  DateTime @default(now())

  enquiry       Enquiry                  @relation(fields: [enquiryId], references: [id], onDelete: Cascade)
  product       Product?                 @relation(fields: [productId], references: [id])
  variant       ProductVariant?          @relation(fields: [variantId], references: [id])
  artworkAssets ArtworkAsset[]
  placements    EnquiryDesignPlacement[]

  @@index([enquiryId])
}

model ArtworkAsset {
  id                  String   @id @default(uuid())
  enquiryId           String
  enquiryItemId       String?
  originalFileAssetId String
  previewFileAssetId  String?
  reviewStatus        String   @default("PENDING") // ArtworkReviewStatus: PENDING | APPROVED | REVISION_REQUESTED
  reviewNotes         String?
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt

  enquiry           Enquiry                  @relation(fields: [enquiryId], references: [id], onDelete: Cascade)
  enquiryItem       EnquiryItem?             @relation(fields: [enquiryItemId], references: [id])
  originalFileAsset FileAsset                @relation("ArtworkOriginal", fields: [originalFileAssetId], references: [id])
  previewFileAsset  FileAsset?               @relation("ArtworkPreview", fields: [previewFileAssetId], references: [id])
  placements        EnquiryDesignPlacement[]

  @@index([enquiryId])
}

model EnquiryDesignPlacement {
  id             String  @id @default(uuid())
  enquiryItemId  String
  artworkAssetId String
  printZoneId    String
  printSizeId    String
  printProfileId String?
  posX           Decimal @db.Decimal(8, 2)
  posY           Decimal @db.Decimal(8, 2)
  width          Decimal @db.Decimal(8, 2)
  height         Decimal @db.Decimal(8, 2)
  rotation       Decimal @default(0) @db.Decimal(6, 2)
  scale          Decimal @default(1) @db.Decimal(6, 3)
  layerOrder     Int     @default(0)
  unit           String  @default("PERCENT") // MeasurementUnit: MM | CM | PERCENT

  enquiryItem  EnquiryItem   @relation(fields: [enquiryItemId], references: [id], onDelete: Cascade)
  artworkAsset ArtworkAsset  @relation(fields: [artworkAssetId], references: [id])
  printZone    PrintZone     @relation(fields: [printZoneId], references: [id])
  printSize    PrintSize     @relation(fields: [printSizeId], references: [id])
  printProfile PrintProfile? @relation(fields: [printProfileId], references: [id])

  @@index([enquiryItemId])
}

model Quotation {
  id                String    @id @default(uuid())
  quotationNumber   String
  enquiryId         String
  version           Int       @default(1)
  status            String    @default("DRAFT") // QuotationStatus: DRAFT | SENT | ACCEPTED | REJECTED | EXPIRED | SUPERSEDED
  subtotal          Decimal   @db.Decimal(12, 2)
  discount          Decimal   @default(0) @db.Decimal(12, 2)
  tax               Decimal   @default(0) @db.Decimal(12, 2)
  shippingCharge    Decimal   @default(0) @db.Decimal(12, 2)
  total             Decimal   @db.Decimal(12, 2)
  currency          String    @default("INR")
  validUntil        DateTime?
  customerNotes     String?
  adminNotes        String?
  createdByAdminId  String
  sentAt            DateTime?
  acceptedAt        DateTime?
  rejectedAt        DateTime?
  respondedByUserId String?
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt

  enquiry         Enquiry         @relation(fields: [enquiryId], references: [id], onDelete: Cascade)
  createdByAdmin  User            @relation("CreatedQuotations", fields: [createdByAdminId], references: [id])
  respondedByUser User?           @relation("RespondedQuotations", fields: [respondedByUserId], references: [id])
  items           QuotationItem[]
  order           Order?

  @@unique([enquiryId, version])
  @@unique([quotationNumber, version])
  @@index([status, createdAt])
}

model QuotationItem {
  id                    String  @id @default(uuid())
  quotationId           String
  productId             String?
  variantId             String?
  label                 String
  productSnapshot       Json
  customizationSnapshot Json?
  quantity              Int
  unitPrice             Decimal @db.Decimal(12, 2)
  totalPrice            Decimal @db.Decimal(12, 2)
  priceBreakdown        Json

  quotation Quotation       @relation(fields: [quotationId], references: [id], onDelete: Cascade)
  product   Product?        @relation(fields: [productId], references: [id])
  variant   ProductVariant? @relation(fields: [variantId], references: [id])

  @@index([quotationId])
}

// ---------------------------------------------------------------------------
// ORDERS, PAYMENTS, PRODUCTION, SHIPMENTS & INVENTORY LEDGER
// ---------------------------------------------------------------------------

model Order {
  id                      String   @id @default(uuid())
  orderNumber             String   @unique
  customerId              String
  source                  String   @default("DIRECT_CHECKOUT") // OrderSource: DIRECT_CHECKOUT | QUOTATION
  quotationId             String?  @unique
  enquiryId               String?
  status                  String   @default("PENDING") // OrderStatus: PENDING | CONFIRMED | PROCESSING | SHIPPED | DELIVERED | CANCELLED | RETURNED
  paymentStatus           String   @default("PENDING") // PaymentStatus: PENDING | PAID | FAILED | REFUNDED
  fulfillmentStatus       String   @default("UNFULFILLED") // FulfillmentStatus: UNFULFILLED | IN_PRODUCTION | READY_TO_SHIP | PARTIALLY_SHIPPED | SHIPPED | DELIVERED | CANCELLED
  subtotal                Decimal  @db.Decimal(12, 2)
  discount                Decimal  @default(0) @db.Decimal(12, 2)
  tax                     Decimal  @default(0) @db.Decimal(12, 2)
  shippingCharge          Decimal  @default(0) @db.Decimal(12, 2)
  total                   Decimal  @db.Decimal(12, 2)
  currency                String   @default("INR")
  paymentMethod           String   @default("COD") // PaymentMethod: COD | UPI | CARD | NETBANKING
  deliveryAddressSnapshot Json
  customerNotes           String?
  internalNotes           Json?
  idempotencyKey          String?  @unique
  createdAt               DateTime @default(now())
  updatedAt               DateTime @updatedAt

  customer      User                 @relation(fields: [customerId], references: [id])
  quotation     Quotation?           @relation(fields: [quotationId], references: [id])
  enquiry       Enquiry?             @relation(fields: [enquiryId], references: [id])
  items         OrderItem[]
  statusHistory OrderStatusHistory[]
  payments      Payment[]
  productionJob ProductionJob?
  shipments     Shipment[]
  conversation  Conversation?

  @@index([customerId, createdAt])
  @@index([status, paymentStatus, fulfillmentStatus])
}

model OrderItem {
  id                         String  @id @default(uuid())
  orderId                    String
  productId                  String?
  variantId                  String?
  productNameSnapshot        String
  productSkuSnapshot         String
  variantSkuSnapshot         String
  selectedAttributesSnapshot Json
  unitPrice                  Decimal @db.Decimal(12, 2)
  quantity                   Int
  totalPrice                 Decimal @db.Decimal(12, 2)
  designSelectionsSnapshot   Json?
  printZonesSnapshot         Json?
  designPlacementsSnapshot   Json?
  printingConfigSnapshot     Json?
  priceBreakdownSnapshot     Json

  order   Order           @relation(fields: [orderId], references: [id], onDelete: Cascade)
  product Product?        @relation(fields: [productId], references: [id])
  variant ProductVariant? @relation(fields: [variantId], references: [id])

  @@index([orderId])
}

model OrderStatusHistory {
  id              String   @id @default(uuid())
  orderId         String
  previousStatus  String?  // OrderStatus
  newStatus       String   // OrderStatus
  changedByUserId String?
  note            String?
  createdAt       DateTime @default(now())

  order         Order @relation(fields: [orderId], references: [id], onDelete: Cascade)
  changedByUser User? @relation(fields: [changedByUserId], references: [id])

  @@index([orderId, createdAt])
}

model Payment {
  id                   String    @id @default(uuid())
  orderId              String
  provider             String    @default("MANUAL_COD") // PaymentProvider: MANUAL_COD | RAZORPAY | STRIPE | CASHFREE
  method               String    @default("COD") // PaymentMethod: COD | UPI | CARD | NETBANKING
  status               String    @default("PENDING") // PaymentStatus: PENDING | PAID | FAILED | REFUNDED
  amount               Decimal   @db.Decimal(12, 2)
  currency             String    @default("INR")
  providerReference    String?
  transactionReference String?
  failureReason        String?
  paidAt               DateTime?
  createdAt            DateTime  @default(now())
  updatedAt            DateTime  @updatedAt

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@index([orderId, status])
}

model InventoryMovement {
  id               String   @id @default(uuid())
  productVariantId String
  movementType     String   // InventoryMovementType: INITIAL_STOCK | STOCK_ADDITION | STOCK_REDUCTION | ORDER_RESERVATION | ORDER_CANCELLATION_RELEASE | FULFILLMENT_DEDUCTION | MANUAL_CORRECTION
  quantityDelta    Int
  reservedDelta    Int      @default(0)
  referenceType    String?
  referenceId      String?
  note             String?
  createdByUserId  String?
  createdAt        DateTime @default(now())

  productVariant ProductVariant @relation(fields: [productVariantId], references: [id])
  createdByUser  User?          @relation(fields: [createdByUserId], references: [id])

  @@index([productVariantId, createdAt])
  @@index([referenceType, referenceId])
}

model ProductionJob {
  id               String    @id @default(uuid())
  orderId          String    @unique
  status           String    @default("QUEUED") // ProductionStatus: QUEUED | DESIGN_REVIEW | READY_FOR_PRINT | PRINTING | QUALITY_CHECK | COMPLETED
  priority         String    @default("NORMAL") // ProductionPriority: NORMAL | HIGH
  assignedToUserId String?
  checklist        Json?
  dueAt            DateTime?
  startedAt        DateTime?
  completedAt      DateTime?
  notes            String?
  createdAt        DateTime  @default(now())
  updatedAt        DateTime  @updatedAt

  order      Order @relation(fields: [orderId], references: [id], onDelete: Cascade)
  assignedTo User? @relation(fields: [assignedToUserId], references: [id])

  @@index([status, dueAt])
}

model Shipment {
  id             String    @id @default(uuid())
  orderId        String
  courier        String
  trackingNumber String?
  trackingUrl    String?
  status         String    @default("READY_TO_SHIP") // ShipmentStatus: READY_TO_SHIP | SHIPPED | IN_TRANSIT | OUT_FOR_DELIVERY | DELIVERED | DELAYED | RETURNED
  codAmount      Decimal   @default(0) @db.Decimal(12, 2)
  shippedAt      DateTime?
  deliveredAt    DateTime?
  notes          String?
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@index([orderId, status])
  @@index([trackingNumber])
}

// ---------------------------------------------------------------------------
// CONVERSATIONS & POLLING-READY MESSAGING
// ---------------------------------------------------------------------------

model Conversation {
  id            String    @id @default(uuid())
  customerId    String
  enquiryId     String?   @unique
  orderId       String?   @unique
  status        String    @default("OPEN") // ConversationStatus: OPEN | CLOSED
  lastMessageAt DateTime?
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  customer User      @relation("CustomerConversations", fields: [customerId], references: [id])
  enquiry  Enquiry?  @relation(fields: [enquiryId], references: [id])
  order    Order?    @relation(fields: [orderId], references: [id])
  messages Message[]

  @@index([customerId, lastMessageAt])
}

model Message {
  id             String    @id @default(uuid())
  conversationId String
  senderId       String
  messageType    String    @default("TEXT") // MessageType: TEXT | SYSTEM | ATTACHMENT
  content        String
  fileAssetId    String?
  readAt         DateTime?
  createdAt      DateTime  @default(now())

  conversation Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  sender       User         @relation(fields: [senderId], references: [id])
  fileAsset    FileAsset?   @relation(fields: [fileAssetId], references: [id])

  @@index([conversationId, createdAt])
}

// ---------------------------------------------------------------------------
// AUDIT LOGS, IDEMPOTENCY & SYSTEM SETTINGS
// ---------------------------------------------------------------------------

model AuditLog {
  id          String   @id @default(uuid())
  actorUserId String?
  action      String
  entityType  String
  entityId    String
  beforeData  Json?
  afterData   Json?
  metadata    Json?
  ipAddress   String?
  userAgent   String?
  createdAt   DateTime @default(now())

  actorUser User? @relation(fields: [actorUserId], references: [id])

  @@index([entityType, entityId])
  @@index([actorUserId, createdAt])
  @@index([action, createdAt])
}

model IdempotencyRecord {
  id             String   @id @default(uuid())
  key            String
  userId         String
  endpoint       String
  requestHash    String
  responseStatus Int
  responseBody   Json
  createdAt      DateTime @default(now())
  expiresAt      DateTime

  @@unique([key, userId, endpoint])
  @@index([expiresAt])
}

model SystemSetting {
  id              String   @id @default(uuid())
  key             String   @unique
  value           Json
  description     String?
  updatedByUserId String?
  updatedAt       DateTime @updatedAt

  updatedByUser User? @relation(fields: [updatedByUserId], references: [id])
}
```
```
