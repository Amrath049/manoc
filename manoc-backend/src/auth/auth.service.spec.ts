import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '../common/enums/domain.enums';
import { hashPassword, hashToken } from '../common/utils/hash.util';
import { PrismaService } from '../database/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: { findUnique: jest.Mock; findFirst: jest.Mock; create: jest.Mock; update: jest.Mock };
    refreshToken: {
      create: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    passwordResetToken: { create: jest.Mock; findUnique: jest.Mock; update: jest.Mock };
    auditLog: { create: jest.Mock };
    $transaction: jest.Mock;
  };
  let jwtService: { signAsync: jest.Mock };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      refreshToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      passwordResetToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      auditLog: {
        create: jest.fn(),
      },
      $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    };

    jwtService = {
      signAsync: jest.fn().mockResolvedValue('signed-access-jwt'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwtService },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => {
              if (key === 'jwt.refreshExpiresIn') return '7d';
              if (key === 'jwt.accessExpiresIn') return '15m';
              return undefined;
            },
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('registers a new customer and stores a hashed refresh token', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: 'user-1',
      name: 'Aarav Mehta',
      email: 'aarav@example.com',
      phone: '9876543210',
      role: UserRole.CUSTOMER,
      adminSubRole: null,
    });
    prisma.refreshToken.create.mockResolvedValue({ id: 'rt-1' });

    const result = await service.register(
      {
        name: 'Aarav Mehta',
        email: 'Aarav@Example.com',
        phone: '9876543210',
        password: 'StrongPassword123',
      },
      { ipAddress: '127.0.0.1' },
    );

    expect(result.accessToken).toBe('signed-access-jwt');
    expect(result.refreshToken).toHaveLength(96);
    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'aarav@example.com',
          role: UserRole.CUSTOMER,
        }),
      }),
    );
    const createdRt = prisma.refreshToken.create.mock.calls[0][0].data;
    expect(createdRt.tokenHash).toBe(hashToken(result.refreshToken));
    expect(createdRt.tokenHash).not.toBe(result.refreshToken);
  });

  it('rejects duplicate email registration', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'existing-user' });

    await expect(
      service.register(
        { name: 'Test', email: 'dup@example.com', password: 'StrongPassword123' },
        {},
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects invalid password on login', async () => {
    const passwordHash = await hashPassword('CorrectPassword123');
    prisma.user.findFirst.mockResolvedValue({
      id: 'user-1',
      name: 'Test',
      email: 'test@example.com',
      phone: null,
      passwordHash,
      role: UserRole.CUSTOMER,
      adminSubRole: null,
      isActive: true,
    });

    await expect(
      service.login({ email: 'test@example.com', password: 'WrongPassword' }, {}),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('writes an audit log when an ADMIN logs in', async () => {
    const passwordHash = await hashPassword('AdminPass123!');
    prisma.user.findFirst.mockResolvedValue({
      id: 'admin-1',
      name: 'Ashwin',
      email: 'admin@manoc.in',
      phone: null,
      passwordHash,
      role: UserRole.ADMIN,
      adminSubRole: 'OWNER',
      isActive: true,
    });
    prisma.refreshToken.create.mockResolvedValue({ id: 'rt-1' });

    await service.login({ email: 'admin@manoc.in', password: 'AdminPass123!' }, {});

    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorUserId: 'admin-1',
          action: 'ADMIN_LOGIN',
        }),
      }),
    );
  });

  it('revokes entire token family when a revoked refresh token is reused', async () => {
    const plain = 'a'.repeat(96);
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: 'rt-old',
      familyId: 'fam-1',
      tokenHash: hashToken(plain),
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: 'user-1',
        name: 'Test',
        email: 'test@example.com',
        phone: null,
        role: UserRole.CUSTOMER,
        adminSubRole: null,
        isActive: true,
        deletedAt: null,
      },
    });

    await expect(service.refresh({ refreshToken: plain }, {})).rejects.toThrow(
      UnauthorizedException,
    );
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { familyId: 'fam-1', revokedAt: null },
      }),
    );
  });
});
