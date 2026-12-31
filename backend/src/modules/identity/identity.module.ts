import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { MailModule } from '../mail/mail.module';
import { SmsModule } from '../sms/sms.module';
import { ProfileModule } from '../profile/profile.module';
import { IdentityFacade } from './application/identity.facade';
import { EmailTokenService } from './infrastructure/email-token.service';
import { InMemoryPhoneOtpAttemptStore } from './infrastructure/in-memory-phone-otp-attempt-store';
import { PHONE_OTP_ATTEMPT_STORE } from './infrastructure/phone-otp-attempt-store';
import { PhoneOtpTokenService } from './infrastructure/phone-otp-token.service';
import { RedisPhoneOtpAttemptStore } from './infrastructure/redis-phone-otp-attempt-store';
import { PrismaRefreshTokenStore } from './infrastructure/prisma-refresh-token.store';
import { REFRESH_TOKEN_STORE } from './infrastructure/refresh-token.store';
import { TokenService } from './infrastructure/token.service';
import { IdentityController } from './identity.controller';

@Module({
  imports: [ProfileModule, MailModule, SmsModule],
  controllers: [IdentityController],
  providers: [
    {
      provide: REFRESH_TOKEN_STORE,
      useClass: PrismaRefreshTokenStore,
    },
    {
      // WS2: Redis-backed phone-OTP throttling in real envs (same REDIS_*
      // config as the profile invite store); in-memory under NODE_ENV=test.
      provide: PHONE_OTP_ATTEMPT_STORE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        if (config.get<string>('app.nodeEnv') === 'test') {
          return new InMemoryPhoneOtpAttemptStore();
        }
        const url =
          config.get<string>('app.redis.url') ?? 'redis://localhost:6379';
        const client = new Redis(url, {
          maxRetriesPerRequest: 1,
          enableOfflineQueue: false,
          connectTimeout: 2_000,
          retryStrategy: (times) => Math.min(times * 200, 2_000),
        });
        client.on('error', () => undefined);
        return new RedisPhoneOtpAttemptStore(client);
      },
    },
    TokenService,
    EmailTokenService,
    PhoneOtpTokenService,
    IdentityFacade,
  ],
  exports: [TokenService],
})
export class IdentityModule {}
