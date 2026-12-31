export const SMS_SENDER = Symbol('SMS_SENDER');

export type SmsSendResult = {
  providerMessageId: string;
};

export interface SmsSender {
  sendOtp(phoneNational: string, code: string): Promise<SmsSendResult>;
  isConfigured(): boolean;
}
