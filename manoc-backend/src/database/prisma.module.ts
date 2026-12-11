import { Global, Module } from '@nestjs/common';
import { CatalogCacheService } from '../common/services/catalog-cache.service';
import { IdempotencyService } from '../common/services/idempotency.service';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [PrismaService, IdempotencyService, CatalogCacheService],
  exports: [PrismaService, IdempotencyService, CatalogCacheService],
})
export class PrismaModule {}
