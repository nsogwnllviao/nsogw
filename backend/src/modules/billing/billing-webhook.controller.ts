import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Res,
  UseFilters,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { FastifyReply } from 'fastify';
import { BillingFacade } from './application/billing.facade';
import { serializeComplete } from './billing.controller';
import { BillingExceptionFilter } from './billing.exception-filter';
import { BillingDomainError } from './domain/billing.errors';
import { PaymentCompleteResponseDto } from './dto/billing-response.dto';
import { ZarinpalWebhookDto } from './dto/billing.dto';

@ApiTags('billing')
@SkipThrottle()
@UseFilters(BillingExceptionFilter)
@Controller('billing')
export class BillingWebhookController {
  constructor(
    private readonly billing: BillingFacade,
    private readonly config: ConfigService,
  ) {}

  @Get('callback/zarinpal')
  @ApiOperation({
    summary: 'ZarinPal browser return URL; verifies payment then redirects',
  })
  @ApiQuery({ name: 'Authority', required: true })
  @ApiQuery({ name: 'Status', required: false })
  async zarinpalCallback(
    @Query('Authority') authority: string,
    @Query('Status') status: string | undefined,
    @Res() reply: FastifyReply,
  ) {
    const appPublicUrl = this.config.getOrThrow<string>(
      'app.billing.appPublicUrl',
    );
    try {
      const result = await this.billing.completePayment({
        authority,
        status,
      });
      const params = new URLSearchParams({
        status: result.status,
        planCode: result.planCode,
      });
      return reply.redirect(
        `${trimSlash(appPublicUrl)}/billing/result?${params.toString()}`,
      );
    } catch (error) {
      if (error instanceof BillingDomainError) {
        const params = new URLSearchParams({
          status: 'failed',
          code: error.code,
        });
        return reply.redirect(
          `${trimSlash(appPublicUrl)}/billing/result?${params.toString()}`,
        );
      }
      throw error;
    }
  }

  @Post('webhooks/zarinpal')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Idempotent ZarinPal verify webhook (same complete path as callback)',
  })
  @ApiOkResponse({ type: PaymentCompleteResponseDto })
  async zarinpalWebhook(@Body() body: ZarinpalWebhookDto) {
    const result = await this.billing.completePayment({
      authority: body.authority,
      status: body.status,
    });
    return serializeComplete(result);
  }
}

function trimSlash(url: string): string {
  return url.replace(/\/+$/, '');
}
