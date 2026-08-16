import {
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  StreamableFile,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard, CurrentUser, type AuthUser } from '../../common/auth';
import { AnalyticsFacade } from './application/analytics.facade';
import { AnalyticsExceptionFilter } from './analytics.exception-filter';

@ApiTags('analytics')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@UseFilters(AnalyticsExceptionFilter)
@Controller('reports')
export class ReportsController {
  constructor(private readonly analytics: AnalyticsFacade) {}

  @Get('weekly/:studentId')
  @Header('Content-Type', 'application/pdf')
  @ApiOperation({ summary: 'Download the weekly progress report as PDF' })
  @ApiProduces('application/pdf')
  @ApiOkResponse({ description: 'PDF binary' })
  async weekly(
    @CurrentUser() user: AuthUser,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    const report = await this.analytics.getWeeklyReportPdf(user, studentId);
    return new StreamableFile(report.buffer, {
      type: 'application/pdf',
      disposition: `attachment; filename="${report.fileName}"`,
    });
  }
}
