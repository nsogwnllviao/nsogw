export type EntitlementStatus = 'free' | 'active' | 'expired';

export type BillingEntitlement = {
  beneficiaryUserId: string;
  planCode: string;
  status: EntitlementStatus;
  startsAt: Date | null;
  endsAt: Date | null;
  dailyQuestionLimit: number;
  provider: string | null;
};

export type CheckoutCommand = {
  planCode: string;
  studentId?: string;
};

export type CheckoutResult = {
  paymentId: string;
  authority: string;
  paymentUrl: string;
  amountToman: number;
  planCode: string;
  provider: string;
};

export type CompletePaymentInput = {
  authority: string;
  status?: string;
};

export type CompletePaymentResult = {
  alreadyProcessed: boolean;
  status: 'paid' | 'failed';
  paymentId: string;
  planCode: string;
  subscription: BillingEntitlement | null;
};
