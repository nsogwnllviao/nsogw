import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  generatePhoneOtpCode,
  hashPhoneOtp,
  PHONE_OTP_TTL_MS,
} from '../domain/phone-otp';

export type IssuedPhoneOtp = {
  /** Raw code — returned to the caller for SMS dispatch only, never logged. */
  code: string;
  tokenId: string;
  expiresAt: Date;
};

export type ActivePhoneLoginToken = {
  id: string;
  codeHash: string;
  expiresAt: Date;
};

/**
 * Mirrors EmailTokenService: issuing supersedes every unconsumed token for
 * the user inside one transaction; consumption is an atomic
 * updateMany(consumedAt=null AND not expired) guarded on count === 1.
 * Only the SHA-256 hash of `${phone}:${code}` is stored.
 */
@Injectable()
export class PhoneOtpTokenService {
  constructor(private readonly prisma: PrismaService) {}

  async issue(
    userId: string,
    phone: string,
    ttlMs: number = PHONE_OTP_TTL_MS,
  ): Promise<IssuedPhoneOtp> {
    const code = generatePhoneOtpCode();
    const expiresAt = new Date(Date.now() + ttlMs);

    const created = await this.prisma.$transaction(async (tx) => {
      await tx.phoneLoginToken.updateMany({
        where: { userId, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      return tx.phoneLoginToken.create({
        data: {
          userId,
          phone,
          codeHash: hashPhoneOtp(phone, code),
          expiresAt,
        },
        select: { id: true },
      });
    });

    return { code, tokenId: created.id, expiresAt };
  }

  /**
   * Latest unconsumed, unexpired token for the user whose phone snapshot
   * matches `phone`. Returns only the hash — callers compare in-process.
   */
  async findLatestActive(
    userId: string,
    phone: string,
  ): Promise<ActivePhoneLoginToken | null> {
    const record = await this.prisma.phoneLoginToken.findFirst({
      where: {
        userId,
        phone,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, codeHash: true, expiresAt: true },
    });
    return record ?? null;
  }

  /** Atomic single-use consume; true iff this call performed the consume. */
  async consume(tokenId: string): Promise<boolean> {
    const consumed = await this.prisma.phoneLoginToken.updateMany({
      where: {
        id: tokenId,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { consumedAt: new Date() },
    });
    return consumed.count === 1;
  }

  /** Invalidate an issued token (e.g. after an SMS send failure). */
  async invalidate(tokenId: string): Promise<void> {
    await this.prisma.phoneLoginToken.updateMany({
      where: { id: tokenId, consumedAt: null },
      data: { consumedAt: new Date() },
    });
  }
}
