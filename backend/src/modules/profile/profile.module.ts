import { Module } from '@nestjs/common';
import { AuthGuard } from '../../common/auth';
import { GetMyChildrenUseCase } from './application/get-my-children.use-case';
import { GetMyProfileUseCase } from './application/get-my-profile.use-case';
import { ProfileFacade } from './application/profile.facade';
import { UpdateMyProfileUseCase } from './application/update-my-profile.use-case';
import { PROFILE_REPOSITORY } from './infrastructure/persistence/profile.repository';
import { PrismaProfileRepository } from './infrastructure/persistence/prisma-profile.repository';
import { ProfileController } from './profile.controller';

@Module({
  controllers: [ProfileController],
  providers: [
    AuthGuard,
    {
      provide: PROFILE_REPOSITORY,
      useClass: PrismaProfileRepository,
    },
    GetMyProfileUseCase,
    UpdateMyProfileUseCase,
    GetMyChildrenUseCase,
    ProfileFacade,
  ],
  exports: [ProfileFacade],
})
export class ProfileModule {}
