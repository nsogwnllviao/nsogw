import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/auth';
import { subjectLabel } from '../../ai-tutor/domain/subjects';
import { ExamFacade } from '../../exam/application/exam.facade';
import { ProfileFacade } from '../../profile/application/profile.facade';
import { WorkspaceFacade } from '../../workspace/application/workspace.facade';
import { dateToDayKey } from '../../workspace/domain/dates';
import { tehranDayKey } from '../domain/calendar';
import type {
  DesktopResponse,
  TaskSummaryView,
  TopicMasteryView,
  WidgetAvailability,
} from '../domain/desktop';
import { unavailableWidgets } from '../domain/desktop';
import {
  AssembleProgressUseCase,
  rethrowProfileError,
} from './assemble-progress.use-case';
import { GetDashboardPrefsUseCase } from './get-dashboard-prefs.use-case';
import { assertStudent } from './role-access';

type Section<T> = PromiseSettledResult<T>;

function valueOf<T>(result: Section<T>): T | null {
  return result.status === 'fulfilled' ? result.value : null;
}

/**
 * One aggregate for the student home. Every widget section is settled
 * independently: one failing data source cannot blank the rest. Sections
 * that belong to a later phase are reported as unavailable, never faked.
 */
@Injectable()
export class GetDesktopUseCase {
  constructor(
    private readonly profiles: ProfileFacade,
    private readonly workspace: WorkspaceFacade,
    private readonly assemble: AssembleProgressUseCase,
    private readonly getPrefs: GetDashboardPrefsUseCase,
    private readonly exams: ExamFacade,
  ) {}

  async execute(authUser: AuthUser): Promise<DesktopResponse> {
    assertStudent(authUser);
    const today = tehranDayKey();

    const [
      snapshotResult,
      prefsResult,
      progressResult,
      overviewResult,
      tasksResult,
      lastExamResult,
      nextExamResult,
    ] = await Promise.allSettled([
      this.profiles.studentSnapshot(authUser.id).catch(rethrowProfileError),
      this.getPrefs.execute(authUser),
      this.assemble.execute(authUser.id),
      this.workspace.getStudyOverview(authUser.id),
      this.workspace.listTasks(authUser, {
        from: today,
        to: today,
      }),
      this.exams.getLastExamScore(authUser.id),
      this.exams.getNextExamForStudent(authUser.id),
    ]);

    // Identity and preference ordering are required to render the page at all.
    if (snapshotResult.status === 'rejected') throw snapshotResult.reason;
    if (prefsResult.status === 'rejected') throw prefsResult.reason;
    const snapshot = snapshotResult.value;
    const prefs = prefsResult.value;
    const progress = valueOf(progressResult);
    const overview = valueOf(overviewResult);
    const tasks = valueOf(tasksResult);
    const lastExamScore = valueOf(lastExamResult);
    const nextExam = valueOf(nextExamResult);

    const availability: Record<string, WidgetAvailability> = {
      ...unavailableWidgets(),
    };
    const mark = (id: string, ok: boolean) => {
      availability[id] = ok ? 'ok' : 'unavailable';
    };
    mark('greeting', progress != null);
    mark('weakTopics', progress != null);
    mark('weeklyTrend', progress != null);
    mark('tutorQuickAsk', progress != null);
    mark('studyToday', overview != null);
    mark('todayTasks', tasks != null);
    mark('lastExamScore', lastExamResult.status === 'fulfilled');
    mark('nextExam', nextExamResult.status === 'fulfilled');

    const weakTopics: TopicMasteryView[] = progress
      ? progress.weakTopics.map((topic) => ({
          id: topic.id,
          subject: topic.subject,
          topic: topic.topic,
          mastery: topic.mastery,
          trend: topic.trend,
        }))
      : [];
    const prompts: string[] = progress
      ? progress.weakTopics
          .map((topic) => topic.chatPrompt)
          .filter((prompt) => prompt.trim().length > 0)
          .slice(0, 3)
      : [];
    if (progress && prompts.length === 0) {
      prompts.push(
        ...snapshot.subjects
          .slice(0, 3)
          .map(
            (subject) =>
              `یک تمرین کوتاه از ${subjectLabel(subject)} به من بده.`,
          ),
      );
    }
    if (progress && prompts.length === 0) {
      prompts.push('امروز کدام مبحث را مرور کنم؟');
    }

    const openTasks: TaskSummaryView[] = tasks
      ? tasks.items
          .filter((task) => task.status !== 'done')
          .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
          .slice(0, 5)
          .map((task) => ({
            id: task.id,
            title: task.title,
            subject: task.subject,
            dueDate: dateToDayKey(task.dueDate),
            estimatedMinutes: task.estimatedMinutes,
            priority: task.priority,
            status: task.status,
            kind: task.kind,
          }))
      : [];

    return {
      student: {
        id: snapshot.id,
        fullName: snapshot.fullName?.trim() || 'دانشآموز',
        grade: snapshot.grade,
        track: snapshot.track,
      },
      prefs,
      widgets: {
        // Placeholder zeros are only shown when greeting is flagged unavailable;
        // the UI renders the error state instead of presenting them as data.
        greeting: progress
          ? {
              streakDays: progress.streakDays,
              overallScore: progress.overallScore,
              weeklyDelta: progress.weeklyDelta,
            }
          : { streakDays: 0, overallScore: 0, weeklyDelta: 0 },
        studyToday: overview
          ? {
              minutes: overview.minutesToday,
              targetMinutes: overview.targetMinutes,
              weekMinutes: overview.weekMinutes,
            }
          : null,
        todayTasks: tasks
          ? {
              items: openTasks,
              overdue: tasks.summary.overdue,
              estimatedMinutesToday: tasks.summary.estimatedMinutesToday,
            }
          : null,
        activePlan: null,
        weakTopics,
        nextExam,
        lastExamScore,
        rankEstimate: null,
        weeklyTrend: progress
          ? progress.weeklyTrend.map((week) => ({
              weekLabel: week.weekLabel,
              score: week.score,
              peerAverage: week.peerAverage,
            }))
          : [],
        tutorQuickAsk: { suggestedPrompts: prompts },
        messagesUnread: 0,
      },
      availability: availability,
      generatedAt: new Date().toISOString(),
    };
  }
}
