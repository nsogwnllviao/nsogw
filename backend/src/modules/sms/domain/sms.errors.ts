/**
 * Internal SMS failure kinds. The identity layer maps every send failure to
 * the generic SMS_SEND_FAILED response; these kinds (and the provider code)
 * exist only for operators/logs and must never surface phone numbers, codes,
 * or credentials.
 */
export type SmsSendErrorKind =
  'auth' | 'ip' | 'template' | 'credit' | 'limits' | 'unavailable';

export class SmsNotConfiguredError extends Error {
  constructor(message = 'SMS provider is not configured') {
    super(message);
    this.name = 'SmsNotConfiguredError';
  }
}

export class SmsSendError extends Error {
  constructor(
    readonly kind: SmsSendErrorKind,
    readonly providerCode: string | null,
    readonly retStatus: number | null,
    options?: { cause?: unknown },
  ) {
    super(`SMS send failed (${kind})`);
    this.name = 'SmsSendError';
    if (options?.cause !== undefined) {
      this.cause = options.cause;
    }
  }
}
