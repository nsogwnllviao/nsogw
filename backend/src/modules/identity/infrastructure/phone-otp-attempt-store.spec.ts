import type { Redis } from 'ioredis';
import { InMemoryPhoneOtpAttemptStore } from './in-memory-phone-otp-attempt-store';
import {
  PHONE_OTP_ISSUE_WINDOW_MS,
  PHONE_OTP_LOCK_MS,
  PHONE_OTP_MAX_FAILED_VERIFIES,
  PHONE_OTP_MAX_ISSUES_PER_HOUR,
  PHONE_OTP_RESEND_COOLDOWN_MS,
  phoneOtpKeyHash,
} from './phone-otp-attempt-store';
import { RedisPhoneOtpAttemptStore } from './redis-phone-otp-attempt-store';

const PHONE = '09120000001';
const OTHER_PHONE = '09120000002';

type InspectableEntry = {
  failures: number;
  failWindowExpiresAt: number;
  lockedUntil: number | null;
  lastIssuedAt: number | null;
  issuedAt: number[];
};

function inspectEntries(store: InMemoryPhoneOtpAttemptStore) {
  return (store as unknown as { entries: Map<string, InspectableEntry> })
    .entries;
}

describe('InMemoryPhoneOtpAttemptStore', () => {
  let now: number;
  let store: InMemoryPhoneOtpAttemptStore;

  beforeEach(() => {
    now = 1_000_000;
    store = new InMemoryPhoneOtpAttemptStore(() => now);
  });

  it('enforces the resend cooldown per phone in reserveIssue', async () => {
    await expect(store.reserveIssue(PHONE)).resolves.toEqual({ allowed: true });

    await expect(store.reserveIssue(PHONE)).resolves.toEqual({
      allowed: false,
      reason: 'cooldown',
    });
    await expect(store.reserveIssue(OTHER_PHONE)).resolves.toEqual({
      allowed: true,
    });

    now += PHONE_OTP_RESEND_COOLDOWN_MS;
    await expect(store.reserveIssue(PHONE)).resolves.toEqual({ allowed: true });
  });

  it('caps issues at 5 per hour, then the window slides', async () => {
    for (let i = 0; i < PHONE_OTP_MAX_ISSUES_PER_HOUR; i += 1) {
      await expect(store.reserveIssue(PHONE)).resolves.toEqual({
        allowed: true,
      });
      now += PHONE_OTP_RESEND_COOLDOWN_MS + 1_000;
    }

    // Cooldown is over but the hourly cap is hit.
    await expect(store.reserveIssue(PHONE)).resolves.toEqual({
      allowed: false,
      reason: 'hourly_limit',
    });

    now += PHONE_OTP_ISSUE_WINDOW_MS;
    await expect(store.reserveIssue(PHONE)).resolves.toEqual({ allowed: true });
  });

  it('locks after 5 failed verifies, reports shapes, and unlocks after the lock window', async () => {
    for (let i = 1; i < PHONE_OTP_MAX_FAILED_VERIFIES; i += 1) {
      await expect(store.recordFailure(PHONE)).resolves.toEqual({
        locked: false,
        failures: i,
        alreadyLocked: false,
      });
      await expect(store.isLocked(PHONE)).resolves.toBe(false);
    }
    await expect(store.recordFailure(PHONE)).resolves.toEqual({
      locked: true,
      failures: PHONE_OTP_MAX_FAILED_VERIFIES,
      alreadyLocked: false,
    });
    await expect(store.isLocked(PHONE)).resolves.toBe(true);
    await expect(store.reserveIssue(PHONE)).resolves.toEqual({
      allowed: false,
      reason: 'locked',
    });
    await expect(store.isLocked(OTHER_PHONE)).resolves.toBe(false);

    // A failure while already locked reports the lock without incrementing.
    await expect(store.recordFailure(PHONE)).resolves.toEqual({
      locked: true,
      failures: 0,
      alreadyLocked: true,
    });

    now += PHONE_OTP_LOCK_MS;
    await expect(store.isLocked(PHONE)).resolves.toBe(false);
  });

  it('expires failures that did not reach the limit and starts a fresh window', async () => {
    for (let i = 0; i < PHONE_OTP_MAX_FAILED_VERIFIES - 1; i += 1) {
      await expect(store.recordFailure(PHONE)).resolves.toMatchObject({
        locked: false,
        alreadyLocked: false,
      });
    }
    now += PHONE_OTP_LOCK_MS + 1;

    // After expiry a fresh 5-failure window must be able to lock again.
    for (let i = 1; i < PHONE_OTP_MAX_FAILED_VERIFIES; i += 1) {
      await expect(store.recordFailure(PHONE)).resolves.toEqual({
        locked: false,
        failures: i,
        alreadyLocked: false,
      });
    }
    await expect(store.recordFailure(PHONE)).resolves.toEqual({
      locked: true,
      failures: PHONE_OTP_MAX_FAILED_VERIFIES,
      alreadyLocked: false,
    });
    await expect(store.isLocked(PHONE)).resolves.toBe(true);
  });

  it('locks again after a lock expires and a fresh 5 failures occur', async () => {
    for (let i = 0; i < PHONE_OTP_MAX_FAILED_VERIFIES; i += 1) {
      await store.recordFailure(PHONE);
    }
    await expect(store.isLocked(PHONE)).resolves.toBe(true);

    now += PHONE_OTP_LOCK_MS;
    await expect(store.isLocked(PHONE)).resolves.toBe(false);
    for (let i = 1; i < PHONE_OTP_MAX_FAILED_VERIFIES; i += 1) {
      await expect(store.recordFailure(PHONE)).resolves.toMatchObject({
        locked: false,
        alreadyLocked: false,
        failures: i,
      });
    }
    await expect(store.recordFailure(PHONE)).resolves.toEqual({
      locked: true,
      failures: PHONE_OTP_MAX_FAILED_VERIFIES,
      alreadyLocked: false,
    });
  });

  it('reset clears failures and lock but keeps issue history (cooldown)', async () => {
    await store.reserveIssue(PHONE);
    for (let i = 0; i < PHONE_OTP_MAX_FAILED_VERIFIES; i += 1) {
      await store.recordFailure(PHONE);
    }
    await expect(store.isLocked(PHONE)).resolves.toBe(true);
    await store.reset(PHONE);

    await expect(store.isLocked(PHONE)).resolves.toBe(false);
    // Issue history survived the reset: still inside the resend cooldown.
    await expect(store.reserveIssue(PHONE)).resolves.toEqual({
      allowed: false,
      reason: 'cooldown',
    });
    await expect(store.recordFailure(PHONE)).resolves.toEqual({
      locked: false,
      failures: 1,
      alreadyLocked: false,
    });
  });

  it('clears expired cooldown/failure state and prunes empty entries', async () => {
    await store.reserveIssue(PHONE);
    await store.reserveIssue(OTHER_PHONE);
    await store.recordFailure('09120000003');
    expect(inspectEntries(store).size).toBe(3);

    now += PHONE_OTP_RESEND_COOLDOWN_MS;
    await store.isLocked(PHONE);
    const phoneEntry = inspectEntries(store).get(phoneOtpKeyHash(PHONE));
    expect(phoneEntry?.lastIssuedAt).toBeNull();
    // Hourly issue history still keeps the entry until its window ends.
    expect(phoneEntry?.issuedAt).toHaveLength(1);

    now += PHONE_OTP_ISSUE_WINDOW_MS;
    for (const phone of [PHONE, OTHER_PHONE, '09120000003']) {
      await store.isLocked(phone);
    }
    expect(inspectEntries(store).size).toBe(0);
  });
});

