import {
  generatePhoneOtpCode,
  hashPhoneOtp,
  isValidIranianMobile,
  isValidPhoneOtpCode,
  normalizeDigits,
  normalizePhoneNumber,
  phoneOtpCodeMatchesHash,
  phoneOtpHashesMatch,
} from './phone-otp';

describe('normalizeDigits', () => {
  it('maps Persian digits to Latin', () => {
    expect(normalizeDigits('۰۹۱۲۰۰۰۰۰۰۱')).toBe('09120000001');
    expect(normalizeDigits('۰۴۲۰۶۹')).toBe('042069');
  });

  it('maps Arabic-Indic digits to Latin', () => {
    expect(normalizeDigits('٠٩١٢٠٠٠٠٠٠١')).toBe('09120000001');
    expect(normalizeDigits('٠٤٢٠٦٩')).toBe('042069');
  });

  it('leaves Latin digits and other characters untouched', () => {
    expect(normalizeDigits('0912abc')).toBe('0912abc');
  });

  it('normalizePhoneNumber trims and normalizes together', () => {
    expect(normalizePhoneNumber(' ۰۹۱۲۰۰۰۰۰۰۱ ')).toBe('09120000001');
  });
});

describe('phone OTP validation', () => {
  it.each(['09120000001', '09000000000', '09999999999'])(
    'accepts Iranian mobile %s',
    (phone) => {
      expect(isValidIranianMobile(phone)).toBe(true);
    },
  );

  it.each(['9120000001', '08120000001', '0912000000', '091200000012', ''])(
    'rejects %s',
    (phone) => {
      expect(isValidIranianMobile(phone)).toBe(false);
    },
  );

  it.each(['042069', '000000', '999999'])('accepts code %s', (code) => {
    expect(isValidPhoneOtpCode(code)).toBe(true);
  });

  it.each(['42069', '0420699', '04 2069', 'abcdef', ''])(
    'rejects code %s',
    (code) => {
      expect(isValidPhoneOtpCode(code)).toBe(false);
    },
  );
});

describe('generatePhoneOtpCode', () => {
  it('always returns a zero-padded 6-digit string', () => {
    for (let i = 0; i < 200; i += 1) {
      const code = generatePhoneOtpCode();
      expect(code).toMatch(/^\d{6}$/);
      expect(Number(code)).toBeLessThan(1_000_000);
    }
  });
});

describe('hashPhoneOtp', () => {
  it('is sha256 of `${phone}:${code}` and preserves leading zeros', () => {
    const hash = hashPhoneOtp('09120000001', '042069');
    expect(hash).toHaveLength(64);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).toBe(hashPhoneOtp('09120000001', '042069'));
    expect(hash).not.toBe(hashPhoneOtp('09120000001', '42069'));
    expect(hash).not.toBe(hashPhoneOtp('09120000002', '042069'));
    expect(hash).not.toContain('042069');
  });

  it('matches only the exact code for the exact phone', () => {
    const hash = hashPhoneOtp('09120000001', '042069');
    expect(phoneOtpCodeMatchesHash('09120000001', '042069', hash)).toBe(true);
    expect(phoneOtpCodeMatchesHash('09120000001', '042060', hash)).toBe(false);
    expect(phoneOtpCodeMatchesHash('09120000002', '042069', hash)).toBe(false);
  });

  it('length-guards hash comparison', () => {
    expect(phoneOtpHashesMatch('abc', 'abc')).toBe(true);
    expect(phoneOtpHashesMatch('abc', 'abcd')).toBe(false);
    expect(phoneOtpHashesMatch('abcd', 'abc')).toBe(false);
    expect(phoneOtpCodeMatchesHash('09120000001', '042069', 'short')).toBe(
      false,
    );
  });
});
