import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard, CurrentUser, type AuthUser } from '../../common/auth';
import { AnalyticsFacade } from './application/analytics.facade';
import { AnalyticsExceptionFilter } from './analytics.exception-filter';
import type { ProgressDashboard } from './domain/build-progress';
import {
  ParentDashboardResponseDto,
  StudentDashboardResponseDto,
} from './dto/dashboard-response.dto';

@ApiTags('analytics')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@UseFilters(AnalyticsExceptionFilter)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly analytics: AnalyticsFacade) {}

  @Get('student')
  @ApiOperation({ summary: 'Student progress dashboard' })
  @ApiOkResponse({ type: StudentDashboardResponseDto })
  async student(@CurrentUser() user: AuthUser) {
    const dashboard = await this.analytics.getStudentDashboard(user);
    return serializeStudent(dashboard);
  }

  @Get('parent/:studentId')
  @ApiOperation({ summary: 'Parent dashboard for a linked child' })
  @ApiOkResponse({ type: ParentDashboardResponseDto })
  async parent(
    @CurrentUser() user: AuthUser,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    const dashboard = await this.analytics.getParentDashboard(user, studentId);
    return serializeParent(user.id, dashboard);
  }
}

function serializeShared(dashboard: ProgressDashboard) {
  return {
    studentId: dashboard.studentId,
    grade: dashboard.grade ?? undefined,
    streakDays: dashboard.streakDays,
    questionsThisWeek: dashboard.questionsThisWeek,
    overallScore: dashboard.overallScore,
    peerOverallAverage: dashboard.peerOverallAverage,
    weeklyDelta: dashboard.weeklyDelta,
    subjectScores: dashboard.subjectScores,
    weeklyTrend: dashboard.weeklyTrend,
    weakTopics: dashboard.weakTopics,
    strongTopics: dashboard.strongTopics,
    studyPlan: dashboard.studyPlan,
    recentActivity: dashboard.recentActivity,
    generatedAt: dashboard.generatedAt,
  };
}

function serializeStudent(dashboard: ProgressDashboard) {
  return serializeShared(dashboard);
}

function serializeParent(parentId: string, dashboard: ProgressDashboard) {
  return {
    ...serializeShared(dashboard),
    parentId,
    child: {
      id: dashboard.studentId,
      fullName: dashboard.fullName,
      grade: dashboard.grade ?? undefined,
      inviteCode: dashboard.inviteCode,
    },
    alerts: dashboard.alerts,
    weeklyReport: dashboard.weeklyReport,
    checkInQuestions: dashboard.checkInQuestions,
  };
}
