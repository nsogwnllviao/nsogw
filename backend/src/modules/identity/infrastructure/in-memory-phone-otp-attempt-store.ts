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

type Entry = {
  failures: number;
  failWindowExpiresAt: number;
  lockedUntil: number | null;
  lastIssuedAt: number | null;
  issuedAt: number[];
};

/**
 * In-memory PhoneOtpAttemptStore for tests (single process, fake clock).
 * The methods are synchronous single-process equivalents of the Redis Lua
 * reservations: each reads and mutates its entry without yielding.
 */
export class InMemoryPhoneOtpAttemptStore implements PhoneOtpAttemptStore {
  private readonly entries = new Map<string, Entry>();

  constructor(private readonly now: () => number = () => Date.now()) {}

  reserveIssue(phone: string): Promise<PhoneOtpReserveResult> {
    const now = this.now();
    const existing = this.liveEntry(phone);
    if (existing?.lockedUntil != null) {
      return Promise.resolve({ allowed: false, reason: 'locked' });
    }
    if (
      existing?.lastIssuedAt != null &&
      now - existing.lastIssuedAt < PHONE_OTP_RESEND_COOLDOWN_MS
    ) {
      return Promise.resolve({ allowed: false, reason: 'cooldown' });
    }
    if ((existing?.issuedAt.length ?? 0) >= PHONE_OTP_MAX_ISSUES_PER_HOUR) {
      return Promise.resolve({ allowed: false, reason: 'hourly_limit' });
    }

    const entry = this.ensureEntry(phone);
    entry.issuedAt = entry.issuedAt.filter(
      (at) => now - at < PHONE_OTP_ISSUE_WINDOW_MS,
    );
    entry.issuedAt.push(now);
    entry.lastIssuedAt = now;
    return Promise.resolve({ allowed: true });
  }

  isLocked(phone: string): Promise<boolean> {
    return Promise.resolve(this.liveEntry(phone)?.lockedUntil != null);
  }

  recordFailure(phone: string): Promise<PhoneOtpFailureResult> {
    const now = this.now();
    const existing = this.liveEntry(phone);
    if (existing?.lockedUntil != null) {
      return Promise.resolve({
        locked: true,
        failures: 0,
        alreadyLocked: true,
      });
    }

    const entry = this.ensureEntry(phone);
    // A new failure window starts on the first failure after the previous
    // window (or lock) expired and lives for PHONE_OTP_LOCK_MS.
    if (entry.failures === 0 || now >= entry.failWindowExpiresAt) {
      entry.failures = 0;
      entry.failWindowExpiresAt = now + PHONE_OTP_LOCK_MS;
    }
    entry.failures += 1;

    if (entry.failures >= PHONE_OTP_MAX_FAILED_VERIFIES) {
      const failures = entry.failures;
      entry.lockedUntil = now + PHONE_OTP_LOCK_MS;
      entry.failures = 0;
      entry.failWindowExpiresAt = 0;
      return Promise.resolve({
        locked: true,
        failures,
        alreadyLocked: false,
      });
    }
    return Promise.resolve({
      locked: false,
      failures: entry.failures,
      alreadyLocked: false,
    });
  }

  reset(phone: string): Promise<void> {
    const key = phoneOtpKeyHash(phone);
    const entry = this.entries.get(key);
    if (entry) {
      entry.failures = 0;
      entry.lockedUntil = null;
      entry.failWindowExpiresAt = 0;
      this.liveEntry(phone);
    }
    return Promise.resolve();
  }

  private ensureEntry(phone: string): Entry {
    const key = phoneOtpKeyHash(phone);
    let entry = this.liveEntry(phone);
    if (!entry) {
      entry = {
        failures: 0,
        failWindowExpiresAt: 0,
        lockedUntil: null,
        lastIssuedAt: null,
        issuedAt: [],
      };
      this.entries.set(key, entry);
    }
    return entry;
  }

  /** Returns the entry with expired lock/failure/issue state pruned away. */
  private liveEntry(phone: string): Entry | null {
    const key = phoneOtpKeyHash(phone);
    const entry = this.entries.get(key);
    if (!entry) return null;
    const now = this.now();

    if (entry.lockedUntil != null && now >= entry.lockedUntil) {
      entry.lockedUntil = null;
      entry.failures = 0;
      entry.failWindowExpiresAt = 0;
    }
    if (
      entry.lockedUntil == null &&
      entry.failWindowExpiresAt > 0 &&
      now >= entry.failWindowExpiresAt
    ) {
      entry.failures = 0;
      entry.failWindowExpiresAt = 0;
    }
    if (
      entry.lastIssuedAt != null &&
      now - entry.lastIssuedAt >= PHONE_OTP_RESEND_COOLDOWN_MS
    ) {
      entry.lastIssuedAt = null;
    }
    entry.issuedAt = entry.issuedAt.filter(
      (at) => now - at < PHONE_OTP_ISSUE_WINDOW_MS,
    );

    const empty =
      entry.lockedUntil == null &&
      entry.failures === 0 &&
      entry.lastIssuedAt == null &&
      entry.issuedAt.length === 0;
    if (empty) {
      this.entries.delete(key);
      return null;
    }
    return entry;
  }
}
