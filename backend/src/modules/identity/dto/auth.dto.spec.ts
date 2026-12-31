import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PhoneOtpRequestDto, PhoneOtpVerifyDto, RegisterDto } from './auth.dto';

function payload(role: unknown) {
  return {
    email: 'student@nowvis.app',
    password: 'password1',
    fullName: 'New Student',
    role,
    acceptedTerms: true,
    parentalConsent: true,
  };
}

/** Mirrors the global ValidationPipe options used by the app. */
async function errorsFor(role: unknown) {
  return validate(plainToInstance(RegisterDto, payload(role)), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
}

describe('RegisterDto.role', () => {
  it('accepts the student role', async () => {
    await expect(errorsFor('student')).resolves.toHaveLength(0);
  });

  it.each(['parent', 'teacher', 'school_admin', 'platform_admin'])(
    'rejects the %s role (student-only registration)',
    async (role) => {
      const errors = await errorsFor(role);
      const roleError = errors.find((error) => error.property === 'role');
      expect(roleError).toBeDefined();
      expect(Object.keys(roleError?.constraints ?? {})).toContain('isIn');
    },
  );
});

describe('PhoneOtp DTOs (WS2)', () => {
  const dtoOptions = { whitelist: true, forbidNonWhitelisted: true } as const;

  it('accepts Persian-digit phone and code (normalization happens in the facade)', async () => {
    const request = plainToInstance(PhoneOtpRequestDto, {
      phone: '۰۹۱۲۰۰۰۰۰۰۱',
    });
    await expect(validate(request, dtoOptions)).resolves.toHaveLength(0);

    const verify = plainToInstance(PhoneOtpVerifyDto, {
      phone: '۰۹۱۲۰۰۰۰۰۰۱',
      code: '۰۴۲۰۶۹',
    });
    await expect(validate(verify, dtoOptions)).resolves.toHaveLength(0);
  });

  it('accepts Latin phone and code, including a leading-zero code', async () => {
    const verify = plainToInstance(PhoneOtpVerifyDto, {
      phone: '09120000001',
      code: '042069',
    });
    await expect(validate(verify, dtoOptions)).resolves.toHaveLength(0);
  });

  it('rejects missing fields and non-string values', async () => {
    const missing = plainToInstance(PhoneOtpVerifyDto, {
      phone: '09120000001',
    });
    const missingErrors = await validate(missing, dtoOptions);
    expect(missingErrors.some((error) => error.property === 'code')).toBe(true);

    const numeric = plainToInstance(PhoneOtpVerifyDto, {
      phone: '09120000001',
      code: 42069,
    });
    const numericErrors = await validate(numeric, dtoOptions);
    expect(numericErrors.some((error) => error.property === 'code')).toBe(true);
  });
});
