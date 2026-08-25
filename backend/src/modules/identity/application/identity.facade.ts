import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/auth';
import { PrismaService } from '../../../prisma/prisma.service';
import { ProfileFacade } from '../../profile/application/profile.facade';
import type { UserProfileView } from '../../profile/domain/profile.types';
import { IdentityDomainError } from '../domain/identity.errors';
import { hashPassword, verifyPassword } from '../domain/password';
import type { IssuedTokens } from '../infrastructure/token.service';
import { TokenService } from '../infrastructure/token.service';

export type AuthResult = IssuedTokens & {
  user: UserProfileView;
};

export type RegisterCommand = {
  email: string;
  password: string;
  fullName: string;
  role: 'student' | 'parent' | 'teacher' | 'school_admin';
};

export type LoginCommand = {
  email: string;
  password: string;
};

@Injectable()
export class IdentityFacade {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly profiles: ProfileFacade,
  ) {}

  async register(command: RegisterCommand): Promise<AuthResult> {
    const email = normalizeEmail(command.email);
    assertEmail(email);

    const fullName = command.fullName.trim();
    if (fullName.length < 2) {
      throw new IdentityDomainError('VALIDATION', 'Full name is required');
    }

    const allowedRoles = new Set([
      'student',
      'parent',
      'teacher',
      'school_admin',
    ]);
    if (!allowedRoles.has(command.role)) {
      throw new IdentityDomainError('VALIDATION', 'Invalid role');
    }

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new IdentityDomainError(
        'EMAIL_TAKEN',
        'Email is already registered',
      );
    }

    const passwordHash = await hashPassword(command.password);

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        fullName,
        role: command.role,
        status: 'active',
        student:
          command.role === 'student' ? { create: { subjects: [] } } : undefined,
        parent: command.role === 'parent' ? { create: {} } : undefined,
      },
      select: { id: true, role: true, email: true },
    });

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
      select: { id: true },
    });

    if (!user) {
      throw new IdentityDomainError(
        'NOT_FOUND',
        'No account found for this email',
      );
    }

    // MVP: no email delivery yet — accept the request so the UI can show success.
    return { ok: true };
  }

  async getProfileForAuthUser(authUser: AuthUser): Promise<UserProfileView> {
    return this.profiles.getProfile(authUser);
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

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function assertEmail(email: string): void {
  if (!email.includes('@') || email.length < 5) {
    throw new IdentityDomainError('VALIDATION', 'Enter a valid email');
  }
}
