import { IdentityFacade } from './identity.facade';
import { IdentityDomainError } from '../domain/identity.errors';
import type { PrismaService } from '../../../prisma/prisma.service';
import type { ProfileFacade } from '../../profile/application/profile.facade';
import type { TokenService } from '../infrastructure/token.service';
import type { UserProfileView } from '../../profile/domain/profile.types';

const USER_ID = '11111111-1111-1111-1111-111111111111';

const profile: UserProfileView = {
  id: USER_ID,
  email: 'student@novis.app',
  phone: null,
  fullName: 'Test Student',
  role: 'student',
  locale: 'fa',
  status: 'active',
  notifications: { email: true, sms: true, push: true },
  createdAt: new Date('2026-08-16T00:00:00.000Z'),
  updatedAt: new Date('2026-08-16T00:00:00.000Z'),
  student: {
    grade: 9,
    track: null,
    subjects: [],
    inviteCode: 'NOVIS-TEST',
    schoolName: null,
    birthYear: null,
    completed: true,
  },
  parent: null,
};

function setup(status: 'active' | 'suspended' | 'inactive' | null) {
  const prisma = {
    user: {
      findUnique: jest.fn().mockResolvedValue(
        status
          ? {
              id: USER_ID,
              role: 'student',
              email: 'student@novis.app',
              status,
            }
          : null,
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
    issueTokens: jest.fn(),
  };

  const profiles = {
    getProfile: jest.fn().mockResolvedValue(profile),
  };

  const facade = new IdentityFacade(
    prisma as unknown as PrismaService,
    tokens as unknown as TokenService,
    profiles as unknown as ProfileFacade,
  );

  return { facade, tokens, profiles, prisma };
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

    expect(tokens.rotateRefreshToken).toHaveBeenCalledWith('refresh-jwt', {
      id: USER_ID,
      role: 'student',
      email: 'student@novis.app',
      status: 'active',
    });
    expect(profiles.getProfile).toHaveBeenCalled();
    expect(result.accessToken).toBe('access');
    expect(result.user.id).toBe(USER_ID);
  });
});
