import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';

export type RefreshSession = {
  jti: string;
  userId: string;
  expiresAt: number;
};

/**
 * In-process refresh-session store.
 * Swap for Redis (`session:refresh:{jti}`) before multi-instance production.
 */
@Injectable()
export class RefreshTokenStore {
  private readonly sessions = new Map<string, RefreshSession>();

  create(userId: string, ttlMs: number): RefreshSession {
    this.pruneExpired();
    const session: RefreshSession = {
      jti: randomUUID(),
      userId,
      expiresAt: Date.now() + ttlMs,
    };
    this.sessions.set(session.jti, session);
    return session;
  }

  get(jti: string): RefreshSession | null {
    const session = this.sessions.get(jti);
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
      this.sessions.delete(jti);
      return null;
    }
    return session;
  }

  revoke(jti: string): void {
    this.sessions.delete(jti);
  }

  revokeAllForUser(userId: string): void {
    for (const [jti, session] of this.sessions) {
      if (session.userId === userId) this.sessions.delete(jti);
    }
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [jti, session] of this.sessions) {
      if (session.expiresAt <= now) this.sessions.delete(jti);
    }
  }
}
