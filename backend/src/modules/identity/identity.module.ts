import { Module } from '@nestjs/common';
import { ProfileModule } from '../profile/profile.module';
import { IdentityFacade } from './application/identity.facade';
import { RefreshTokenStore } from './infrastructure/refresh-token.store';
import { TokenService } from './infrastructure/token.service';
import { IdentityController } from './identity.controller';

@Module({
  imports: [ProfileModule],
  controllers: [IdentityController],
  providers: [RefreshTokenStore, TokenService, IdentityFacade],
  exports: [TokenService],
})
export class IdentityModule {}
