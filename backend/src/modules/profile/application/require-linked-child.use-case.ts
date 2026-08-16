import { Inject, Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/auth';
import { ProfileDomainError } from '../domain/profile.errors';
import type { ChildSummary } from '../domain/profile.types';
import {
  PROFILE_REPOSITORY,
  toChildSummary,
  type ProfileRepository,
} from '../infrastructure/persistence/profile.repository';

@Injectable()
export class RequireLinkedChildUseCase {
  constructor(
    @Inject(PROFILE_REPOSITORY)
    private readonly profiles: ProfileRepository,
  ) {}

  async execute(authUser: AuthUser, studentId: string): Promise<ChildSummary> {
    if (authUser.role !== 'parent') {
      throw new ProfileDomainError(
        'FORBIDDEN',
        'فقط ولی می‌تواند پیشرفت فرزند را ببیند.',
      );
    }

    const child = await this.profiles.findLinkedChild(authUser.id, studentId);
    if (!child) {
      throw new ProfileDomainError('NOT_FOUND', 'فرزند متصل پیدا نشد.');
    }
    return toChildSummary(child);
  }
}
