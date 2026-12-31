import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SMS_SENDER, type SmsSender } from './domain/sms-sender';
import { FakeSmsSender } from './infrastructure/fake-sms-sender';
import {
  MelipayamakSmsSender,
  DEFAULT_MELIPAYAMAK_BASE_URL,
  DEFAULT_SMS_TIMEOUT_MS,
} from './infrastructure/melipayamak-sms-sender';
import { NotConfiguredSmsSender } from './infrastructure/not-configured-sms-sender';
import { InMemorySmsSender } from './testing/in-memory-sms-sender';

/**
 * Mirrors MailModule's factory (WS2). Hybrid production rules live in
 * env.validation.ts; this factory is the defensive second line:
 * test -> in-memory; melipayamak with full credentials -> Melipayamak;
 * fake outside production -> Fake; anything else (incl. unset in
 * production, or melipayamak without credentials) -> NotConfigured so the
 * app still boots and only the OTP endpoints answer 503.
 */
@Module({
  providers: [
    {
      provide: SMS_SENDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService): SmsSender => {
        const nodeEnv = config.get<string>('app.nodeEnv') ?? 'development';
        if (nodeEnv === 'test') {
          return new InMemorySmsSender();
        }

        const provider = config.get<string>('app.sms.provider') ?? '';
        const melipayamak = {
          username: config.get<string>('app.sms.melipayamak.username') ?? '',
          apiKey: config.get<string>('app.sms.melipayamak.apiKey') ?? '',
          patternCode:
            config.get<string>('app.sms.melipayamak.patternCode') ?? '',
          baseUrl:
            config.get<string>('app.sms.melipayamak.baseUrl') ||
            DEFAULT_MELIPAYAMAK_BASE_URL,
          timeoutMs:
            config.get<number>('app.sms.timeoutMs') ?? DEFAULT_SMS_TIMEOUT_MS,
        };

        if (provider === 'melipayamak') {
          const sender = new MelipayamakSmsSender(melipayamak);
          return sender.isConfigured() ? sender : new NotConfiguredSmsSender();
        }

        if (provider === 'fake') {
          return nodeEnv === 'production'
            ? new NotConfiguredSmsSender()
            : new FakeSmsSender();
        }

        // Unset/unknown provider: fake locally, NotConfigured in production.
        return nodeEnv === 'production'
          ? new NotConfiguredSmsSender()
          : new FakeSmsSender();
      },
    },
  ],
  exports: [SMS_SENDER],
})
export class SmsModule {}
