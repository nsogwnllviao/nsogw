import { Logger } from '@nestjs/common';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { IdentityFacade, type RegisterCommand } from './identity.facade';
import { IdentityDomainError } from '../domain/identity.errors';
import { hashPassword } from '../domain/password';
import type { PrismaService } from '../../../prisma/prisma.service';
import type { ProfileFacade } from '../../profile/application/profile.facade';
import type { TokenService } from '../infrastructure/token.service';
import type { EmailTokenService } from '../infrastructure/email-token.service';
import type { PhoneOtpTokenService } from '../infrastructure/phone-otp-token.service';
import type { PhoneOtpAttemptStore } from '../infrastructure/phone-otp-attempt-store';
import { InMemoryPhoneOtpAttemptStore } from '../infrastructure/in-memory-phone-otp-attempt-store';
import { InMemorySmsSender } from '../../sms/testing/in-memory-sms-sender';
import { hashPhoneOtp } from '../domain/phone-otp';
import type { MailMessage } from '../../mail/domain/mailer';
import type { ConfigService } from '@nestjs/config';
import type { UserProfileView } from '../../profile/domain/profile.types';

const USER_ID = '11111111-1111-1111-1111-111111111111';

const profile: UserProfileView = {
  id: USER_ID,
  email: 'student@nowvis.app',
  phone: null,
  fullName: 'Test Student',
  role: 'student',
  locale: 'fa',
  status: 'active',
  emailVerifiedAt: null,
  phoneVerifiedAt: null,
  notifications: { email: true, sms: true, push: true },
  createdAt: new Date('2026-08-16T00:00:00.000Z'),
  updatedAt: new Date('2026-08-16T00:00:00.000Z'),
  student: {
    grade: 9,
    track: null,
    subjects: [],
    inviteCode: 'NOWVIS-TEST',
    schoolName: null,
    birthYear: null,
    completed: true,
  },
  parent: null,
};

