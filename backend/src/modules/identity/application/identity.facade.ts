import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthUser } from '../../../common/auth';
import { isUniqueViolationOn } from '../../../common/prisma/unique-violation';
import { PrismaService } from '../../../prisma/prisma.service';
import { MAILER, type Mailer } from '../../mail/domain/mailer';
import {
  buildPasswordResetEmail,
  buildVerifyEmail,
} from '../../mail/domain/templates';
import { ProfileFacade } from '../../profile/application/profile.facade';
import type { UserProfileView } from '../../profile/domain/profile.types';
import {
  EMAIL_VERIFY_TTL_MS,
  PASSWORD_RESET_TTL_MS,
  joinAppUrl,
} from '../domain/email-token';
import { IdentityDomainError } from '../domain/identity.errors';
import { assertRegisterLegalConsent } from '../domain/legal-consent';
import { hashPassword, verifyPassword } from '../domain/password';
import { SMS_SENDER, type SmsSender } from '../../sms/domain/sms-sender';
import { SmsNotConfiguredError } from '../../sms/domain/sms.errors';
import {
  isValidIranianMobile,
  isValidPhoneOtpCode,
  normalizeDigits,
  normalizePhoneNumber,
  phoneOtpCodeMatchesHash,
  PHONE_OTP_TTL_MS,
} from '../domain/phone-otp';
import { EmailTokenService } from '../infrastructure/email-token.service';
import {
  PHONE_OTP_ATTEMPT_STORE,
  type PhoneOtpAttemptStore,
} from '../infrastructure/phone-otp-attempt-store';
import { PhoneOtpTokenService } from '../infrastructure/phone-otp-token.service';
import type { IssuedTokens } from '../infrastructure/token.service';
import { TokenService } from '../infrastructure/token.service';

export type AuthResult = IssuedTokens & {
  user: UserProfileView;
};

export type RegisterCommand = {
  email: string;
  password: string;
  fullName: string;
  role: 'student';
  acceptedTerms: boolean;
  parentalConsent?: boolean;
};

export type LoginCommand = {
  email: string;
  password: string;
};

@Injectable()
export class IdentityFacade {
  private readonly logger = new Logger(IdentityFacade.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly profiles: ProfileFacade,
    @Inject(MAILER) private readonly mailer: Mailer,
    private readonly emailTokens: EmailTokenService,
    private readonly config: ConfigService,
    @Inject(SMS_SENDER) private readonly smsSender: SmsSender,
    private readonly phoneOtpTokens: PhoneOtpTokenService,
    @Inject(PHONE_OTP_ATTEMPT_STORE)
    private readonly phoneOtpAttempts: PhoneOtpAttemptStore,
  ) {}

  async register(command: RegisterCommand): Promise<AuthResult> {
    const email = normalizeEmail(command.email);
    assertEmail(email);

    const fullName = command.fullName.trim();
    if (fullName.length < 2) {
      throw new IdentityDomainError('VALIDATION', 'Full name is required');
    }

    const allowedRoles = new Set(['student']);
    if (!allowedRoles.has(command.role)) {
      throw new IdentityDomainError('VALIDATION', 'Invalid role');
    }

    assertRegisterLegalConsent({
      role: command.role,
      acceptedTerms: command.acceptedTerms,
      parentalConsent: command.parentalConsent,
    });

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new IdentityDomainError(
        'EMAIL_TAKEN',
        'Email is already registered',
      );
    }

    const passwordHash = await hashPassword(command.password);

    let user: {
      id: string;
      role: string;
      email: string | null;
      fullName: string | null;
    };
    try {
      user = await this.prisma.user.create({
        data: {
          email,
          passwordHash,
          fullName,
          role: command.role,
          status: 'active',
          termsAcceptedAt: new Date(),
          parentalConsentAt: new Date(),
          student: { create: { subjects: [] } },
        },
        select: { id: true, role: true, email: true, fullName: true },
      });
    } catch (error) {
      // A concurrent registration can pass the check above and lose the
      // insert race on users_email_key. Surface it exactly like the
      // sequential duplicate-email path instead of a raw Prisma error.
      if (isUniqueViolationOn(error, 'email')) {
        throw new IdentityDomainError(
          'EMAIL_TAKEN',
          'Email is already registered',
        );
      }
      throw error;
    }

