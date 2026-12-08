import type { AuthUser } from '../../../common/auth';
import type { ProgressDashboard } from '../domain/build-progress';
import {
  normalizeDashboardPrefs,
  type DashboardPrefs,
} from '../domain/dashboard-prefs';
import { GetDesktopUseCase } from './get-desktop.use-case';

const STUDENT: AuthUser = {
  id: '11111111-1111-1111-1111-111111111111',
  role: 'student',
  email: 'student@novis.app',
  status: 'active',
};
const PARENT: AuthUser = { ...STUDENT, role: 'parent' };
const SNAPSHOT = {
  id: STUDENT.id,
  fullName: 'آوا محمدی',
  grade: 9,
  track: null,
  subjects: ['math'],
  inviteCode: 'NOVIS-9A2K',
};

const PROGRESS = {
  streakDays: 4,
  overallScore: 72,
  weeklyDelta: 3,
  weakTopics: [
    {
      id: 'math:معادله',
      subject: 'math',
      topic: 'معادله',
      mastery: 30,
      trend: 'down' as const,
      suggestion: 'مرور تمرین',
      chatPrompt: 'معادله درجه دو را توضیح بده',
    },
  ],
  weeklyTrend: [{ weekLabel: 'این هفته', score: 72, peerAverage: 60 }],
} as ProgressDashboard;

const TASKS = {
  items: [
    {
      id: 'task-1',
      title: 'تمرین ریاضی',
      subject: 'math',
      dueDate: new Date('2026-12-08T00:00:00.000Z'),
      estimatedMinutes: 30,
      priority: 'normal',
      status: 'todo',
      kind: 'study',
    },
  ],
  summary: { overdue: 1, dueToday: 1, estimatedMinutesToday: 30 },
};

const OVERVIEW = {
  minutesToday: 45,
  weekMinutes: 180,
  targetMinutes: 700,
  streakDays: 4,
};

function prefs(): DashboardPrefs {
  return normalizeDashboardPrefs({
    widgets: [
      { id: 'studyToday', visible: true, order: 0 },
      { id: 'greeting', visible: true, order: 1 },
    ],
  });
}

function makeUseCase(
  overrides: {
    overview?: () => Promise<typeof OVERVIEW>;
    tasks?: () => Promise<typeof TASKS>;
    progress?: () => Promise<ProgressDashboard>;
  } = {},
) {
  const profiles = {
    studentSnapshot: jest.fn().mockResolvedValue(SNAPSHOT),
  };
  const workspace = {
    getStudyOverview: jest.fn(
      overrides.overview ?? (() => Promise.resolve(OVERVIEW)),
    ),
    listTasks: jest.fn(overrides.tasks ?? (() => Promise.resolve(TASKS))),
  };
  const assemble = {
    execute: jest.fn(overrides.progress ?? (() => Promise.resolve(PROGRESS))),
  };
  const getPrefs = { execute: jest.fn().mockResolvedValue(prefs()) };
  const useCase = new GetDesktopUseCase(
    profiles as never,
    workspace as never,
    assemble as never,
    getPrefs as never,
  );
  return { useCase, profiles, workspace, assemble, getPrefs };
}

describe('GetDesktopUseCase', () => {
  it('assembles one payload ordered by server preferences', async () => {
    const { useCase } = makeUseCase();
    const result = await useCase.execute(STUDENT);

    expect(result.student).toEqual({
      id: STUDENT.id,
      fullName: SNAPSHOT.fullName,
      grade: 9,
      track: null,
    });
    expect(result.prefs.widgets[0]).toMatchObject({
      id: 'studyToday',
      order: 0,
    });
    expect(result.widgets.studyToday).toEqual({
      minutes: 45,
      targetMinutes: 700,
      weekMinutes: 180,
    });
    expect(result.widgets.todayTasks?.overdue).toBe(1);
    expect(result.widgets.greeting.streakDays).toBe(4);
    expect(result.widgets.tutorQuickAsk.suggestedPrompts).toEqual([
      'معادله درجه دو را توضیح بده',
    ]);
    expect(result.availability.studyToday).toBe('ok');
    expect(result.availability.greeting).toBe('ok');
  });

  it('isolates a failed study source from the rest of the desktop', async () => {
    const { useCase } = makeUseCase({
      overview: () => Promise.reject(new Error('study repository down')),
    });
    const result = await useCase.execute(STUDENT);

    expect(result.widgets.studyToday).toBeNull();
    expect(result.availability.studyToday).toBe('unavailable');
    expect(result.widgets.todayTasks?.items).toHaveLength(1);
    expect(result.availability.todayTasks).toBe('ok');
    expect(result.widgets.greeting.overallScore).toBe(72);
    expect(result.availability.greeting).toBe('ok');
  });

  it('isolates a failed tasks source and a failed progress source', async () => {
    const { useCase } = makeUseCase({
      tasks: () => Promise.reject(new Error('tasks repository down')),
      progress: () => Promise.reject(new Error('tutor down')),
    });
    const result = await useCase.execute(STUDENT);

    expect(result.widgets.todayTasks).toBeNull();
    expect(result.availability.todayTasks).toBe('unavailable');
    expect(result.widgets.weakTopics).toEqual([]);
    expect(result.widgets.weeklyTrend).toEqual([]);
    expect(result.widgets.tutorQuickAsk.suggestedPrompts).toEqual([]);
    expect(result.availability.weakTopics).toBe('unavailable');
    expect(result.availability.weeklyTrend).toBe('unavailable');
    expect(result.availability.tutorQuickAsk).toBe('unavailable');
    expect(result.widgets.studyToday?.minutes).toBe(45);
    expect(result.availability.studyToday).toBe('ok');
  });

  it('reports phase-later widgets as unavailable instead of inventing data', async () => {
    const { useCase } = makeUseCase();
    const result = await useCase.execute(STUDENT);

    expect(result.widgets.activePlan).toBeNull();
    expect(result.widgets.nextExam).toBeNull();
    expect(result.widgets.lastExamScore).toBeNull();
    expect(result.widgets.rankEstimate).toBeNull();
    expect(result.availability.activePlan).toBe('unavailable');
    expect(result.availability.nextExam).toBe('unavailable');
    expect(result.availability.lastExamScore).toBe('unavailable');
    expect(result.availability.rankEstimate).toBe('unavailable');
    expect(result.availability.messagesUnread).toBe('unavailable');
  });

  it('denies a parent', async () => {
    const { useCase } = makeUseCase();
    await expect(useCase.execute(PARENT)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
  });
});