function setup(status: 'active' | 'suspended' | 'inactive' | null) {
  // Stateful phoneVerifiedAt stamp for the OTP tests: only an updateMany
  // guarded on phoneVerifiedAt=null may set it, and only once.
  let storedPhoneVerifiedAt: Date | null = null;
  const prisma = {
    user: {
      findUnique: jest.fn().mockResolvedValue(
        status
          ? {
              id: USER_ID,
              role: 'student',
              email: 'student@nowvis.app',
              status,
              fullName: 'Test Student',
              emailVerifiedAt: new Date('2026-08-01T00:00:00.000Z'),
            }
          : null,
      ),
      create: jest.fn(),
      update: jest.fn(
        (args: { where: { id: string }; data: Record<string, unknown> }) =>
          Promise.resolve({ id: args.where.id }),
      ),
      updateMany: jest.fn(
        (args: {
          where: { id: string; phone?: string; phoneVerifiedAt?: Date | null };
          data: { phoneVerifiedAt?: Date | null };
        }) => {
          if (
            args.where.phoneVerifiedAt === null &&
            storedPhoneVerifiedAt == null &&
            args.data.phoneVerifiedAt instanceof Date
          ) {
            storedPhoneVerifiedAt = args.data.phoneVerifiedAt;
            return Promise.resolve({ count: 1 });
          }
          return Promise.resolve({ count: 0 });
        },
      ),
    },
  };

  const tokens = {
    verifyRefreshToken: jest.fn().mockResolvedValue({
      sub: USER_ID,
      jti: 'jti-1',
      fam: 'fam-1',
      typ: 'refresh',
    }),
    revokeFamily: jest.fn().mockResolvedValue(undefined),
    rotateRefreshToken: jest.fn().mockResolvedValue({
      accessToken: 'access',
      refreshToken: 'refresh',
      expiresAt: Date.now() + 60_000,
    }),
    issueTokens: jest.fn().mockResolvedValue({
      accessToken: 'access',
      refreshToken: 'refresh',
      expiresAt: Date.now() + 60_000,
    }),
    revokeAllForUser: jest.fn().mockResolvedValue(undefined),
  };

  const profiles = {
    getProfile: jest.fn().mockResolvedValue(profile),
  };

  const sendMail = jest.fn((message: MailMessage) => {
    void message;
    return Promise.resolve();
  });
  const mailer = { send: sendMail };

  const issueToken = jest.fn().mockResolvedValue({
    token: 'plain-token-value-32bytes-long-aa',
    expiresAt: new Date(Date.now() + 60_000),
  });
  const consumeToken = jest.fn();
  const emailTokens = {
    issue: issueToken,
    consume: consumeToken,
  };

  const config = {
    get: jest.fn((key: string) =>
      key === 'app.billing.appPublicUrl' ? 'http://localhost:3000' : undefined,
    ),
  };

  const smsSender = new InMemorySmsSender();

  // Stateful phone-OTP token double: issue() remembers one active token
  // with a fixed leading-zero code so request->verify flows are testable
  // end to end; consume/invalidate flip it to spent.
  const OTP_CODE = '042069';
  let activeOtp: { userId: string; phone: string; tokenId: string } | null =
    null;
  let activeOtpConsumed = false;
  const phoneOtpIssue = jest.fn(
    (userId: string, phone: string, _ttlMs?: number) => {
      void _ttlMs;
      activeOtpConsumed = false;
      activeOtp = { userId, phone, tokenId: 'phone-token-1' };
      return Promise.resolve({
        code: OTP_CODE,
        tokenId: 'phone-token-1',
        expiresAt: new Date(Date.now() + 5 * 60_000),
      });
    },
  );
  const phoneOtpFindLatest = jest.fn((userId: string, phone: string) => {
    if (!activeOtp || activeOtpConsumed) return Promise.resolve(null);
    if (activeOtp.userId !== userId || activeOtp.phone !== phone) {
      return Promise.resolve(null);
    }
    return Promise.resolve({
      id: activeOtp.tokenId,
      codeHash: hashPhoneOtp(phone, OTP_CODE),
      expiresAt: new Date(Date.now() + 5 * 60_000),
    });
  });
  const phoneOtpConsume = jest.fn((tokenId: string) => {
    if (activeOtp && activeOtp.tokenId === tokenId && !activeOtpConsumed) {
      activeOtpConsumed = true;
      return Promise.resolve(true);
    }
    return Promise.resolve(false);
  });
  const phoneOtpInvalidate = jest.fn((_tokenId: string) => {
    void _tokenId;
    activeOtpConsumed = true;
    return Promise.resolve();
  });
  const phoneOtpTokens = {
    issue: phoneOtpIssue,
    findLatestActive: phoneOtpFindLatest,
    consume: phoneOtpConsume,
    invalidate: phoneOtpInvalidate,
  };

  let phoneOtpNow = Date.now();
  const phoneOtpAttempts: PhoneOtpAttemptStore =
    new InMemoryPhoneOtpAttemptStore(() => phoneOtpNow);

  const facade = new IdentityFacade(
    prisma as unknown as PrismaService,
    tokens as unknown as TokenService,
    profiles as unknown as ProfileFacade,
    mailer,
    emailTokens as unknown as EmailTokenService,
    config as unknown as ConfigService,
    smsSender,
    phoneOtpTokens as unknown as PhoneOtpTokenService,
    phoneOtpAttempts,
  );

  return {
    facade,
    tokens,
    profiles,
    prisma,
    sendMail,
    issueToken,
    consumeToken,
    smsSender,
    phoneOtpTokens,
    phoneOtpAttempts,
    advancePhoneOtpTime: (ms: number) => {
      phoneOtpNow += ms;
    },
    getStoredPhoneVerifiedAt: () => storedPhoneVerifiedAt,
    OTP_CODE,
  };
}

describe('IdentityFacade.refresh', () => {
  it('revokes the family and does not issue tokens when the user is inactive', async () => {
    const { facade, tokens, profiles } = setup('suspended');

    await expect(facade.refresh('refresh-jwt')).rejects.toBeInstanceOf(
      IdentityDomainError,
    );

    expect(tokens.revokeFamily).toHaveBeenCalledWith('fam-1');
    expect(tokens.rotateRefreshToken).not.toHaveBeenCalled();
    expect(profiles.getProfile).not.toHaveBeenCalled();
  });

  it('revokes the family when the user no longer exists', async () => {
    const { facade, tokens } = setup(null);

    await expect(facade.refresh('refresh-jwt')).rejects.toBeInstanceOf(
      IdentityDomainError,
    );
    expect(tokens.revokeFamily).toHaveBeenCalledWith('fam-1');
    expect(tokens.rotateRefreshToken).not.toHaveBeenCalled();
  });

  it('rotates only after confirming the user is active', async () => {
    const { facade, tokens, profiles } = setup('active');

    const result = await facade.refresh('refresh-jwt');

    expect(tokens.rotateRefreshToken).toHaveBeenCalledWith(
      'refresh-jwt',
      expect.objectContaining({
        id: USER_ID,
        role: 'student',
        email: 'student@nowvis.app',
        status: 'active',
      }),
    );
    expect(profiles.getProfile).toHaveBeenCalled();
    expect(result.accessToken).toBe('access');
    expect(result.user.id).toBe(USER_ID);
  });
});

function uniqueEmailError() {
  return new PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    meta: { target: 'users_email_key' },
  });
}

