import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/auth';
import type { ProgressDashboard } from '../domain/build-progress';
import { GetParentDashboardUseCase } from './get-parent-dashboard.use-case';
import { GetStudentDashboardUseCase } from './get-student-dashboard.use-case';
import {
  GetWeeklyReportPdfUseCase,
  type WeeklyReportPdf,
} from './get-weekly-report-pdf.use-case';

@Injectable()
export class AnalyticsFacade {
  constructor(
    private readonly studentDashboard: GetStudentDashboardUseCase,
    private readonly parentDashboard: GetParentDashboardUseCase,
    private readonly weeklyPdf: GetWeeklyReportPdfUseCase,
  ) {}

  getStudentDashboard(authUser: AuthUser): Promise<ProgressDashboard> {
    return this.studentDashboard.execute(authUser);
  }

  getParentDashboard(
    authUser: AuthUser,
    studentId: string,
  ): Promise<ProgressDashboard> {
    return this.parentDashboard.execute(authUser, studentId);
  }

  getWeeklyReportPdf(
    authUser: AuthUser,
    studentId: string,
  ): Promise<WeeklyReportPdf> {
    return this.weeklyPdf.execute(authUser, studentId);
  }
}
