import { Module } from '@nestjs/common';
import { AuthGuard } from '../../common/auth';
import { AiTutorModule } from '../ai-tutor/ai-tutor.module';
import { ProfileModule } from '../profile/profile.module';
import { AnalyticsFacade } from './application/analytics.facade';
import { AssembleProgressUseCase } from './application/assemble-progress.use-case';
import { GetParentDashboardUseCase } from './application/get-parent-dashboard.use-case';
import { GetStudentDashboardUseCase } from './application/get-student-dashboard.use-case';
import { GetWeeklyReportPdfUseCase } from './application/get-weekly-report-pdf.use-case';
import { DashboardController } from './dashboard.controller';
import { ReportsController } from './reports.controller';

@Module({
  imports: [ProfileModule, AiTutorModule],
  controllers: [DashboardController, ReportsController],
  providers: [
    AuthGuard,
    AssembleProgressUseCase,
    GetStudentDashboardUseCase,
    GetParentDashboardUseCase,
    GetWeeklyReportPdfUseCase,
    AnalyticsFacade,
  ],
})
export class AnalyticsModule {}