describe('IdentityFacade.register', () => {
  it('sends a verification mail and does not fail if sending throws', async () => {
    const { facade, prisma, sendMail, issueToken } = setup(null);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: USER_ID,
      role: 'student',
      email: 'new@nowvis.app',
      fullName: 'New Student',
    });
    sendMail.mockRejectedValue(new Error('smtp down'));

    const result = await facade.register({
      email: 'new@nowvis.app',
      password: 'password1',
      fullName: 'New Student',
      role: 'student',
      acceptedTerms: true,
      parentalConsent: true,
    });

    expect(result.accessToken).toBe('access');
    expect(issueToken).toHaveBeenCalledWith(
      USER_ID,
      'email_verify',
      expect.any(Number),
    );
    expect(sendMail).toHaveBeenCalledTimes(1);
    const verifyMail = sendMail.mock.calls[0]?.[0];
    expect(verifyMail?.to).toBe('new@nowvis.app');
    expect(verifyMail?.text).toContain('/verify-email?token=');
  });

  it('refuses a student register without parental consent and does not create a user', async () => {
    const { facade, prisma } = setup(null);
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      facade.register({
        email: 'new@nowvis.app',
        password: 'password1',
        fullName: 'New Student',
        role: 'student',
        acceptedTerms: true,
      }),
    ).rejects.toMatchObject({ code: 'PARENTAL_CONSENT_REQUIRED' });
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('refuses register without accepted terms', async () => {
    const { facade, prisma } = setup(null);
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      facade.register({
        email: 'new@nowvis.app',
        password: 'password1',
        fullName: 'New Student',
        role: 'student',
        acceptedTerms: false,
        parentalConsent: true,
      }),
    ).rejects.toMatchObject({ code: 'TERMS_NOT_ACCEPTED' });
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it.each(['parent', 'teacher', 'school_admin', 'platform_admin'] as const)(
    'refuses register with non-student role %s (student-only registration)',
    async (role) => {
      const { facade, prisma } = setup(null);
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        facade.register({
          email: 'new@nowvis.app',
          password: 'password1',
          fullName: 'New User',
          role: role as unknown as RegisterCommand['role'],
          acceptedTerms: true,
          parentalConsent: true,
        }),
      ).rejects.toMatchObject({ code: 'VALIDATION' });
      expect(prisma.user.create).not.toHaveBeenCalled();
    },
  );

  it('stores terms and parental consent timestamps for a student', async () => {
    const { facade, prisma } = setup(null);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: USER_ID,
      role: 'student',
      email: 'new@nowvis.app',
      fullName: 'New Student',
    });

    await facade.register({
      email: 'new@nowvis.app',
      password: 'password1',
      fullName: 'New Student',
      role: 'student',
      acceptedTerms: true,
      parentalConsent: true,
    });

    const createMock = prisma.user.create as unknown as {
      mock: { calls: Array<[{ data: Record<string, unknown> }]> };
    };
    const data = createMock.mock.calls[0][0].data;
    expect(data.termsAcceptedAt).toBeInstanceOf(Date);
    expect(data.parentalConsentAt).toBeInstanceOf(Date);
  });

  it('maps a duplicate email raised by the insert to EMAIL_TAKEN (#241)', async () => {
    const { facade, prisma, sendMail, issueToken } = setup(null);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockRejectedValue(uniqueEmailError());

    await expect(
      facade.register({
        email: 'new@nowvis.app',
        password: 'password1',
        fullName: 'New Student',
        role: 'student',
        acceptedTerms: true,
        parentalConsent: true,
      }),
    ).rejects.toMatchObject({
      code: 'EMAIL_TAKEN',
      message: 'Email is already registered',
    });
    expect(sendMail).not.toHaveBeenCalled();
    expect(issueToken).not.toHaveBeenCalled();
  });

  it('keeps the sequential duplicate email path unchanged', async () => {
    const { facade, prisma } = setup(null);
    prisma.user.findUnique.mockResolvedValue({
      id: USER_ID,
      role: 'student',
      email: 'student@nowvis.app',
      status: 'active',
      fullName: 'Test Student',
      emailVerifiedAt: null,
    });

    await expect(
      facade.register({
        email: 'student@nowvis.app',
        password: 'password1',
        fullName: 'Test Student',
        role: 'student',
        acceptedTerms: true,
        parentalConsent: true,
      }),
    ).rejects.toMatchObject({
      code: 'EMAIL_TAKEN',
      message: 'Email is already registered',
    });
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('rethrows a unique violation that is not on the email constraint', async () => {
    const { facade, prisma } = setup(null);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockRejectedValue(
      new PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['phone'] },
      }),
    );

    await expect(
      facade.register({
        email: 'new@nowvis.app',
        password: 'password1',
        fullName: 'New Student',
        role: 'student',
        acceptedTerms: true,
        parentalConsent: true,
      }),
    ).rejects.toBeInstanceOf(PrismaClientKnownRequestError);
  });
});

