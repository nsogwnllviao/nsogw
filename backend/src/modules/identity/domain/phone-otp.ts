import { createHash, randomInt, timingSafeEqual } from 'node:crypto';

export const PHONE_OTP_TTL_MS = 5 * 60_000;
export const PHONE_OTP_CODE_LENGTH = 6;

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Maps Persian (U+06F0–U+06F9) and Arabic-Indic (U+0660–U+0669) digits to Latin. */
export function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (ch) => String(PERSIAN_DIGITS.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ARABIC_DIGITS.indexOf(ch)));
}

/** Trim + digit normalization for a raw phone or code coming from the client. */
export function normalizePhoneNumber(raw: string): string {
  return normalizeDigits(raw.trim());
}

export function isValidIranianMobile(phone: string): boolean {
  return /^09\d{9}$/.test(phone);
}

export function isValidPhoneOtpCode(code: string): boolean {
  return /^\d{6}$/.test(code);
}

export function generatePhoneOtpCode(): string {
  return randomInt(0, 1_000_000)
    .toString()
    .padStart(PHONE_OTP_CODE_LENGTH, '0');
}

export function hashPhoneOtp(phone: string, code: string): string {
  return createHash('sha256').update(`${phone}:${code}`).digest('hex');
}

/** Length-guarded constant-time comparison of two hex SHA-256 hashes. */
export function phoneOtpHashesMatch(a: string, b: string): boolean {
  const bufferA = Buffer.from(a, 'utf8');
  const bufferB = Buffer.from(b, 'utf8');
  if (bufferA.length !== bufferB.length) return false;
  return timingSafeEqual(bufferA, bufferB);
}

export function phoneOtpCodeMatchesHash(
  phone: string,
  code: string,
  expectedHash: string,
): boolean {
  return phoneOtpHashesMatch(hashPhoneOtp(phone, code), expectedHash);
}
