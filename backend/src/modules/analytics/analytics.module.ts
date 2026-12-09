import { Module } from '@nestjs/common';
import { AuthGuard } from '../../common/auth';
import { AiTutorModule } from '../ai-tutor/ai-tutor.module';
import { ExamModule } from '../exam/exam.module';
import { ProfileModule } from '../profile/profile.module';
import { WorkspaceModule } from '../workspace/workspace.module';
import { AnalyticsFacade } from './application/analytics.facade';
import { AssembleProgressUseCase } from './application/assemble-progress.use-case';
import { GetDashboardPrefsUseCase } from './application/get-dashboard-prefs.use-case';
import { GetDesktopUseCase } from './application/get-desktop.use-case';
import { GetParentDashboardUseCase } from './application/get-parent-dashboard.use-case';
import { GetStudentDashboardUseCase } from './application/get-student-dashboard.use-case';
import { GetWeeklyReportPdfUseCase } from './application/get-weekly-report-pdf.use-case';
import { UpdateDashboardPrefsUseCase } from './application/update-dashboard-prefs.use-case';
import { DashboardController } from './dashboard.controller';
import { DASHBOARD_PREFS_REPOSITORY } from './infrastructure/persistence/dashboard-prefs.repository';
import { PrismaDashboardPrefsRepository } from './infrastructure/persistence/prisma-dashboard-prefs.repository';
import { ReportsController } from './reports.controller';

@Module({
  imports: [ProfileModule, AiTutorModule, WorkspaceModule, ExamModule],
  controllers: [DashboardController, ReportsController],
  providers: [
    AuthGuard,
    AssembleProgressUseCase,
    GetStudentDashboardUseCase,
    GetParentDashboardUseCase,
    GetWeeklyReportPdfUseCase,
    GetDashboardPrefsUseCase,
    GetDesktopUseCase,
    UpdateDashboardPrefsUseCase,
    {
      provide: DASHBOARD_PREFS_REPOSITORY,
      useClass: PrismaDashboardPrefsRepository,
    },
    AnalyticsFacade,
  ],
})
export class AnalyticsModule {}
