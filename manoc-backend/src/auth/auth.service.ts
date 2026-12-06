import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { randomUUID } from "crypto";
import { UserRole } from "../common/enums/domain.enums";
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  parseDurationToMs,
  verifyPassword,
} from "../common/utils/hash.util";
import { PrismaService } from "../database/prisma.service";
import { ForgotPasswordDto } from "./dto/forgot-password.dto";
import { LoginDto } from "./dto/login.dto";
import { RefreshTokenDto } from "./dto/refresh-token.dto";
import { RegisterDto } from "./dto/register.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";

export interface SessionMeta {
  ipAddress?: string;
  userAgent?: string;
}

export interface AuthTokensResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    role: string;
    adminSubRole: string | null;
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService
  ) {}

  async register(
    dto: RegisterDto,
    meta: SessionMeta
  ): Promise<AuthTokensResult> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException("An account with this email already exists");
    }

    const passwordHash = await hashPassword(dto.password);

    const user = await this.prisma.user.create({
      data: {
        name: dto.name.trim(),
        email,
        phone: dto.phone?.trim() || null,
        passwordHash,
        role: UserRole.CUSTOMER,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        adminSubRole: true,
      },
    });

    return this.issueSessionTokens(user, meta);
  }

  async login(dto: LoginDto, meta: SessionMeta): Promise<AuthTokensResult> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({
      where: { email, deletedAt: null },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        passwordHash: true,
        role: true,
        adminSubRole: true,
        isActive: true,
      },
    });
    console.log({ user });

    if (!user) {
      throw new UnauthorizedException("Invalid email or password");
    }

    const valid = await verifyPassword(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException("Invalid email or password");
    }

    if (!user.isActive) {
      throw new UnauthorizedException("This account has been deactivated");
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      adminSubRole: user.adminSubRole,
    };

    const session = await this.issueSessionTokens(safeUser, meta);

    if (user.role === UserRole.ADMIN) {
      await this.prisma.auditLog.create({
        data: {
          actorUserId: user.id,
          action: "ADMIN_LOGIN",
          entityType: "User",
          entityId: user.id,
          metadata: { email: user.email },
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });
    }

    return session;
  }

  async refresh(
    dto: RefreshTokenDto,
    meta: SessionMeta
  ): Promise<AuthTokensResult> {
    const tokenHash = hashToken(dto.refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            role: true,
            adminSubRole: true,
            isActive: true,
            deletedAt: true,
          },
        },
      },
    });

    if (!stored) {
      throw new UnauthorizedException("Invalid refresh token");
    }

    if (stored.revokedAt) {
      // Reuse of a rotated/revoked token indicates potential theft: revoke entire family.
      await this.prisma.refreshToken.updateMany({
        where: { familyId: stored.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException("Refresh token has been revoked");
    }

    if (stored.expiresAt <= new Date()) {
      throw new UnauthorizedException("Refresh token has expired");
    }

    if (!stored.user.isActive || stored.user.deletedAt) {
      throw new UnauthorizedException("Account is inactive");
    }

    const newRefreshPlain = generateOpaqueToken();
    const newRefreshHash = hashToken(newRefreshPlain);
    const refreshExpiresIn =
      this.configService.get<string>("jwt.refreshExpiresIn") ?? "7d";
    const expiresAt = new Date(
      Date.now() + parseDurationToMs(refreshExpiresIn)
    );
    const newTokenId = randomUUID();

    await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: {
          revokedAt: new Date(),
          replacedByTokenId: newTokenId,
        },
      }),
      this.prisma.refreshToken.create({
        data: {
          id: newTokenId,
          userId: stored.user.id,
          tokenHash: newRefreshHash,
          familyId: stored.familyId,
          expiresAt,
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      }),
    ]);

    const accessExpiresIn =
      this.configService.get<string>("jwt.accessExpiresIn") ?? "15m";
    const accessToken = await this.signAccessToken(
      stored.user.id,
      stored.user.email,
      stored.user.role
    );

    return {
      accessToken,
      refreshToken: newRefreshPlain,
      expiresIn: accessExpiresIn,
      user: {
        id: stored.user.id,
        name: stored.user.name,
        email: stored.user.email,
        phone: stored.user.phone,
        role: stored.user.role,
        adminSubRole: stored.user.adminSubRole,
      },
    };
  }

  async logout(
    userId: string,
    refreshToken: string | undefined,
    meta: SessionMeta
  ): Promise<void> {
    if (refreshToken) {
      const tokenHash = hashToken(refreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash, userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });

    if (user?.role === UserRole.ADMIN) {
      await this.prisma.auditLog.create({
        data: {
          actorUserId: user.id,
          action: "ADMIN_LOGOUT",
          entityType: "User",
          entityId: user.id,
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });
    }
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ accepted: boolean }> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({
      where: { email, isActive: true, deletedAt: null },
      select: { id: true },
    });

    if (user) {
      const plainResetToken = generateOpaqueToken(32);
      const tokenHash = hashToken(plainResetToken);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await this.prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });
    }

    return { accepted: true };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ reset: boolean }> {
    const tokenHash = hashToken(dto.token);
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, expiresAt: true, usedAt: true },
    });

    if (!record || record.usedAt || record.expiresAt <= new Date()) {
      throw new BadRequestException("Invalid or expired password reset token");
    }

    const passwordHash = await hashPassword(dto.newPassword);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { reset: true };
  }

  private async issueSessionTokens(
    user: AuthTokensResult["user"],
    meta: SessionMeta
  ): Promise<AuthTokensResult> {
    const refreshPlain = generateOpaqueToken();
    const refreshHash = hashToken(refreshPlain);
    const refreshExpiresIn =
      this.configService.get<string>("jwt.refreshExpiresIn") ?? "7d";
    const accessExpiresIn =
      this.configService.get<string>("jwt.accessExpiresIn") ?? "15m";
    const expiresAt = new Date(
      Date.now() + parseDurationToMs(refreshExpiresIn)
    );

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: refreshHash,
        familyId: randomUUID(),
        expiresAt,
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent ?? null,
      },
    });

    const accessToken = await this.signAccessToken(
      user.id,
      user.email,
      user.role
    );

    return {
      accessToken,
      refreshToken: refreshPlain,
      expiresIn: accessExpiresIn,
      user,
    };
  }

  private async signAccessToken(
    userId: string,
    email: string,
    role: string
  ): Promise<string> {
    return this.jwtService.signAsync({
      sub: userId,
      email,
      role,
    });
  }
}
