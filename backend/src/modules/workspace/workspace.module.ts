import { Module } from '@nestjs/common';
import { AuthGuard } from '../../common/auth';
import { ProfileModule } from '../profile/profile.module';
import { CreateTaskUseCase } from './application/create-task.use-case';
import { DeleteTaskUseCase } from './application/delete-task.use-case';
import { GetTaskCalendarUseCase } from './application/get-task-calendar.use-case';
import { GetTaskUseCase } from './application/get-task.use-case';
import { ListTasksUseCase } from './application/list-tasks.use-case';
import { UpdateTaskUseCase } from './application/update-task.use-case';
import { WorkspaceFacade } from './application/workspace.facade';
import { TASK_REPOSITORY } from './infrastructure/persistence/task.repository';
import { PrismaTaskRepository } from './infrastructure/persistence/prisma-task.repository';
import { WorkspaceController } from './workspace.controller';

@Module({
  imports: [ProfileModule],
  controllers: [WorkspaceController],
  providers: [
    AuthGuard,
    {
      provide: TASK_REPOSITORY,
      useClass: PrismaTaskRepository,
    },
    CreateTaskUseCase,
    ListTasksUseCase,
    GetTaskUseCase,
    UpdateTaskUseCase,
    DeleteTaskUseCase,
    GetTaskCalendarUseCase,
    WorkspaceFacade,
  ],
  exports: [WorkspaceFacade],
})
export class WorkspaceModule {}
