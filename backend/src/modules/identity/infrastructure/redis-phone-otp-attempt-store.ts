import { OnApplicationShutdown } from '@nestjs/common';
import type { Redis } from 'ioredis';
import {
  PHONE_OTP_ISSUE_WINDOW_MS,
  PHONE_OTP_LOCK_MS,
  PHONE_OTP_MAX_FAILED_VERIFIES,
  PHONE_OTP_MAX_ISSUES_PER_HOUR,
  PHONE_OTP_RESEND_COOLDOWN_MS,
  phoneOtpKeyHash,
  type PhoneOtpAttemptStore,
  type PhoneOtpFailureResult,
  type PhoneOtpReserveResult,
} from './phone-otp-attempt-store';

const LOCK_SECONDS = Math.ceil(PHONE_OTP_LOCK_MS / 1000);
const ISSUE_WINDOW_SECONDS = Math.ceil(PHONE_OTP_ISSUE_WINDOW_MS / 1000);
const COOLDOWN_SECONDS = Math.ceil(PHONE_OTP_RESEND_COOLDOWN_MS / 1000);

const RESERVE_ALLOWED = 0;
const RESERVE_LOCKED = 1;
const RESERVE_COOLDOWN = 2;
const RESERVE_HOURLY_LIMIT = 3;

// Atomic reservation: check lock, resend cooldown, and hourly cap; only when
// all pass record the issue and arm the cooldown in the same Redis call.
const RESERVE_ISSUE_SCRIPT = `
if redis.call('EXISTS', KEYS[1]) == 1 then
  return 1
end
if redis.call('EXISTS', KEYS[2]) == 1 then
  return 2
end
local issued = tonumber(redis.call('GET', KEYS[3]) or '0')
if issued >= tonumber(ARGV[1]) then
  return 3
end
local next = redis.call('INCR', KEYS[3])
if next == 1 then
  redis.call('EXPIRE', KEYS[3], ARGV[2])
end
redis.call('SET', KEYS[2], '1', 'EX', ARGV[3])
return 0
`;

// Atomic failure record: if already locked, report it without incrementing;
// otherwise increment the fixed window and at the limit swap the counter for
// a lock key living out the same window (mirrors the invite store Lua).
const RECORD_FAILURE_SCRIPT = `
if redis.call('EXISTS', KEYS[2]) == 1 then
  return {1, 0, 1}
end
local failures = redis.call('INCR', KEYS[1])
if failures == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[2])
end
if failures >= tonumber(ARGV[1]) then
  redis.call('SET', KEYS[2], '1', 'EX', ARGV[2])
  redis.call('DEL', KEYS[1])
  return {1, failures, 0}
end
return {0, failures, 0}
`;

/**
 * Redis PhoneOtpAttemptStore (WS2). All keys are `nowvis:photp:<sha256>` —
 * never the raw phone number. All throttling decisions happen in a single
 * Lua eval (atomic); Redis errors propagate so OTP requests fail closed while
 * Redis is down instead of silently opening the guessing/send window (same
 * stance as RedisInviteAttemptStore).
 */
export class RedisPhoneOtpAttemptStore
  implements PhoneOtpAttemptStore, OnApplicationShutdown
{
  constructor(private readonly redis: Redis) {}

  async reserveIssue(phone: string): Promise<PhoneOtpReserveResult> {
    const result = Number(
      await this.redis.eval(
        RESERVE_ISSUE_SCRIPT,
        3,
        this.lockKey(phone),
        this.lastIssueKey(phone),
        this.issueWindowKey(phone),
        String(PHONE_OTP_MAX_ISSUES_PER_HOUR),
        String(ISSUE_WINDOW_SECONDS),
        String(COOLDOWN_SECONDS),
      ),
    );
    switch (result) {
      case RESERVE_ALLOWED:
        return { allowed: true };
      case RESERVE_LOCKED:
        return { allowed: false, reason: 'locked' };
      case RESERVE_COOLDOWN:
        return { allowed: false, reason: 'cooldown' };
      case RESERVE_HOURLY_LIMIT:
        return { allowed: false, reason: 'hourly_limit' };
      default:
        throw new Error('Unexpected phone OTP reserve script result');
    }
  }

  async isLocked(phone: string): Promise<boolean> {
    return (await this.redis.exists(this.lockKey(phone))) === 1;
  }

  async recordFailure(phone: string): Promise<PhoneOtpFailureResult> {
    const reply = await this.redis.eval(
      RECORD_FAILURE_SCRIPT,
      2,
      this.failureKey(phone),
      this.lockKey(phone),
      String(PHONE_OTP_MAX_FAILED_VERIFIES),
      String(LOCK_SECONDS),
    );
    const values = Array.isArray(reply) ? reply : [];
    return {
      locked: Number(values[0] ?? 0) === 1,
      failures: Number(values[1] ?? 0),
      alreadyLocked: Number(values[2] ?? 0) === 1,
    };
  }

  async reset(phone: string): Promise<void> {
    // Failure counter + lock only; issue history (cooldown/hourly cap) is
    // kept so a successful login cannot mint extra SMS quota.
    await this.redis.del(this.failureKey(phone), this.lockKey(phone));
  }

  async onApplicationShutdown(): Promise<void> {
    try {
      await this.redis.quit();
    } catch {
      this.redis.disconnect();
    }
  }

  private baseKey(phone: string): string {
    return `nowvis:photp:${phoneOtpKeyHash(phone)}`;
  }

  private lockKey(phone: string): string {
    return `${this.baseKey(phone)}:lock`;
  }

  private failureKey(phone: string): string {
    return `${this.baseKey(phone)}:failures`;
  }

  private lastIssueKey(phone: string): string {
    return `${this.baseKey(phone)}:last-issue`;
  }

  private issueWindowKey(phone: string): string {
    return `${this.baseKey(phone)}:issues`;
  }
}
