import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class IdempotencyService {
  constructor(private readonly prisma: PrismaService) {}

  requireKey(rawKey: string | undefined): string {
    if (!rawKey || rawKey.trim().length < 8) {
      throw new BadRequestException('Idempotency-Key header (minimum 8 chars) is required');
    }
    return rawKey.trim();
  }

  computeRequestHash(payload: unknown): string {
    return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  }

  async checkReplay<T extends Record<string, unknown>>(
    key: string,
    userId: string,
    endpoint: string,
    requestHash: string,
  ): Promise<(T & { replayed: true }) | null> {
    const existing = await this.prisma.idempotencyRecord.findUnique({
      where: { key_userId_endpoint: { key, userId, endpoint } },
    });

    if (!existing || existing.expiresAt <= new Date()) {
      return null;
    }

    if (existing.requestHash !== requestHash) {
      throw new ConflictException(
        'Idempotency-Key was already used with a different request payload',
      );
    }

    return {
      ...(existing.responseBody as T),
      replayed: true,
    };
  }

  async saveInTransaction(
    tx: Prisma.TransactionClient,
    params: {
      key: string;
      userId: string;
      endpoint: string;
      requestHash: string;
      responseStatus: number;
      responseBody: unknown;
      ttlHours?: number;
    },
  ): Promise<void> {
    const expiresAt = new Date(Date.now() + (params.ttlHours ?? 24) * 60 * 60 * 1000);
    await tx.idempotencyRecord.upsert({
      where: {
        key_userId_endpoint: {
          key: params.key,
          userId: params.userId,
          endpoint: params.endpoint,
        },
      },
      update: {
        requestHash: params.requestHash,
        responseStatus: params.responseStatus,
        responseBody: params.responseBody as Prisma.InputJsonValue,
        expiresAt,
      },
      create: {
        key: params.key,
        userId: params.userId,
        endpoint: params.endpoint,
        requestHash: params.requestHash,
        responseStatus: params.responseStatus,
        responseBody: params.responseBody as Prisma.InputJsonValue,
        expiresAt,
      },
    });
  }

  async handleRaceCondition<T extends Record<string, unknown>>(
    err: unknown,
    key: string,
    userId: string,
    endpoint: string,
    requestHash: string,
  ): Promise<(T & { replayed: true }) | null> {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return this.checkReplay<T>(key, userId, endpoint, requestHash);
    }
    return null;
  }
}