    await this.dispatchVerificationEmail(user);
    return this.issueForUser(user);
  }

  async login(command: LoginCommand): Promise<AuthResult> {
    const email = normalizeEmail(command.email);
    assertEmail(email);

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        role: true,
        email: true,
        passwordHash: true,
        status: true,
      },
    });

    const valid =
      user && (await verifyPassword(command.password, user.passwordHash));
    if (!user || !valid) {
      throw new IdentityDomainError(
        'INVALID_CREDENTIALS',
        'Invalid email or password',
      );
    }

    if (user.status === 'suspended' || user.status === 'inactive') {
      throw new IdentityDomainError(
        'INACTIVE_ACCOUNT',
        'This account is not active',
      );
    }

    return this.issueForUser(user);
  }

  async refresh(refreshToken: string): Promise<AuthResult> {
    const payload = await this.tokens.verifyRefreshToken(refreshToken);
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, role: true, email: true, status: true },
    });

    if (!user || user.status === 'suspended' || user.status === 'inactive') {
      await this.tokens.revokeFamily(payload.fam);
      throw new IdentityDomainError(
        'UNAUTHORIZED',
        'Invalid or inactive session',
      );
    }

    const tokens = await this.tokens.rotateRefreshToken(refreshToken, user);
    const profile = await this.profiles.getProfile({
      id: user.id,
      role: user.role,
      email: user.email,
      status: 'active',
    });
    return { ...tokens, user: profile };
  }

  async logout(refreshToken?: string): Promise<{ ok: true }> {
    if (refreshToken) await this.tokens.revokeRefreshToken(refreshToken);
    return { ok: true };
  }

  async requestPasswordReset(email: string): Promise<{ ok: true }> {
    const normalized = normalizeEmail(email);
    assertEmail(normalized);

    const user = await this.prisma.user.findUnique({
      where: { email: normalized },
      select: {
        id: true,
        email: true,
        fullName: true,
        emailVerifiedAt: true,
      },
    });

    if (user?.email && user.emailVerifiedAt) {
      const issued = await this.emailTokens.issue(
        user.id,
        'password_reset',
        PASSWORD_RESET_TTL_MS,
      );
      const message = buildPasswordResetEmail({
        fullName: user.fullName,
        link: this.appLink('/reset-password', issued.token),
        expiresLabel: '۶۰ دقیقه',
      });
      await this.safeSend({ to: user.email, ...message });
    }

    return { ok: true };
  }

  async confirmPasswordReset(
    token: string,
    password: string,
  ): Promise<{ ok: true }> {
    const consumed = await this.emailTokens.consume(token, 'password_reset');
    if (!consumed) {
      throw new IdentityDomainError(
        'TOKEN_INVALID',
        'This reset link is invalid or has expired',
      );
    }

    const passwordHash = await hashPassword(password);
    await this.prisma.user.update({
      where: { id: consumed.userId },
      data: { passwordHash },
    });
    await this.tokens.revokeAllForUser(consumed.userId);
    return { ok: true };
  }

  async verifyEmail(token: string): Promise<{ ok: true }> {
    const consumed = await this.emailTokens.consume(token, 'email_verify');
    if (!consumed) {
      throw new IdentityDomainError(
        'TOKEN_INVALID',
        'This verification link is invalid or has expired',
      );
    }

    await this.prisma.user.update({
      where: { id: consumed.userId },
      data: { emailVerifiedAt: new Date() },
    });
    return { ok: true };
  }

  async resendVerification(authUser: AuthUser): Promise<{ ok: true }> {
    const user = await this.prisma.user.findUnique({
      where: { id: authUser.id },
      select: {
        id: true,
        email: true,
        fullName: true,
        emailVerifiedAt: true,
      },
    });
    if (!user?.email) {
      throw new IdentityDomainError('VALIDATION', 'No email on this account');
    }
    if (user.emailVerifiedAt) {
      return { ok: true };
    }
    await this.dispatchVerificationEmail(user);
    return { ok: true };
  }

  /**
   * Phone OTP login (WS2), existing accounts only. Enumeration-safe: an
   * unknown or suspended/inactive number gets the same { ok: true } as a
   * real send, with no token issued and no SMS sent (mirrors password
   * reset). The configured check runs before reservation/lookup so a missing
   * SMS provider answers 503 without leaking account existence either way.
   * Every well-formed phone reserves issue quota before the account lookup so
   * cooldown/hourly 429s are identical whether or not the account exists.
   * A failed SMS send still leaves the reservation consumed (prevents SMS
   * pumping through failures; the client waits out the cooldown).
   * `notifySms` is ignored here — the user initiated this login SMS.
   */
  async requestPhoneOtp(phoneRaw: string): Promise<{ ok: true }> {
    const phone = normalizePhoneNumber(phoneRaw);
    if (!isValidIranianMobile(phone)) {
      throw new IdentityDomainError('VALIDATION', 'Enter a valid phone number');
    }

    if (!this.smsSender.isConfigured()) {
      throw new IdentityDomainError(
        'SMS_NOT_CONFIGURED',
        'Phone login is not available right now',
      );
    }

    const reservation = await this.phoneOtpAttempts.reserveIssue(phone);
    if (!reservation.allowed) {
      throw new IdentityDomainError(
        'TOO_MANY_ATTEMPTS',
        'Too many phone login attempts; try again later',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { phone },
      select: { id: true, role: true, email: true, status: true },
    });

    if (!user || user.status === 'suspended' || user.status === 'inactive') {
      return { ok: true };
    }

    const issued = await this.phoneOtpTokens.issue(
      user.id,
      phone,
      PHONE_OTP_TTL_MS,
    );
    try {
      await this.smsSender.sendOtp(phone, issued.code);
    } catch (error) {
      await this.phoneOtpTokens.invalidate(issued.tokenId);
      if (error instanceof SmsNotConfiguredError) {
        throw new IdentityDomainError(
          'SMS_NOT_CONFIGURED',
          'Phone login is not available right now',
        );
      }
      // Provider kind/code stay server-side; the client sees one generic code.
      throw new IdentityDomainError(
        'SMS_SEND_FAILED',
        'Could not send the login code; try again later',
      );
    }

    return { ok: true };
  }

  /**
   * Verifies a phone OTP and issues exactly the login token response.
   * Every failure (no user, no active token, wrong code, lost consume race,
   * phone changed before stamping) is counted in the atomic attempt store and
   * answers the identical generic OTP_INVALID. The 5th failed verify still
   * answers OTP_INVALID but engages the 15-minute lock; further verifies
   * answer TOO_MANY_ATTEMPTS before any account lookup. The fast-path lock
   * pre-check is backed by recordFailure's atomic lock check, so a concurrent
   * lock cannot be bypassed or double-counted.
   */
  async verifyPhoneOtp(phoneRaw: string, codeRaw: string): Promise<AuthResult> {
    const phone = normalizePhoneNumber(phoneRaw);
    if (!isValidIranianMobile(phone)) {
      throw new IdentityDomainError('VALIDATION', 'Enter a valid phone number');
    }
    const code = normalizeDigits(codeRaw.trim());
    if (!isValidPhoneOtpCode(code)) {
      throw new IdentityDomainError('VALIDATION', 'Enter the 6-digit code');
    }

    if (!this.smsSender.isConfigured()) {
      throw new IdentityDomainError(
        'SMS_NOT_CONFIGURED',
        'Phone login is not available right now',
      );
    }

    if (await this.phoneOtpAttempts.isLocked(phone)) {
      throw new IdentityDomainError(
        'TOO_MANY_ATTEMPTS',
        'Too many phone login attempts; try again later',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { phone },
      select: { id: true, role: true, email: true, status: true },
    });
    if (!user) {
      throw await this.failedPhoneVerifyError(phone);
    }

    const token = await this.phoneOtpTokens.findLatestActive(user.id, phone);
    if (!token) {
      throw await this.failedPhoneVerifyError(phone);
    }

    if (!phoneOtpCodeMatchesHash(phone, code, token.codeHash)) {
      throw await this.failedPhoneVerifyError(phone);
    }

    // Correct code on a suspended/inactive account is a hard 403, checked
    // before consuming so the code is not burned by the rejection.
    if (user.status === 'suspended' || user.status === 'inactive') {
      throw new IdentityDomainError(
        'INACTIVE_ACCOUNT',
        'This account is not active',
      );
    }

    const consumed = await this.phoneOtpTokens.consume(token.id);
    if (!consumed) {
      throw await this.failedPhoneVerifyError(phone);
    }

    // First successful phone login stamps phoneVerifiedAt; later logins
    // never overwrite the original timestamp (updateMany where null). The
    // phone snapshot guard ensures a number changed between token selection
    // and this write is never verified on the new number.
    const stamped = await this.prisma.user.updateMany({
      where: { id: user.id, phone, phoneVerifiedAt: null },
      data: { phoneVerifiedAt: new Date() },
    });
    if (stamped.count === 0) {
      const current = await this.prisma.user.findUnique({
        where: { id: user.id },
        select: { phone: true },
      });
      if (!current || current.phone !== phone) {
        throw await this.failedPhoneVerifyError(phone);
      }
      // Phone unchanged: the first-verify stamp already exists; proceed.
    }
    await this.phoneOtpAttempts.reset(phone);

    return this.issueForUser(user);
  }

  async getProfileForAuthUser(authUser: AuthUser): Promise<UserProfileView> {
    return this.profiles.getProfile(authUser);
  }

  private async dispatchVerificationEmail(user: {
    id: string;
    email: string | null;
    fullName?: string | null;
  }): Promise<void> {
    if (!user.email) return;
    const issued = await this.emailTokens.issue(
      user.id,
      'email_verify',
      EMAIL_VERIFY_TTL_MS,
    );
    const message = buildVerifyEmail({
      fullName: user.fullName ?? null,
      link: this.appLink('/verify-email', issued.token),
      expiresLabel: '۲۴ ساعت',
    });
    await this.safeSend({ to: user.email, ...message });
  }

  private appLink(path: string, token: string): string {
    const base =
      this.config.get<string>('app.billing.appPublicUrl') ??
      'http://localhost:3000';
    return joinAppUrl(base, path, token);
  }

  private async safeSend(message: {
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<void> {
    try {
      await this.mailer.send(message);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Failed to send transactional email: ${redactEmailAddresses(detail)}`,
      );
    }
  }

  private async failedPhoneVerifyError(
    phone: string,
  ): Promise<IdentityDomainError> {
    const failure = await this.phoneOtpAttempts.recordFailure(phone);
    if (failure.alreadyLocked) {
      return new IdentityDomainError(
        'TOO_MANY_ATTEMPTS',
        'Too many phone login attempts; try again later',
      );
    }
    return new IdentityDomainError('OTP_INVALID', 'Invalid or expired code');
  }

  private async issueForUser(user: {
    id: string;
    role: string;
    email: string | null;
  }): Promise<AuthResult> {
    const tokens = await this.tokens.issueTokens(user);
    const profile = await this.profiles.getProfile({
      id: user.id,
      role: user.role as AuthUser['role'],
      email: user.email,
      status: 'active',
    });
    return { ...tokens, user: profile };
  }
}

/**
 * SMTP/provider errors can echo the recipient back (`550 <user@x> rejected`).
 * Mask anything address-shaped; keep the provider code and text for debugging.
 */
function redactEmailAddresses(text: string): string {
  return text.replace(
    /[^\s<>()[\]@,;:"]+@[^\s<>()[\]@,;:"]+/g,
    '[email redacted]',
  );
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function assertEmail(email: string): void {
  if (!email.includes('@') || email.length < 5) {
    throw new IdentityDomainError('VALIDATION', 'Enter a valid email');
  }
}
