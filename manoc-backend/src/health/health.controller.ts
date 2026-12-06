import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../common/decorators/public.decorator';
import { PrismaService } from '../database/prisma.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @SkipThrottle()
  @Get()
  @ApiOperation({ summary: 'Check API liveness and PostgreSQL readiness' })
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        data: {
          status: 'ok',
          database: 'up',
          timestamp: new Date().toISOString(),
        },
        message: 'Service is healthy',
      };
    } catch {
      throw new ServiceUnavailableException('Database connection is unavailable');
    }
  }
}
