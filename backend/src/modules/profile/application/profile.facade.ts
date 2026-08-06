import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/auth';
import type { ChildSummary, UpdateProfileCommand, UserProfileView } from '../domain/profile.types';
import { GetMyChildrenUseCase } from './get-my-children.use-case';
import { GetMyProfileUseCase } from './get-my-profile.use-case';
import { UpdateMyProfileUseCase } from './update-my-profile.use-case';

/**
 * Public facade for other modules (Identity, Analytics, etc.).
 * Cross-module callers must use this — never Profile repositories.
 */
@Injectable()
export class ProfileFacade {
  constructor(
    private readonly getMyProfile: GetMyProfileUseCase,
    private readonly updateMyProfile: UpdateMyProfileUseCase,
    private readonly getMyChildren: GetMyChildrenUseCase,
  ) {}

  getProfile(authUser: AuthUser): Promise<UserProfileView> {
    return this.getMyProfile.execute(authUser);
  }

  updateProfile(
    authUser: AuthUser,
    command: UpdateProfileCommand,
  ): Promise<UserProfileView> {
    return this.updateMyProfile.execute(authUser, command);
  }

  listChildren(authUser: AuthUser): Promise<ChildSummary[]> {
    return this.getMyChildren.execute(authUser);
  }
}
