import { Module } from '@nestjs/common';
import { ProfileModule } from '../profile/profile.module';
import { IdentityFacade } from './application/identity.facade';
import { PrismaRefreshTokenStore } from './infrastructure/prisma-refresh-token.store';
import { REFRESH_TOKEN_STORE } from './infrastructure/refresh-token.store';
import { TokenService } from './infrastructure/token.service';
import { IdentityController } from './identity.controller';

@Module({
  imports: [ProfileModule],
  controllers: [IdentityController],
  providers: [
    {
      provide: REFRESH_TOKEN_STORE,
      useClass: PrismaRefreshTokenStore,
    },
    TokenService,
    IdentityFacade,
  ],
  exports: [TokenService],
})
export class IdentityModule {}
