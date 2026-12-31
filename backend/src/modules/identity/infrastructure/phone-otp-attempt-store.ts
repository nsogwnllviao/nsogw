import { createHash } from 'node:crypto';

/**
 * Phone-OTP throttling per phone number (WS2):
 * - resend cooldown: at most one issue per PHONE_OTP_RESEND_COOLDOWN_MS
 * - hourly cap: at most PHONE_OTP_MAX_ISSUES_PER_HOUR issues per hour
 * - verify lock: PHONE_OTP_MAX_FAILED_VERIFIES failed verifies lock the
 *   phone for PHONE_OTP_LOCK_MS (mirrors the profile invite store, #23)
 *
 * Keys are always derived from sha256(phone) — the raw phone number never
 * appears in a Redis key, an in-memory map key, or a log line.
 */
export const PHONE_OTP_ATTEMPT_STORE = Symbol('PHONE_OTP_ATTEMPT_STORE');

export const PHONE_OTP_RESEND_COOLDOWN_MS = 60_000;
export const PHONE_OTP_ISSUE_WINDOW_MS = 60 * 60_000;
export const PHONE_OTP_MAX_ISSUES_PER_HOUR = 5;
export const PHONE_OTP_MAX_FAILED_VERIFIES = 5;
export const PHONE_OTP_LOCK_MS = 15 * 60_000;

export type PhoneOtpReserveResult =
  | { allowed: true }
  | { allowed: false; reason: 'locked' | 'cooldown' | 'hourly_limit' };

export type PhoneOtpFailureResult = {
  /** True while a lock is active after this call (including one engaged by it). */
  locked: boolean;
  /** Failures counted in the current window (0 when already locked). */
  failures: number;
  /** True when the phone was already locked before this call. */
  alreadyLocked: boolean;
};

export function phoneOtpKeyHash(phone: string): string {
  return createHash('sha256').update(phone).digest('hex');
}

export interface PhoneOtpAttemptStore {
  /**
   * Atomically checks lock, resend cooldown, and hourly cap. On success it
   * records the issue timestamp and arms the cooldown in the same operation;
   * on refusal it mutates nothing.
   */
  reserveIssue(phone: string): Promise<PhoneOtpReserveResult>;
  isLocked(phone: string): Promise<boolean>;
  /**
   * Atomically checks the lock and records one failed verify; at the limit
   * it engages the lock for PHONE_OTP_LOCK_MS and resets the window counter.
   * Already-locked calls do not increment the counter.
   */
  recordFailure(phone: string): Promise<PhoneOtpFailureResult>;
  /** Clears failed-verify counter and lock (issue history is kept). */
  reset(phone: string): Promise<void>;
}
