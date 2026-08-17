import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '../../common/auth';
import { ProfileModule } from '../profile/profile.module';
import { BillingFacade } from './application/billing.facade';
import { CompletePaymentUseCase } from './application/complete-payment.use-case';
import { CompleteSandboxPaymentUseCase } from './application/complete-sandbox-payment.use-case';
import { GetEntitlementUseCase } from './application/get-entitlement.use-case';
import { GetQuotaEntitlementUseCase } from './application/get-quota-entitlement.use-case';
import { GetSubscriptionUseCase } from './application/get-subscription.use-case';
import { ListPlansUseCase } from './application/list-plans.use-case';
import { StartCheckoutUseCase } from './application/start-checkout.use-case';
import { BillingWebhookController } from './billing-webhook.controller';
import { BillingController } from './billing.controller';
import { BILLING_REPOSITORY } from './infrastructure/persistence/billing.repository';
import { PrismaBillingRepository } from './infrastructure/persistence/prisma-billing.repository';
import { FakePaymentGateway } from './infrastructure/payment/fake.gateway';
import { PAYMENT_GATEWAY } from './infrastructure/payment/payment.gateway';
import { ZarinpalGateway } from './infrastructure/payment/zarinpal.gateway';

@Module({
  imports: [ProfileModule],
  controllers: [BillingController, BillingWebhookController],
  providers: [
    AuthGuard,
    {
      provide: BILLING_REPOSITORY,
      useClass: PrismaBillingRepository,
    },
    {
      provide: PAYMENT_GATEWAY,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const nodeEnv = config.get<string>('app.nodeEnv') ?? 'development';
        const provider = config.get<string>('app.billing.provider') ?? 'fake';
        const merchantId = (
          config.get<string>('app.billing.zarinpal.merchantId') ?? ''
        ).trim();
        const sandbox =
          config.get<boolean>('app.billing.zarinpal.sandbox') ?? true;
        const apiPublicUrl =
          config.get<string>('app.billing.apiPublicUrl') ??
          'http://localhost:3001';
        const apiPrefix = config.get<string>('app.apiPrefix') ?? 'api/v1';

        if (
          provider === 'zarinpal' &&
          (merchantId || nodeEnv === 'production')
        ) {
          return new ZarinpalGateway(merchantId, sandbox);
        }
        return new FakePaymentGateway(apiPublicUrl, apiPrefix);
      },
    },
    ListPlansUseCase,
    StartCheckoutUseCase,
    GetEntitlementUseCase,
    GetSubscriptionUseCase,
    GetQuotaEntitlementUseCase,
    CompletePaymentUseCase,
    CompleteSandboxPaymentUseCase,
    BillingFacade,
  ],
  exports: [BillingFacade],
})
export class BillingModule {}
