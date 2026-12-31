import { Logger } from '@nestjs/common';
import {
  SmsNotConfiguredError,
  SmsSendError,
  type SmsSendErrorKind,
} from '../domain/sms.errors';
import type { SmsSender, SmsSendResult } from '../domain/sms-sender';

export const DEFAULT_MELIPAYAMAK_BASE_URL = 'https://rest.payamak-panel.com';
export const DEFAULT_SMS_TIMEOUT_MS = 10_000;

export type MelipayamakSmsOptions = {
  username: string;
  /** Panel API key (sent as the `password` form field) — NOT the panel password. */
  apiKey: string;
  patternCode: string;
  baseUrl?: string;
  timeoutMs?: number;
};

type MelipayamakResponse = {
  Value?: unknown;
  RetStatus?: unknown;
  StrRetStatus?: unknown;
};

/**
 * Maps documented Melipayamak `Value` error codes (docs.melipayamak.com,
 * BaseServiceNumber) to internal kinds. Unknown codes are `unavailable`.
 * 0/10/12/-1/-110/-112 account & API-access problems -> auth;
 * -108/-109/-111 IP allow-list problems -> ip;
 * -4/-5/-10/5/7/14/15/17 pattern/template problems -> template;
 * 2 insufficient credit -> credit; 3/4/19/-2 send caps -> limits.
 */
export function mapMelipayamakValueCode(
  providerCode: string | null,
): SmsSendErrorKind {
  switch (providerCode) {
    case '0':
    case '10':
    case '12':
    case '-1':
    case '-110':
    case '-112':
      return 'auth';
    case '-108':
    case '-109':
    case '-111':
      return 'ip';
    case '-4':
    case '-5':
    case '-10':
    case '5':
    case '7':
    case '14':
    case '15':
    case '17':
      return 'template';
    case '2':
      return 'credit';
    case '3':
    case '4':
    case '19':
    case '-2':
      return 'limits';
    default:
      return 'unavailable';
  }
}

/**
 * Melipayamak pattern driver (WS2). One POST per OTP, no retries: the
 * provider has no idempotency key, so a retry could charge twice.
 * Logs ONLY the `sms.send` event shape below — never the phone number, the
 * code, the API key, the request body, or headers.
 */
export class MelipayamakSmsSender implements SmsSender {
  private readonly logger = new Logger(MelipayamakSmsSender.name);
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(private readonly options: MelipayamakSmsOptions) {
    const baseUrl = options.baseUrl?.trim() ?? '';
    this.baseUrl = (
      baseUrl.length > 0 ? baseUrl : DEFAULT_MELIPAYAMAK_BASE_URL
    ).replace(/\/+$/, '');
    this.timeoutMs =
      options.timeoutMs && options.timeoutMs > 0
        ? options.timeoutMs
        : DEFAULT_SMS_TIMEOUT_MS;
  }

  isConfigured(): boolean {
    return (
      this.options.username.trim().length > 0 &&
      this.options.apiKey.trim().length > 0 &&
      this.options.patternCode.trim().length > 0
    );
  }

  async sendOtp(phoneNational: string, code: string): Promise<SmsSendResult> {
    const startedAt = Date.now();
    let providerCode: string | null = null;
    let retStatus: number | null = null;

    const log = (outcome: string) => {
      this.logger.log({
        event: 'sms.send',
        provider: 'melipayamak',
        providerCode,
        retStatus,
        outcome,
        durationMs: Date.now() - startedAt,
      });
    };

    try {
      if (!this.isConfigured()) {
        log('not_configured');
        throw new SmsNotConfiguredError(
          'Melipayamak SMS provider is not configured',
        );
      }

      const body = new URLSearchParams({
        username: this.options.username,
        password: this.options.apiKey,
        text: code,
        to: phoneNational,
        bodyId: this.options.patternCode,
      });

      const response = await fetch(
        `${this.baseUrl}/api/SendSMS/BaseServiceNumber`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          },
          body: body.toString(),
          signal: AbortSignal.timeout(this.timeoutMs),
        },
      );

      const raw = await response.text();
      let parsed: MelipayamakResponse;
      try {
        parsed = JSON.parse(raw) as MelipayamakResponse;
      } catch (error) {
        providerCode = `http_${response.status}`;
        log('unavailable');
        throw new SmsSendError('unavailable', providerCode, retStatus, {
          cause: error,
        });
      }

      retStatus =
        typeof parsed.RetStatus === 'number'
          ? parsed.RetStatus
          : typeof parsed.RetStatus === 'string' &&
              /^-?\d+$/.test(parsed.RetStatus)
            ? Number(parsed.RetStatus)
            : null;
      providerCode =
        typeof parsed.Value === 'string' || typeof parsed.Value === 'number'
          ? String(parsed.Value)
          : null;

      if (retStatus === 1) {
        log('success');
        return { providerMessageId: providerCode ?? '' };
      }

      const kind = mapMelipayamakValueCode(providerCode);
      log(kind);
      throw new SmsSendError(kind, providerCode, retStatus);
    } catch (error) {
      if (
        error instanceof SmsSendError ||
        error instanceof SmsNotConfiguredError
      ) {
        throw error;
      }
      // fetch timeouts reject with a DOMException (not an Error instance).
      const errorName =
        error != null && typeof error === 'object' && 'name' in error
          ? String((error as { name: unknown }).name)
          : '';
      const timedOut =
        errorName === 'TimeoutError' || errorName === 'AbortError';
      providerCode = timedOut ? 'timeout' : 'network';
      log('unavailable');
      throw new SmsSendError('unavailable', providerCode, retStatus, {
        cause: error,
      });
    }
  }
}
