import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/auth';
import type {
  CreateTaskInput,
  TaskKind,
  TaskPriority,
  TaskRecord,
  TaskStatus,
  UpdateTaskInput,
} from '../domain/task';
import { CreateTaskUseCase } from './create-task.use-case';
import { DeleteTaskUseCase } from './delete-task.use-case';
import {
  GetTaskCalendarUseCase,
  type TaskCalendarResult,
} from './get-task-calendar.use-case';
import { GetTaskUseCase } from './get-task.use-case';
import { ListTasksUseCase, type ListTasksResult } from './list-tasks.use-case';
import { UpdateTaskUseCase } from './update-task.use-case';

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
}
