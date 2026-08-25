import { Module } from '@nestjs/common';
import { AuthGuard } from '../../common/auth';
import { BillingModule } from '../billing/billing.module';
import { ProfileModule } from '../profile/profile.module';
import { ConsumeExamQuotaUseCase } from './application/consume-exam-quota';
import { CreateExamUseCase } from './application/create-exam.use-case';
import { ExamFacade } from './application/exam.facade';
import { ExportExamPdfUseCase } from './application/export-exam-pdf.use-case';
import { GenerateExamUseCase } from './application/generate-exam.use-case';
import {
  DeleteExamUseCase,
  GetExamUseCase,
  ListExamsUseCase,
  UpdateExamUseCase,
} from './application/list-exams.use-case';
import {
  ListQuestionBankUseCase,
  ListTopicsUseCase,
} from './application/list-question-bank.use-case';
import {
  CreateQuestionUseCase,
  DeleteQuestionUseCase,
  GetQuestionUseCase,
  UpdateQuestionUseCase,
} from './application/manage-question-bank.use-case';
import { ExamController } from './exam.controller';
import {
  EXAM_QUOTA_REPOSITORY,
  EXAM_REPOSITORY,
} from './infrastructure/persistence/exam.repository';
import {
  PrismaExamQuotaRepository,
  PrismaExamRepository,
} from './infrastructure/persistence/prisma-exam.repository';
import { PrismaQuestionBankRepository } from './infrastructure/persistence/prisma-question-bank.repository';
import { QUESTION_BANK_REPOSITORY } from './infrastructure/persistence/question-bank.repository';
import { QuestionBankController } from './question-bank.controller';

@Module({
  imports: [ProfileModule, BillingModule],
  controllers: [QuestionBankController, ExamController],
  providers: [
    AuthGuard,
    {
      provide: QUESTION_BANK_REPOSITORY,
      useClass: PrismaQuestionBankRepository,
    },
    {
      provide: EXAM_REPOSITORY,
      useClass: PrismaExamRepository,
    },
    {
      provide: EXAM_QUOTA_REPOSITORY,
      useClass: PrismaExamQuotaRepository,
    },
    ListQuestionBankUseCase,
    ListTopicsUseCase,
    CreateQuestionUseCase,
    GetQuestionUseCase,
    UpdateQuestionUseCase,
    DeleteQuestionUseCase,
    CreateExamUseCase,
    GenerateExamUseCase,
    ListExamsUseCase,
    GetExamUseCase,
    UpdateExamUseCase,
    DeleteExamUseCase,
    ConsumeExamQuotaUseCase,
    ExportExamPdfUseCase,
    ExamFacade,
  ],
  exports: [ExamFacade],
})
export class ExamModule {}
