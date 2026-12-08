import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/auth';
import type { StudySessionMutationResult } from './create-study-session.use-case';
import { GetStudyStatsUseCase } from './get-study-stats.use-case';
import type {
  ListStudySessionsQuery,
  ListStudySessionsResult,
} from './list-study-sessions.use-case';
import type {
  CreateStudySessionInput,
  UpdateStudySessionInput,
} from '../domain/study-session';
import type {
  CreateTaskInput,
  TaskKind,
  TaskPriority,
  TaskRecord,
  TaskStatus,
  UpdateTaskInput,
} from '../domain/task';
import { CreateStudySessionUseCase } from './create-study-session.use-case';
import { CreateTaskUseCase } from './create-task.use-case';
import { DeleteStudySessionUseCase } from './delete-study-session.use-case';
import { DeleteTaskUseCase } from './delete-task.use-case';
import {
  GetTaskCalendarUseCase,
  type TaskCalendarResult,
} from './get-task-calendar.use-case';
import { GetTaskUseCase } from './get-task.use-case';
import { ListStudySessionsUseCase } from './list-study-sessions.use-case';
import { ListTasksUseCase, type ListTasksResult } from './list-tasks.use-case';
import { UpdateStudySessionUseCase } from './update-study-session.use-case';
import { UpdateTaskUseCase } from './update-task.use-case';

/** Cross-module view used by the desktop aggregate; no raw sessions leak. */
export type StudyOverview = {
  minutesToday: number;
  weekMinutes: number;
  targetMinutes: number | null;
  streakDays: number;
};

/**
 * Public facade for other modules.
 * Cross-module callers must use this — never Task repositories.
 */
@Injectable()
export class WorkspaceFacade {
  constructor(
    private readonly createTaskUseCase: CreateTaskUseCase,
    private readonly listTasksUseCase: ListTasksUseCase,
    private readonly getTaskUseCase: GetTaskUseCase,
    private readonly updateTaskUseCase: UpdateTaskUseCase,
    private readonly deleteTaskUseCase: DeleteTaskUseCase,
    private readonly getTaskCalendarUseCase: GetTaskCalendarUseCase,
    private readonly createStudySessionUseCase: CreateStudySessionUseCase,
    private readonly updateStudySessionUseCase: UpdateStudySessionUseCase,
    private readonly deleteStudySessionUseCase: DeleteStudySessionUseCase,
    private readonly listStudySessionsUseCase: ListStudySessionsUseCase,
    private readonly getStudyStatsUseCase: GetStudyStatsUseCase,
  ) {}

  createTask(
    authUser: AuthUser,
    input: CreateTaskInput & { studentId?: string },
  ): Promise<TaskRecord> {
    return this.createTaskUseCase.execute(authUser, input);
  }

  listTasks(
    authUser: AuthUser,
    query: {
      studentId?: string;
      status?: TaskStatus;
      priority?: TaskPriority;
      kind?: TaskKind;
      from?: string;
      to?: string;
    },
  ): Promise<ListTasksResult> {
    return this.listTasksUseCase.execute(authUser, query);
  }

  getTask(authUser: AuthUser, taskId: string): Promise<TaskRecord> {
    return this.getTaskUseCase.execute(authUser, taskId);
  }

  updateTask(
    authUser: AuthUser,
    taskId: string,
    input: UpdateTaskInput,
  ): Promise<TaskRecord> {
    return this.updateTaskUseCase.execute(authUser, taskId, input);
  }

  deleteTask(authUser: AuthUser, taskId: string): Promise<void> {
    return this.deleteTaskUseCase.execute(authUser, taskId);
  }

  getCalendar(
    authUser: AuthUser,
    query: { studentId?: string; from?: string; to?: string },
  ): Promise<TaskCalendarResult> {
    return this.getTaskCalendarUseCase.execute(authUser, query);
  }

  createStudySession(
    authUser: AuthUser,
    input: CreateStudySessionInput,
  ): Promise<StudySessionMutationResult> {
    return this.createStudySessionUseCase.execute(authUser, input);
  }

  updateStudySession(
    authUser: AuthUser,
    id: string,
    input: UpdateStudySessionInput,
  ): Promise<StudySessionMutationResult> {
    return this.updateStudySessionUseCase.execute(authUser, id, input);
  }

  deleteStudySession(authUser: AuthUser, id: string): Promise<void> {
    return this.deleteStudySessionUseCase.execute(authUser, id);
  }

  listStudySessions(
    authUser: AuthUser,
    query: ListStudySessionsQuery,
  ): Promise<ListStudySessionsResult> {
    return this.listStudySessionsUseCase.execute(authUser, query);
  }

  getStudyStats(authUser: AuthUser, range = 'week') {
    return this.getStudyStatsUseCase.execute(authUser, range);
  }

  /** Trusted student id from the caller module, never from a query parameter. */
  async getStudyOverview(studentId: string): Promise<StudyOverview> {
    const stats = await this.getStudyStatsUseCase.forStudent(studentId, 'week');
    return {
      minutesToday: stats.todayMinutes,
      weekMinutes: stats.totalMinutes,
      targetMinutes: stats.targetMinutes,
      streakDays: stats.streakDays,
    };
  }
}
