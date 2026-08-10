import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { IdentityDomainError } from '../domain/identity.errors';
import { RefreshTokenStore } from './refresh-token.store';

export type AccessTokenPayload = {
  sub: string;
  role: string;
  email: string | null;
  typ: 'access';
};

export type RefreshTokenPayload = {
  sub: string;
  jti: string;
  typ: 'refresh';
};

export type IssuedTokens = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
};

@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly refreshStore: RefreshTokenStore,
  ) {}

  async issueTokens(user: {
    id: string;
    role: string;
    email: string | null;
  }): Promise<IssuedTokens> {
    const accessTtl = this.config.getOrThrow<string>('app.jwt.accessTtl');
    const refreshTtl = this.config.getOrThrow<string>('app.jwt.refreshTtl');
    const accessTtlMs = parseTtlToMs(accessTtl);
    const refreshTtlMs = parseTtlToMs(refreshTtl);

    const accessToken = await this.jwt.signAsync(
      {
        sub: user.id,
        role: user.role,
        email: user.email,
        typ: 'access',
      } satisfies AccessTokenPayload,
      {
        secret: this.config.getOrThrow<string>('app.jwt.accessSecret'),
        expiresIn: accessTtlMs / 1000,
      },
    );

    const session = this.refreshStore.create(user.id, refreshTtlMs);
    const refreshToken = await this.jwt.signAsync(
      {
        sub: user.id,
        jti: session.jti,
        typ: 'refresh',
      } satisfies RefreshTokenPayload,
      {
        secret: this.config.getOrThrow<string>('app.jwt.refreshSecret'),
        expiresIn: refreshTtlMs / 1000,
      },
    );

    return {
      accessToken,
      refreshToken,
      expiresAt: Date.now() + accessTtlMs,
    };
  }

  async verifyAccessToken(token: string): Promise<AccessTokenPayload> {
    try {
      const payload = await this.jwt.verifyAsync<AccessTokenPayload>(token, {
        secret: this.config.getOrThrow<string>('app.jwt.accessSecret'),
      });
      if (payload.typ !== 'access' || !payload.sub) {
        throw new IdentityDomainError('UNAUTHORIZED', 'Invalid access token');
      }
      return payload;
    } catch (err) {
      if (err instanceof IdentityDomainError) throw err;
      throw new IdentityDomainError(
        'UNAUTHORIZED',
        'Invalid or expired access token',
      );
    }
  }

  /** Validates refresh token, revokes current jti, returns userId for re-issue. */
  async consumeRefreshToken(refreshToken: string): Promise<string> {
    let payload: RefreshTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<RefreshTokenPayload>(refreshToken, {
        secret: this.config.getOrThrow<string>('app.jwt.refreshSecret'),
      });
    } catch {
      throw new IdentityDomainError(
        'UNAUTHORIZED',
        'Invalid or expired refresh token',
      );
    }

    if (payload.typ !== 'refresh' || !payload.sub || !payload.jti) {
      throw new IdentityDomainError('UNAUTHORIZED', 'Invalid refresh token');
    }

    const session = this.refreshStore.get(payload.jti);
    if (!session || session.userId !== payload.sub) {
      throw new IdentityDomainError(
        'UNAUTHORIZED',
        'Refresh session is no longer valid',
      );
    }

    this.refreshStore.revoke(payload.jti);
    return payload.sub;
  }

  revokeRefreshToken(refreshToken: string): void {
    try {
      const decoded = this.jwt.decode(refreshToken) as RefreshTokenPayload | null;
      if (decoded?.jti) this.refreshStore.revoke(decoded.jti);
    } catch {
      // ignore malformed tokens on logout
    }
  }
}

export function parseTtlToMs(ttl: string): number {
  const match = /^(\d+)([smhd])$/i.exec(ttl.trim());
  if (!match) return 15 * 60 * 1000;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
  };
  return amount * (multipliers[unit] ?? 60_000);
}