describe('IdentityFacade.login', () => {
  it('still logs in an existing non-student account', async () => {
    const { facade, prisma, tokens } = setup(null);
    prisma.user.findUnique.mockResolvedValue({
      id: USER_ID,
      role: 'teacher',
      email: 'teacher@nowvis.app',
      passwordHash: await hashPassword('password1'),
      status: 'active',
    });

    const result = await facade.login({
      email: 'teacher@nowvis.app',
      password: 'password1',
    });

    expect(result.accessToken).toBe('access');
    expect(tokens.issueTokens).toHaveBeenCalledWith(
      expect.objectContaining({ id: USER_ID, role: 'teacher' }),
    );
  });
});

describe('IdentityFacade.resendVerification', () => {
  it('does nothing when the account is already verified', async () => {
    const { facade, issueToken, sendMail } = setup('active');

    await expect(
      facade.resendVerification({
        id: USER_ID,
        role: 'student',
        email: 'student@nowvis.app',
        status: 'active',
      }),
    ).resolves.toEqual({ ok: true });
    expect(issueToken).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });
});

describe('IdentityFacade.requestPasswordReset', () => {
  it('returns ok and does not reveal a missing account', async () => {
    const { facade, prisma, sendMail, issueToken } = setup(null);

    await expect(
      facade.requestPasswordReset('missing@nowvis.app'),
    ).resolves.toEqual({ ok: true });
    expect(prisma.user.findUnique).toHaveBeenCalled();
    expect(issueToken).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('sends a reset mail only for a verified account', async () => {
    const { facade, sendMail, issueToken } = setup('active');

    await expect(
      facade.requestPasswordReset('student@nowvis.app'),
    ).resolves.toEqual({ ok: true });
    expect(issueToken).toHaveBeenCalledWith(
      USER_ID,
      'password_reset',
      expect.any(Number),
    );
    expect(sendMail).toHaveBeenCalledTimes(1);
    const resetMail = sendMail.mock.calls[0]?.[0];
    expect(resetMail?.to).toBe('student@nowvis.app');
    expect(resetMail?.subject).toContain('Nowvis');
    expect(resetMail?.text).toContain('/reset-password?token=');
    expect(resetMail?.text).not.toContain('accessToken');
    expect(resetMail?.text).not.toMatch(/eyJ/);
  });

  it('does not send a reset mail for an unverified account', async () => {
    const { facade, prisma, sendMail, issueToken } = setup('active');
    prisma.user.findUnique.mockResolvedValue({
      id: USER_ID,
      email: 'student@nowvis.app',
      fullName: 'Test Student',
      emailVerifiedAt: null,
    });

    await expect(
      facade.requestPasswordReset('student@nowvis.app'),
    ).resolves.toEqual({ ok: true });
    expect(issueToken).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });
});

describe('IdentityFacade.confirmPasswordReset', () => {
  it('rejects an invalid token', async () => {
    const { facade, consumeToken, tokens } = setup('active');
    consumeToken.mockResolvedValue(null);

    await expect(
      facade.confirmPasswordReset('bad-token-value-32bytes-long', 'new-pass-9'),
    ).rejects.toMatchObject({ code: 'TOKEN_INVALID' });
    expect(tokens.revokeAllForUser).not.toHaveBeenCalled();
  });

  it('updates the password, consumes the token, and revokes sessions', async () => {
    const { facade, consumeToken, tokens, prisma } = setup('active');
    consumeToken.mockResolvedValue({ userId: USER_ID });

    await expect(
      facade.confirmPasswordReset(
        'plain-token-value-32bytes-long-aa',
        'new-pass-9',
      ),
    ).resolves.toEqual({ ok: true });

    expect(consumeToken).toHaveBeenCalledWith(
      'plain-token-value-32bytes-long-aa',
      'password_reset',
    );
    expect(prisma.user.update).toHaveBeenCalledTimes(1);
    expect(prisma.user.update.mock.calls[0][0].where.id).toBe(USER_ID);
    expect(tokens.revokeAllForUser).toHaveBeenCalledWith(USER_ID);
  });
});

describe('IdentityFacade.verifyEmail', () => {
  it('sets emailVerifiedAt when the token is valid', async () => {
    const { facade, consumeToken, prisma } = setup('active');
    consumeToken.mockResolvedValue({ userId: USER_ID });

    await expect(
      facade.verifyEmail('plain-token-value-32bytes-long-aa'),
    ).resolves.toEqual({ ok: true });
    expect(consumeToken).toHaveBeenCalledWith(
      'plain-token-value-32bytes-long-aa',
      'email_verify',
    );
    expect(prisma.user.update).toHaveBeenCalledTimes(1);
    const updateArg = prisma.user.update.mock.calls[0][0];
    expect(updateArg.where.id).toBe(USER_ID);
    expect(updateArg.data.emailVerifiedAt).toBeInstanceOf(Date);
  });
});

describe('IdentityFacade mail failures (#114)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('logs a send failure without the recipient email address', async () => {
    const errorLog = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const { facade, prisma, sendMail } = setup(null);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: USER_ID,
      role: 'student',
      email: 'new@nowvis.app',
      fullName: 'New Student',
    });
    sendMail.mockRejectedValue(new Error('smtp down'));

    await facade.register({
      email: 'new@nowvis.app',
      password: 'password1',
      fullName: 'New Student',
      role: 'student',
      acceptedTerms: true,
      parentalConsent: true,
    });

    const logged = JSON.stringify(errorLog.mock.calls);
    expect(logged).toContain('Failed to send transactional email');
    expect(logged).not.toContain('new@nowvis.app');
    expect(logged).toContain('smtp down');
  });

  it('redacts an email address echoed by the mail provider from the error log', async () => {
    const errorLog = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const { facade, prisma, sendMail } = setup(null);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: USER_ID,
      role: 'student',
      email: 'new@nowvis.app',
      fullName: 'New Student',
    });
    sendMail.mockRejectedValue(
      new Error('550 <new@nowvis.app> rejected by relay (code 550)'),
    );

    await facade.register({
      email: 'new@nowvis.app',
      password: 'password1',
      fullName: 'New Student',
      role: 'student',
      acceptedTerms: true,
      parentalConsent: true,
    });

    const logged = JSON.stringify(errorLog.mock.calls);
    expect(logged).not.toContain('new@nowvis.app');
    expect(logged).toContain('550');
    expect(logged).toContain('rejected by relay');
    expect(logged).toContain('Failed to send transactional email');
  });
});

