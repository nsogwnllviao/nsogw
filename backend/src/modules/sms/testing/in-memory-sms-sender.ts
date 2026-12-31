import { SmsNotConfiguredError } from '../domain/sms.errors';
import type { SmsSender, SmsSendResult } from '../domain/sms-sender';

export type SentOtpMessage = {
  phoneNational: string;
  code: string;
};

/**
 * In-memory SmsSender for NODE_ENV=test (mirrors InMemoryMailer): captures
 * sends for specs and never logs the code.
 */
export class InMemorySmsSender implements SmsSender {
  readonly sent: SentOtpMessage[] = [];
  configured = true;
  failWith: Error | null = null;

  isConfigured(): boolean {
    return this.configured;
  }

  sendOtp(phoneNational: string, code: string): Promise<SmsSendResult> {
    if (!this.configured) {
      return Promise.reject(new SmsNotConfiguredError());
    }
    if (this.failWith) {
      return Promise.reject(this.failWith);
    }
    this.sent.push({ phoneNational, code });
    return Promise.resolve({
      providerMessageId: `in-memory-${this.sent.length}`,
    });
  }

  clear(): void {
    this.sent.length = 0;
  }
}
