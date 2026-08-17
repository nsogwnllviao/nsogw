import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard, CurrentUser, type AuthUser } from '../../common/auth';
import { BillingFacade } from './application/billing.facade';
import { BillingExceptionFilter } from './billing.exception-filter';
import type { BillingEntitlement } from './domain/billing.types';
import type { PlanDefinition } from './domain/plans';
import {
  CheckoutResponseDto,
  BillingQuotaResponseDto,
  PaymentCompleteResponseDto,
  PlanResponseDto,
  SubscriptionResponseDto,
} from './dto/billing-response.dto';
import { CheckoutDto, SandboxCompleteDto } from './dto/billing.dto';

@ApiTags('billing')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@UseFilters(BillingExceptionFilter)
@Controller('billing')
export class BillingController {
  constructor(private readonly billing: BillingFacade) {}

  @Get('plans')
  @ApiOperation({ summary: 'List purchasable B2C student plans' })
  @ApiOkResponse({ type: [PlanResponseDto] })
  listPlans() {
    return this.billing.listPlans().map(serializePlan);
  }

  @Post('checkout')
  @ApiOperation({ summary: 'Start checkout for a student subscription plan' })
  @ApiCreatedResponse({ type: CheckoutResponseDto })
  checkout(@CurrentUser() user: AuthUser, @Body() body: CheckoutDto) {
    return this.billing.checkout(user, body);
  }

  @Get('subscription')
  @ApiOperation({ summary: 'Get the current subscription for the beneficiary' })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiOkResponse({ type: SubscriptionResponseDto })
  async getSubscription(
    @CurrentUser() user: AuthUser,
    @Query('studentId') studentId?: string,
  ) {
    const entitlement = await this.billing.getSubscription(user, studentId);
    return serializeSubscription(entitlement);
  }

  @Get('quota')
  @ApiOperation({
    summary: 'Get the daily AI question limit from the current plan',
  })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiOkResponse({ type: BillingQuotaResponseDto })
  getQuota(
    @CurrentUser() user: AuthUser,
    @Query('studentId') studentId?: string,
  ) {
    return this.billing.getQuota(user, studentId);
  }

  @Post('sandbox/complete')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Complete a fake-gateway payment (development and test only)',
  })
  @ApiOkResponse({ type: PaymentCompleteResponseDto })
  async sandboxComplete(
    @CurrentUser() user: AuthUser,
    @Body() body: SandboxCompleteDto,
  ) {
    const result = await this.billing.completeSandbox(user, body);
    return serializeComplete(result);
  }
}

function serializePlan(plan: PlanDefinition) {
  return {
    code: plan.code,
    nameFa: plan.nameFa,
    interval: plan.interval,
    amountToman: plan.amountToman,
    periodDays: plan.periodDays,
    dailyQuestionLimit: plan.dailyQuestionLimit,
  };
}

export function serializeSubscription(entitlement: BillingEntitlement) {
  return {
    beneficiaryUserId: entitlement.beneficiaryUserId,
    planCode: entitlement.planCode,
    status: entitlement.status,
    startsAt: entitlement.startsAt?.toISOString() ?? null,
    endsAt: entitlement.endsAt?.toISOString() ?? null,
    dailyQuestionLimit: entitlement.dailyQuestionLimit,
    provider: entitlement.provider,
  };
}

export function serializeComplete(result: {
  alreadyProcessed: boolean;
  status: 'paid' | 'failed';
  paymentId: string;
  planCode: string;
  subscription: BillingEntitlement | null;
}) {
  return {
    ok: result.status === 'paid',
    alreadyProcessed: result.alreadyProcessed,
    status: result.status,
    paymentId: result.paymentId,
    planCode: result.planCode,
    subscription: result.subscription
      ? serializeSubscription(result.subscription)
      : null,
  };
}
