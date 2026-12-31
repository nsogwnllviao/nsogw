import { Logger } from '@nestjs/common';
import { FakeSmsSender } from './fake-sms-sender';

describe('FakeSmsSender', () => {
  afterEach(() => jest.restoreAllMocks());

  it('is configured and returns a fake provider id', async () => {
    const sender = new FakeSmsSender();
    expect(sender.isConfigured()).toBe(true);
    const result = await sender.sendOtp('09120000001', '042069');
    expect(result.providerMessageId).toMatch(/^fake-/);
  });

  it('logs only the masked phone suffix — never the full phone or the code', async () => {
    const log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);

    await new FakeSmsSender().sendOtp('09120000001', '042069');

    const logged = JSON.stringify(log.mock.calls);
    expect(logged).toContain('"provider":"fake"');
    expect(logged).toContain('***0001');
    expect(logged).not.toContain('09120000001');
    expect(logged).not.toContain('042069');
  });
});
