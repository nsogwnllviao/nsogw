import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { SMS_SENDER, type SmsSender } from './domain/sms-sender';
import { FakeSmsSender } from './infrastructure/fake-sms-sender';
import { MelipayamakSmsSender } from './infrastructure/melipayamak-sms-sender';
import { NotConfiguredSmsSender } from './infrastructure/not-configured-sms-sender';
import { SmsModule } from './sms.module';
import { InMemorySmsSender } from './testing/in-memory-sms-sender';

async function resolveSender(
  nodeEnv: string,
  sms: Record<string, unknown>,
): Promise<SmsSender> {
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        ignoreEnvVars: true,
        load: [() => ({ app: { nodeEnv, sms } })],
      }),
      SmsModule,
    ],
  }).compile();
  return moduleRef.get<SmsSender>(SMS_SENDER);
}

const melipayamakConfig = {
  provider: 'melipayamak',
  melipayamak: {
    username: 'panel-user',
    apiKey: 'api-key',
    patternCode: '123456',
    baseUrl: 'https://rest.payamak-panel.com',
  },
  timeoutMs: 10_000,
};

describe('SmsModule driver selection (WS2)', () => {
  it('uses InMemorySmsSender in test env', async () => {
    const sender = await resolveSender('test', melipayamakConfig);
    expect(sender).toBeInstanceOf(InMemorySmsSender);
  });

  it('uses FakeSmsSender in development when provider=fake', async () => {
    const sender = await resolveSender('development', { provider: 'fake' });
    expect(sender).toBeInstanceOf(FakeSmsSender);
    expect(sender.isConfigured()).toBe(true);
  });

  it('uses FakeSmsSender in development when provider is unset', async () => {
    const sender = await resolveSender('development', { provider: '' });
    expect(sender).toBeInstanceOf(FakeSmsSender);
  });

  it('uses MelipayamakSmsSender when provider=melipayamak and credentials are complete', async () => {
    const sender = await resolveSender('production', melipayamakConfig);
    expect(sender).toBeInstanceOf(MelipayamakSmsSender);
    expect(sender.isConfigured()).toBe(true);
  });

  it('falls back to NotConfigured in production when melipayamak credentials are missing', async () => {
    const sender = await resolveSender('production', {
      provider: 'melipayamak',
      melipayamak: { username: '', apiKey: '', patternCode: '', baseUrl: '' },
      timeoutMs: 10_000,
    });
    expect(sender).toBeInstanceOf(NotConfiguredSmsSender);
    expect(sender.isConfigured()).toBe(false);
  });

  it('uses NotConfigured in production when provider is unset (hybrid rule)', async () => {
    const sender = await resolveSender('production', { provider: '' });
    expect(sender).toBeInstanceOf(NotConfiguredSmsSender);
  });

  it('never selects the fake driver in production', async () => {
    const sender = await resolveSender('production', { provider: 'fake' });
    expect(sender).toBeInstanceOf(NotConfiguredSmsSender);
  });
});
