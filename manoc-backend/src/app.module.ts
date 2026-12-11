import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuditLogsModule } from './audit-logs/audit-logs.module';
import { AuthModule } from './auth/auth.module';
import { CategoriesModule } from './categories/categories.module';
import { CartModule } from './cart/cart.module';
import { CheckoutModule } from './checkout/checkout.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import configuration from './config/configuration';
import { validateEnvironment } from './config/env.validation';
import { ConversationsModule } from './conversations/conversations.module';
import { CustomizationModule } from './customization/customization.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { DeliveryLocationsModule } from './delivery-locations/delivery-locations.module';
import { PrismaModule } from './database/prisma.module';
import { DesignsModule } from './designs/designs.module';
import { EnquiriesModule } from './enquiries/enquiries.module';
import { HealthModule } from './health/health.module';
import { InventoryModule } from './inventory/inventory.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { PricingModule } from './pricing/pricing.module';
import { PrintingModule } from './printing/printing.module';
import { ProductVariantsModule } from './product-variants/product-variants.module';
import { ProductsModule } from './products/products.module';
import { ProductionModule } from './production/production.module';
import { QuotationsModule } from './quotations/quotations.module';
import { SettingsModule } from './settings/settings.module';
import { ShipmentsModule } from './shipments/shipments.module';
import { UploadsModule } from './uploads/uploads.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate: validateEnvironment,
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 120,
      },
    ]),
    PrismaModule,
    AuditLogsModule,
    HealthModule,
    AuthModule,
    UsersModule,
    UploadsModule,
    CategoriesModule,
    PrintingModule,
    ProductsModule,
    ProductVariantsModule,
    CustomizationModule,
    DesignsModule,
    PricingModule,
    SettingsModule,
    DeliveryLocationsModule,
    CartModule,
    PaymentsModule,
    CheckoutModule,
    OrdersModule,
    ConversationsModule,
    EnquiriesModule,
    QuotationsModule,
    InventoryModule,
    ProductionModule,
    ShipmentsModule,
    DashboardModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
