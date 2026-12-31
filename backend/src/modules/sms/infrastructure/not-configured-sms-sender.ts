import { SmsNotConfiguredError } from '../domain/sms.errors';
import type { SmsSender, SmsSendResult } from '../domain/sms-sender';

/**
 * Fallback driver for production boots without SMS_PROVIDER (WS2 hybrid
 * rule): the app runs normally, phone OTP endpoints answer 503.
 */
export class NotConfiguredSmsSender implements SmsSender {
  isConfigured(): boolean {
    return false;
  }

  sendOtp(phoneNational: string, code: string): Promise<SmsSendResult> {
    void phoneNational;
    void code;
    return Promise.reject(new SmsNotConfiguredError());
  }
}
