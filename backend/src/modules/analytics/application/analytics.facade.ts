import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/auth';
import type { ProgressDashboard } from '../domain/build-progress';
import type {
  DashboardPrefs,
  DashboardPrefsInput,
} from '../domain/dashboard-prefs';
import type { DesktopResponse } from '../domain/desktop';
import { GetDashboardPrefsUseCase } from './get-dashboard-prefs.use-case';
import { GetDesktopUseCase } from './get-desktop.use-case';
import { GetParentDashboardUseCase } from './get-parent-dashboard.use-case';
import { GetStudentDashboardUseCase } from './get-student-dashboard.use-case';
import {
  GetWeeklyReportPdfUseCase,
  type WeeklyReportPdf,
} from './get-weekly-report-pdf.use-case';
import { UpdateDashboardPrefsUseCase } from './update-dashboard-prefs.use-case';

@Injectable()
export class AnalyticsFacade {
  constructor(
    private readonly studentDashboard: GetStudentDashboardUseCase,
    private readonly parentDashboard: GetParentDashboardUseCase,
    private readonly weeklyPdf: GetWeeklyReportPdfUseCase,
    private readonly getPrefs: GetDashboardPrefsUseCase,
    private readonly updatePrefs: UpdateDashboardPrefsUseCase,
    private readonly getDesktopUseCase: GetDesktopUseCase,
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

  getDashboardPrefs(authUser: AuthUser): Promise<DashboardPrefs> {
    return this.getPrefs.execute(authUser);
  }

  updateDashboardPrefs(
    authUser: AuthUser,
    input: DashboardPrefsInput,
  ): Promise<DashboardPrefs> {
    return this.updatePrefs.execute(authUser, input);
  }

  getDesktop(authUser: AuthUser): Promise<DesktopResponse> {
    return this.getDesktopUseCase.execute(authUser);
  }
}