describe('IdentityFacade phone OTP (WS2)', () => {
  const PHONE = '09120000001';

  function activePhoneUser(status = 'active') {
    return {
      id: USER_ID,
      role: 'student',
      email: 'student@nowvis.app',
      phone: PHONE,
      status,
    };
  }

  it('rejects malformed phone/code with VALIDATION before any lookup or SMS', async () => {
    const { facade, prisma, smsSender } = setup('active');

    await expect(facade.requestPhoneOtp('9120000001')).rejects.toMatchObject({
      code: 'VALIDATION',
    });
    await expect(facade.verifyPhoneOtp(PHONE, '12345')).rejects.toMatchObject({
      code: 'VALIDATION',
    });
    await expect(facade.verifyPhoneOtp(PHONE, '1234567')).rejects.toMatchObject(
      { code: 'VALIDATION' },
    );
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(smsSender.sent).toHaveLength(0);
  });

  it('answers SMS_NOT_CONFIGURED before lookup for both endpoints', async () => {
    const { facade, prisma, smsSender } = setup('active');
    smsSender.configured = false;

    await expect(facade.requestPhoneOtp(PHONE)).rejects.toMatchObject({
      code: 'SMS_NOT_CONFIGURED',
    });
    await expect(facade.verifyPhoneOtp(PHONE, '042069')).rejects.toMatchObject({
      code: 'SMS_NOT_CONFIGURED',
    });
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(smsSender.sent).toHaveLength(0);
  });

  it('returns { ok: true } with no token/SMS for an unknown phone (enumeration parity)', async () => {
    const { facade, prisma, smsSender, phoneOtpTokens } = setup(null);
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(facade.requestPhoneOtp(PHONE)).resolves.toEqual({ ok: true });

    expect(smsSender.sent).toHaveLength(0);
    expect(phoneOtpTokens.issue).not.toHaveBeenCalled();
  });

  it('applies the same request cooldown 429 to an unknown phone', async () => {
    const { facade, prisma, smsSender, phoneOtpTokens } = setup(null);
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(facade.requestPhoneOtp(PHONE)).resolves.toEqual({ ok: true });
    await expect(facade.requestPhoneOtp(PHONE)).rejects.toMatchObject({
      code: 'TOO_MANY_ATTEMPTS',
    });
    expect(prisma.user.findUnique).toHaveBeenCalledTimes(1);
    expect(smsSender.sent).toHaveLength(0);
    expect(phoneOtpTokens.issue).not.toHaveBeenCalled();
  });

  it('is a no-op { ok: true } for suspended/inactive accounts on request', async () => {
    for (const status of ['suspended', 'inactive'] as const) {
      const { facade, prisma, smsSender, phoneOtpTokens } = setup(null);
      prisma.user.findUnique.mockResolvedValue(activePhoneUser(status));

      await expect(facade.requestPhoneOtp(PHONE)).resolves.toEqual({
        ok: true,
      });
      await expect(facade.requestPhoneOtp(PHONE)).rejects.toMatchObject({
        code: 'TOO_MANY_ATTEMPTS',
      });
      expect(smsSender.sent).toHaveLength(0);
      expect(phoneOtpTokens.issue).not.toHaveBeenCalled();
    }
  });

  it('happy path: request sends the code, verify returns login tokens and stamps phoneVerifiedAt once', async () => {
    const ctx = setup(null);
    ctx.prisma.user.findUnique.mockResolvedValue(activePhoneUser());

    await expect(ctx.facade.requestPhoneOtp(PHONE)).resolves.toEqual({
      ok: true,
    });
    expect(ctx.smsSender.sent).toEqual([
      { phoneNational: PHONE, code: ctx.OTP_CODE },
    ]);

    const result = await ctx.facade.verifyPhoneOtp(PHONE, ctx.OTP_CODE);

    expect(result.accessToken).toBe('access');
    expect(result.refreshToken).toBe('refresh');
    expect(result.user.id).toBe(USER_ID);
    expect(ctx.phoneOtpTokens.consume).toHaveBeenCalledWith('phone-token-1');
    const stampArg = ctx.prisma.user.updateMany.mock.calls[0]?.[0];
    expect(stampArg?.where).toEqual({
      id: USER_ID,
      phone: PHONE,
      phoneVerifiedAt: null,
    });
    expect(stampArg?.data.phoneVerifiedAt).toBeInstanceOf(Date);
    const firstStamp = ctx.getStoredPhoneVerifiedAt();
    expect(firstStamp).toBeInstanceOf(Date);

    // A second login with a fresh code must not overwrite the timestamp:
    // the updateMany is still guarded on phoneVerifiedAt=null.
    ctx.advancePhoneOtpTime(61_000);
    await ctx.facade.requestPhoneOtp(PHONE);
    await ctx.facade.verifyPhoneOtp(PHONE, ctx.OTP_CODE);
    expect(ctx.getStoredPhoneVerifiedAt()).toBe(firstStamp);
    expect(ctx.prisma.user.updateMany).toHaveBeenCalledTimes(2);
  });

  it('normalizes Persian digits in phone and code', async () => {
    const ctx = setup(null);
    ctx.prisma.user.findUnique.mockResolvedValue(activePhoneUser());

    await ctx.facade.requestPhoneOtp('۰۹۱۲۰۰۰۰۰۰۱');
    expect(ctx.smsSender.sent).toEqual([
      { phoneNational: PHONE, code: ctx.OTP_CODE },
    ]);

    const result = await ctx.facade.verifyPhoneOtp('۰۹۱۲۰۰۰۰۰۰۱', '۰۴۲۰۶۹');
    expect(result.accessToken).toBe('access');
  });

  it('wrong code is OTP_INVALID five times, then TOO_MANY_ATTEMPTS (even with the right code)', async () => {
    const ctx = setup(null);
    ctx.prisma.user.findUnique.mockResolvedValue(activePhoneUser());
    await ctx.facade.requestPhoneOtp(PHONE);

    for (let i = 0; i < 5; i += 1) {
      await expect(
        ctx.facade.verifyPhoneOtp(PHONE, '999999'),
      ).rejects.toMatchObject({ code: 'OTP_INVALID' });
    }
    await expect(
      ctx.facade.verifyPhoneOtp(PHONE, ctx.OTP_CODE),
    ).rejects.toMatchObject({ code: 'TOO_MANY_ATTEMPTS' });
    expect(ctx.phoneOtpTokens.consume).not.toHaveBeenCalled();
  });

  it('answers the identical OTP_INVALID for an unknown phone on verify', async () => {
    const { facade, prisma } = setup(null);
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(facade.verifyPhoneOtp(PHONE, '042069')).rejects.toMatchObject({
      code: 'OTP_INVALID',
      message: 'Invalid or expired code',
    });
  });

  it('counts unknown-phone failures, locks after five, then answers 429 before lookup', async () => {
    const { facade, prisma } = setup(null);
    prisma.user.findUnique.mockResolvedValue(null);

    for (let i = 0; i < 5; i += 1) {
      await expect(
        facade.verifyPhoneOtp(PHONE, '042069'),
      ).rejects.toMatchObject({
        code: 'OTP_INVALID',
        message: 'Invalid or expired code',
      });
    }
    expect(prisma.user.findUnique).toHaveBeenCalledTimes(5);

    await expect(facade.verifyPhoneOtp(PHONE, '042069')).rejects.toMatchObject({
      code: 'TOO_MANY_ATTEMPTS',
    });
    expect(prisma.user.findUnique).toHaveBeenCalledTimes(5);
  });

  it('counts no-token, wrong-code, and lost-consume failures in the atomic store', async () => {
    const ctx = setup(null);
    ctx.prisma.user.findUnique.mockResolvedValue(activePhoneUser());
    await ctx.facade.requestPhoneOtp(PHONE);
    const recordFailure = jest.spyOn(ctx.phoneOtpAttempts, 'recordFailure');

    ctx.phoneOtpTokens.findLatestActive.mockResolvedValueOnce(null);
    await expect(
      ctx.facade.verifyPhoneOtp(PHONE, ctx.OTP_CODE),
    ).rejects.toMatchObject({ code: 'OTP_INVALID' });
    expect(recordFailure).toHaveBeenCalledTimes(1);

    await expect(
      ctx.facade.verifyPhoneOtp(PHONE, '999999'),
    ).rejects.toMatchObject({ code: 'OTP_INVALID' });
    expect(recordFailure).toHaveBeenCalledTimes(2);

    ctx.phoneOtpTokens.consume.mockResolvedValueOnce(false);
    await expect(
      ctx.facade.verifyPhoneOtp(PHONE, ctx.OTP_CODE),
    ).rejects.toMatchObject({ code: 'OTP_INVALID' });
    expect(recordFailure).toHaveBeenCalledTimes(3);

    await expect(
      ctx.facade.verifyPhoneOtp(PHONE, '999999'),
    ).rejects.toMatchObject({ code: 'OTP_INVALID' });
    await expect(
      ctx.facade.verifyPhoneOtp(PHONE, '999999'),
    ).rejects.toMatchObject({ code: 'OTP_INVALID' });
    expect(recordFailure).toHaveBeenCalledTimes(5);
    await expect(
      ctx.facade.verifyPhoneOtp(PHONE, ctx.OTP_CODE),
    ).rejects.toMatchObject({ code: 'TOO_MANY_ATTEMPTS' });
  });

  it('maps a concurrent already-locked recordFailure result to TOO_MANY_ATTEMPTS', async () => {
    const ctx = setup(null);
    ctx.prisma.user.findUnique.mockResolvedValue(activePhoneUser());
    await ctx.facade.requestPhoneOtp(PHONE);
    jest.spyOn(ctx.phoneOtpAttempts, 'recordFailure').mockResolvedValueOnce({
      locked: true,
      failures: 0,
      alreadyLocked: true,
    });

    await expect(
      ctx.facade.verifyPhoneOtp(PHONE, '999999'),
    ).rejects.toMatchObject({ code: 'TOO_MANY_ATTEMPTS' });
  });

  it('resets failure count after a successful verify', async () => {
    const ctx = setup(null);
    ctx.prisma.user.findUnique.mockResolvedValue(activePhoneUser());
    await ctx.facade.requestPhoneOtp(PHONE);

    for (let i = 0; i < 4; i += 1) {
      await expect(
        ctx.facade.verifyPhoneOtp(PHONE, '999999'),
      ).rejects.toMatchObject({ code: 'OTP_INVALID' });
    }
    await expect(
      ctx.facade.verifyPhoneOtp(PHONE, ctx.OTP_CODE),
    ).resolves.toMatchObject({ accessToken: 'access' });
    await expect(ctx.phoneOtpAttempts.isLocked(PHONE)).resolves.toBe(false);

    for (let i = 0; i < 4; i += 1) {
      await expect(
        ctx.facade.verifyPhoneOtp(PHONE, '999999'),
      ).rejects.toMatchObject({ code: 'OTP_INVALID' });
    }
    await expect(ctx.phoneOtpAttempts.isLocked(PHONE)).resolves.toBe(false);
    await expect(
      ctx.facade.verifyPhoneOtp(PHONE, '999999'),
    ).rejects.toMatchObject({ code: 'OTP_INVALID' });
    await expect(ctx.phoneOtpAttempts.isLocked(PHONE)).resolves.toBe(true);
  });

  it('answers OTP_INVALID when no active token exists (expired/consumed)', async () => {
    const ctx = setup(null);
    ctx.prisma.user.findUnique.mockResolvedValue(activePhoneUser());
    await ctx.facade.requestPhoneOtp(PHONE);
    ctx.phoneOtpTokens.findLatestActive.mockResolvedValue(null);

    await expect(
      ctx.facade.verifyPhoneOtp(PHONE, ctx.OTP_CODE),
    ).rejects.toMatchObject({ code: 'OTP_INVALID' });
    expect(ctx.phoneOtpTokens.consume).not.toHaveBeenCalled();
  });

  it('answers OTP_INVALID when the atomic consume loses the race', async () => {
    const ctx = setup(null);
    ctx.prisma.user.findUnique.mockResolvedValue(activePhoneUser());
    await ctx.facade.requestPhoneOtp(PHONE);
    ctx.phoneOtpTokens.consume.mockResolvedValue(false);

    await expect(
      ctx.facade.verifyPhoneOtp(PHONE, ctx.OTP_CODE),
    ).rejects.toMatchObject({ code: 'OTP_INVALID' });
    expect(ctx.prisma.user.updateMany).not.toHaveBeenCalled();
  });

  it('answers INACTIVE_ACCOUNT for the correct code on a suspended account, without consuming', async () => {
    const ctx = setup(null);
    ctx.prisma.user.findUnique.mockResolvedValue(activePhoneUser('suspended'));
    // Token exists (issued before suspension); findLatestActive is stubbed
    // directly because requestPhoneOtp is a no-op for suspended users.
    ctx.phoneOtpTokens.findLatestActive.mockResolvedValue({
      id: 'phone-token-1',
      codeHash: hashPhoneOtp(PHONE, ctx.OTP_CODE),
      expiresAt: new Date(Date.now() + 5 * 60_000),
    });

    await expect(
      ctx.facade.verifyPhoneOtp(PHONE, ctx.OTP_CODE),
    ).rejects.toMatchObject({ code: 'INACTIVE_ACCOUNT' });
    expect(ctx.phoneOtpTokens.consume).not.toHaveBeenCalled();
    expect(ctx.prisma.user.updateMany).not.toHaveBeenCalled();
  });

  it('does not stamp a changed phone or issue a session when the phone changes before stamping', async () => {
    const ctx = setup(null);
    ctx.prisma.user.findUnique.mockResolvedValue(activePhoneUser());
    await ctx.facade.requestPhoneOtp(PHONE);

    ctx.prisma.user.updateMany.mockResolvedValueOnce({ count: 0 });
    ctx.prisma.user.findUnique.mockImplementation(
      (args: { where: { id?: string; phone?: string } }) => {
        if (args.where.phone === PHONE) {
          return Promise.resolve(activePhoneUser());
        }
        if (args.where.id === USER_ID) {
          return Promise.resolve({
            id: USER_ID,
            phone: '09120000002',
          });
        }
        return Promise.resolve(null);
      },
    );

    await expect(
      ctx.facade.verifyPhoneOtp(PHONE, ctx.OTP_CODE),
    ).rejects.toMatchObject({ code: 'OTP_INVALID' });
    expect(ctx.prisma.user.updateMany).toHaveBeenCalledTimes(1);
    const stampArg = ctx.prisma.user.updateMany.mock.calls[0]?.[0];
    expect(stampArg?.where).toEqual({
      id: USER_ID,
      phone: PHONE,
      phoneVerifiedAt: null,
    });
    expect(stampArg?.data.phoneVerifiedAt).toBeInstanceOf(Date);
    expect(ctx.getStoredPhoneVerifiedAt()).toBeNull();
    expect(ctx.tokens.issueTokens).not.toHaveBeenCalled();
    expect(ctx.profiles.getProfile).not.toHaveBeenCalled();
  });

  it('consumes/invalidates the token and answers SMS_SEND_FAILED when the SMS send fails', async () => {
    const ctx = setup(null);
    ctx.prisma.user.findUnique.mockResolvedValue(activePhoneUser());
    ctx.smsSender.failWith = new Error('provider down');

    await expect(ctx.facade.requestPhoneOtp(PHONE)).rejects.toMatchObject({
      code: 'SMS_SEND_FAILED',
    });
    expect(ctx.phoneOtpTokens.invalidate).toHaveBeenCalledWith('phone-token-1');
    // The invalidated token can no longer verify.
    await expect(
      ctx.facade.verifyPhoneOtp(PHONE, ctx.OTP_CODE),
    ).rejects.toMatchObject({ code: 'OTP_INVALID' });
  });

  it('answers TOO_MANY_ATTEMPTS on a resend inside the cooldown', async () => {
    const ctx = setup(null);
    ctx.prisma.user.findUnique.mockResolvedValue(activePhoneUser());
    await ctx.facade.requestPhoneOtp(PHONE);

    await expect(ctx.facade.requestPhoneOtp(PHONE)).rejects.toMatchObject({
      code: 'TOO_MANY_ATTEMPTS',
    });
    expect(ctx.smsSender.sent).toHaveLength(1);
  });
});
