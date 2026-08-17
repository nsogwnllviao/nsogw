import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PlanResponseDto {
  @ApiProperty()
  code!: string;

  @ApiProperty()
  nameFa!: string;

  @ApiProperty({ enum: ['monthly', 'yearly'] })
  interval!: string;

  @ApiProperty()
  amountToman!: number;

  @ApiProperty()
  periodDays!: number;

  @ApiProperty()
  dailyQuestionLimit!: number;
}

export class CheckoutResponseDto {
  @ApiProperty()
  paymentId!: string;

  @ApiProperty()
  authority!: string;

  @ApiProperty()
  paymentUrl!: string;

  @ApiProperty()
  amountToman!: number;

  @ApiProperty()
  planCode!: string;

  @ApiProperty({ example: 'fake' })
  provider!: string;
}

export class SubscriptionResponseDto {
  @ApiProperty()
  beneficiaryUserId!: string;

  @ApiProperty()
  planCode!: string;

  @ApiProperty({ enum: ['free', 'active', 'expired'] })
  status!: string;

  @ApiPropertyOptional({ nullable: true })
  startsAt!: string | null;

  @ApiPropertyOptional({ nullable: true })
  endsAt!: string | null;

  @ApiProperty()
  dailyQuestionLimit!: number;

  @ApiPropertyOptional({ nullable: true })
  provider!: string | null;
}

export class BillingQuotaResponseDto {
  @ApiProperty({ example: '2026-08-17' })
  date!: string;

  @ApiProperty()
  planCode!: string;

  @ApiProperty()
  dailyQuestionLimit!: number;
}

export class PaymentCompleteResponseDto {
  @ApiProperty()
  ok!: boolean;

  @ApiProperty()
  alreadyProcessed!: boolean;

  @ApiProperty({ enum: ['paid', 'failed'] })
  status!: string;

  @ApiProperty()
  paymentId!: string;

  @ApiProperty()
  planCode!: string;

  @ApiPropertyOptional({ type: SubscriptionResponseDto, nullable: true })
  subscription!: SubscriptionResponseDto | null;
}
