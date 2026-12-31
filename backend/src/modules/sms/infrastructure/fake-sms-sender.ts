import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { SmsSender, SmsSendResult } from '../domain/sms-sender';

/**
 * Local-dev driver (label `fake`): never sends anything. Logs only the last
 * four digits of the recipient — NEVER the full phone number and NEVER the
 * OTP code.
 */
export class FakeSmsSender implements SmsSender {
  private readonly logger = new Logger(FakeSmsSender.name);

  isConfigured(): boolean {
    return true;
  }

  sendOtp(phoneNational: string, code: string): Promise<SmsSendResult> {
    void code;
    const phoneSuffix = phoneNational.slice(-4);
    this.logger.log({
      event: 'sms.send',
      provider: 'fake',
      outcome: 'success',
      phoneSuffix: `***${phoneSuffix}`,
    });
    return Promise.resolve({ providerMessageId: `fake-${randomUUID()}` });
  }
}