function fakeRedis() {
  return {
    exists: jest.fn(() => Promise.resolve(0)),
    eval: jest.fn((): Promise<unknown> => Promise.resolve(0)),
    del: jest.fn(() => Promise.resolve(2)),
    quit: jest.fn(() => Promise.resolve('OK')),
    disconnect: jest.fn(),
  };
}

describe('RedisPhoneOtpAttemptStore', () => {
  const hash = phoneOtpKeyHash(PHONE);

  it('keys everything by sha256(phone) under nowvis:photp:*, never the raw phone', async () => {
    const redis = fakeRedis();
    const store = new RedisPhoneOtpAttemptStore(redis as unknown as Redis);

    await store.isLocked(PHONE);
    expect(redis.exists).toHaveBeenCalledWith(`nowvis:photp:${hash}:lock`);
    expect(hash).not.toContain(PHONE);
    expect(hash).toHaveLength(64);
  });

  it('reserveIssue performs one atomic Lua eval over lock/cooldown/hourly keys', async () => {
    const redis = fakeRedis();
    const store = new RedisPhoneOtpAttemptStore(redis as unknown as Redis);

    redis.eval.mockResolvedValue(0);
    await expect(store.reserveIssue(PHONE)).resolves.toEqual({ allowed: true });

    expect(redis.eval).toHaveBeenCalledTimes(1);
    const args = redis.eval.mock.calls[0] as unknown[];
    expect(args[1]).toBe(3);
    expect(args[2]).toBe(`nowvis:photp:${hash}:lock`);
    expect(args[3]).toBe(`nowvis:photp:${hash}:last-issue`);
    expect(args[4]).toBe(`nowvis:photp:${hash}:issues`);
    expect(args[5]).toBe(String(PHONE_OTP_MAX_ISSUES_PER_HOUR));
    expect(args[6]).toBe(String(PHONE_OTP_ISSUE_WINDOW_MS / 1000));
    expect(args[7]).toBe(String(PHONE_OTP_RESEND_COOLDOWN_MS / 1000));
    const script = String(args[0]);
    expect(script).toContain("redis.call('EXISTS', KEYS[1])");
    expect(script).toContain("redis.call('EXISTS', KEYS[2])");
    expect(script).toContain("redis.call('GET', KEYS[3])");
    expect(script).toContain("redis.call('INCR', KEYS[3])");
    expect(script).toContain("redis.call('SET', KEYS[2]");
    expect(JSON.stringify(args)).not.toContain(PHONE);
  });

  it('reserveIssue maps lock, cooldown, and hourly-limit denials', async () => {
    const redis = fakeRedis();
    const store = new RedisPhoneOtpAttemptStore(redis as unknown as Redis);

    redis.eval.mockResolvedValueOnce(1);
    await expect(store.reserveIssue(PHONE)).resolves.toEqual({
      allowed: false,
      reason: 'locked',
    });

    redis.eval.mockResolvedValueOnce(2);
    await expect(store.reserveIssue(PHONE)).resolves.toEqual({
      allowed: false,
      reason: 'cooldown',
    });

    redis.eval.mockResolvedValueOnce(3);
    await expect(store.reserveIssue(PHONE)).resolves.toEqual({
      allowed: false,
      reason: 'hourly_limit',
    });
  });

  it('recordFailure runs the atomic lock-check/counter Lua script and reports the lock', async () => {
    const redis = fakeRedis();
    const store = new RedisPhoneOtpAttemptStore(redis as unknown as Redis);

    redis.eval.mockResolvedValue([1, PHONE_OTP_MAX_FAILED_VERIFIES, 0]);
    await expect(store.recordFailure(PHONE)).resolves.toEqual({
      locked: true,
      failures: PHONE_OTP_MAX_FAILED_VERIFIES,
      alreadyLocked: false,
    });

    expect(redis.eval).toHaveBeenCalledTimes(1);
    const args = redis.eval.mock.calls[0] as unknown[];
    expect(args[1]).toBe(2);
    expect(args[2]).toBe(`nowvis:photp:${hash}:failures`);
    expect(args[3]).toBe(`nowvis:photp:${hash}:lock`);
    expect(args[4]).toBe(String(PHONE_OTP_MAX_FAILED_VERIFIES));
    expect(args[5]).toBe(String(PHONE_OTP_LOCK_MS / 1000));
    const script = String(args[0]);
    expect(script).toContain("redis.call('EXISTS', KEYS[2])");
    expect(script).toContain("redis.call('INCR', KEYS[1])");
    expect(script).toContain("redis.call('SET', KEYS[2]");
    expect(script).toContain("redis.call('DEL', KEYS[1])");

    redis.eval.mockResolvedValueOnce([0, 2, 0]);
    await expect(store.recordFailure(PHONE)).resolves.toEqual({
      locked: false,
      failures: 2,
      alreadyLocked: false,
    });

    redis.eval.mockResolvedValueOnce([1, 0, 1]);
    await expect(store.recordFailure(PHONE)).resolves.toEqual({
      locked: true,
      failures: 0,
      alreadyLocked: true,
    });
  });

  it('reset deletes only failure counter and lock', async () => {
    const redis = fakeRedis();
    const store = new RedisPhoneOtpAttemptStore(redis as unknown as Redis);

    await store.reset(PHONE);

    expect(redis.del).toHaveBeenCalledWith(
      `nowvis:photp:${hash}:failures`,
      `nowvis:photp:${hash}:lock`,
    );
  });

  it('quits Redis on application shutdown, not module destroy', async () => {
    const redis = fakeRedis();
    const store = new RedisPhoneOtpAttemptStore(redis as unknown as Redis);

    await store.onApplicationShutdown();

    expect(redis.quit).toHaveBeenCalledTimes(1);
    expect(redis.disconnect).not.toHaveBeenCalled();
    expect(
      (store as { onModuleDestroy?: unknown }).onModuleDestroy,
    ).toBeUndefined();
  });
});
