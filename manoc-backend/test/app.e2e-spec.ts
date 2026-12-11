import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { UserRole } from '../src/common/enums/domain.enums';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';
import { PrismaService } from '../src/database/prisma.service';

describe('Platform Security, Guards & Validation E2E', () => {
  let app: INestApplication;
  let customerToken: string;

  const prismaMock = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    user: {
      findFirst: jest.fn(async ({ where }: { where?: { id?: string } }) =>
        where?.id === 'cust-1'
          ? {
              id: 'cust-1',
              name: 'Customer',
              email: 'cust@example.com',
              role: UserRole.CUSTOMER,
              adminSubRole: null,
              isActive: true,
              deletedAt: null,
            }
          : null,
      ),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    refreshToken: { create: jest.fn(), findUnique: jest.fn(), updateMany: jest.fn() },
  };

  beforeAll(async () => {
    process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/manoc';
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-16-chars';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-16-chars';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalInterceptors(new TransformInterceptor());
    await app.init();

    const jwt = moduleRef.get(JwtService);
    customerToken = await jwt.signAsync(
      {
        sub: 'cust-1',
        email: 'cust@example.com',
        role: UserRole.CUSTOMER,
        adminSubRole: null,
      },
      { secret: process.env.JWT_ACCESS_SECRET },
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health returns standardized healthy envelope', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database).toBe('up');
  });

  it('rejects unauthenticated access to protected customer endpoints (401)', async () => {
    for (const url of [
      '/api/v1/auth/me',
      '/api/v1/enquiries/my',
      '/api/v1/quotations/my',
      '/api/v1/conversations/my',
      '/api/v1/orders/my',
    ]) {
      const res = await request(app.getHttpServer()).get(url).expect(401);
      expect(res.body.success).toBe(false);
    }

    await request(app.getHttpServer())
      .post('/api/v1/checkout')
      .send({})
      .expect(401);
  });

  it('blocks CUSTOMER tokens from admin routes including read-only audit logs (403)', async () => {
    for (const url of [
      '/api/v1/admin/audit-logs',
      '/api/v1/admin/orders',
      '/api/v1/admin/dashboard',
      '/api/v1/admin/settings',
      '/api/v1/admin/inventory',
      '/api/v1/admin/production',
      '/api/v1/admin/shipments',
    ]) {
      const res = await request(app.getHttpServer())
        .get(url)
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(403);
      expect(res.body.success).toBe(false);
    }
  });

  it('rejects unexpected registration fields (forbidNonWhitelisted) and unauthenticated CUSTOM_DESIGN enquiries', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Test',
        email: 'test@example.com',
        password: 'Password123',
        role: 'ADMIN',
      })
      .expect(400);
    expect(reg.body.success).toBe(false);

    await request(app.getHttpServer())
      .post('/api/v1/enquiries')
      .send({
        enquiryType: 'CUSTOM_DESIGN',
        contactName: 'Anon',
        contactEmail: 'anon@example.com',
        rightsConfirmed: true,
      })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/enquiries')
      .send({
        enquiryType: 'BULK',
        contactName: 'X',
        contactEmail: 'not-an-email',
      })
      .expect(400);
  });
});
