import { Inject, Injectable } from '@nestjs/common';
import { BillingDomainError } from '../domain/billing.errors';
import type {
  BillingEntitlement,
  CompletePaymentInput,
  CompletePaymentResult,
} from '../domain/billing.types';
import {
  FREE_DAILY_QUESTION_LIMIT,
  getPlan,
  tomanToRial,
} from '../domain/plans';
import {
  BILLING_REPOSITORY,
  type BillingRepository,
  type SubscriptionRecord,
} from '../infrastructure/persistence/billing.repository';
import {
  PAYMENT_GATEWAY,
  type PaymentGateway,
} from '../infrastructure/payment/payment.gateway';

@Injectable()
export class CompletePaymentUseCase {
  constructor(
    @Inject(BILLING_REPOSITORY)
    private readonly billing: BillingRepository,
    @Inject(PAYMENT_GATEWAY)
    private readonly gateway: PaymentGateway,
  ) {}

  async execute(input: CompletePaymentInput): Promise<CompletePaymentResult> {
    const authority = input.authority?.trim();
    if (!authority) {
      throw new BillingDomainError(
        'VALIDATION',
        'کد پیگیری پرداخت نامعتبر است.',
      );
    }

    const payment = await this.billing.findPaymentByAuthority(authority);
    if (!payment) {
      throw new BillingDomainError('NOT_FOUND', 'پرداخت پیدا نشد.');
    }

    const status = (input.status ?? 'OK').toUpperCase();
    if (status !== 'OK') {
      if (payment.status === 'pending') {
        await this.billing.markPaymentFailed(payment.id, {
          status,
          authority,
        });
      }
      return {
        alreadyProcessed: payment.status !== 'pending',
        status: 'failed',
        paymentId: payment.id,
        planCode: payment.planCode,
        subscription: null,
      };
    }

    if (payment.status === 'paid') {
      const live = await this.billing.findLiveSubscription(
        payment.beneficiaryUserId,
        new Date(),
      );
      return {
        alreadyProcessed: true,
        status: 'paid',
        paymentId: payment.id,
        planCode: payment.planCode,
        subscription: live
          ? toEntitlement(live, payment.beneficiaryUserId)
          : null,
      };
    }

    if (payment.status !== 'pending') {
      throw new BillingDomainError('CONFLICT', 'این پرداخت قابل تأیید نیست.');
    }

    const plan = getPlan(payment.planCode);
    if (!plan?.purchasable) {
      throw new BillingDomainError('VALIDATION', 'پلن پرداخت نامعتبر است.');
    }

    const verified = await this.gateway.verifyPayment({
      authority: payment.authority,
      amountRial: tomanToRial(payment.amountToman),
    });

    const completed = await this.billing.completePaidPayment({
      paymentId: payment.id,
      refId: verified.refId,
      rawPayload: verified.raw,
      now: new Date(),
      periodDays: plan.periodDays,
      planCode: plan.code,
      provider: payment.provider,
    });

    return {
      alreadyProcessed: completed.alreadyProcessed,
      status: 'paid',
      paymentId: payment.id,
      planCode: payment.planCode,
      subscription: toEntitlement(
        completed.subscription,
        payment.beneficiaryUserId,
      ),
    };
  }
}

function toEntitlement(
  subscription: SubscriptionRecord,
  beneficiaryUserId: string,
): BillingEntitlement {
  const plan = getPlan(subscription.planCode);
  return {
    beneficiaryUserId,
    planCode: subscription.planCode,
    status: 'active',
    startsAt: subscription.startsAt,
    endsAt: subscription.endsAt,
    dailyQuestionLimit: plan?.dailyQuestionLimit ?? FREE_DAILY_QUESTION_LIMIT,
    provider: subscription.provider,
  };
}
