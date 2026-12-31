// Pure helpers for phone-OTP login: Persian/Arabic keyboards produce
// non-Latin digits, so normalize before validating or sending to the API.

/**
 * Convert Persian (۰-۹, U+06F0) and Arabic-Indic (٠-٩, U+0660) digits to
 * Latin digits and strip all whitespace. Other characters are kept as-is
 * so the validators below can reject them.
 */
export function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) =>
      String(digit.charCodeAt(0) - 0x06f0),
    )
    .replace(/[٠-٩]/g, (digit) =>
      String(digit.charCodeAt(0) - 0x0660),
    )
    .replace(/\s/g, "");
}

export function isValidIranMobile(value: string): boolean {
  return /^09\d{9}$/.test(normalizeDigits(value));
}

export function isValidOtpCode(value: string): boolean {
  return /^\d{6}$/.test(normalizeDigits(value));
}
