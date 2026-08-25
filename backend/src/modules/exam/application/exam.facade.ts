import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/auth';
import type {
  CreateExamInput,
  ExamRecord,
  GenerateExamInput,
  UpdateExamInput,
} from '../domain/exam';
import type { ExamQuotaView } from '../domain/exam-quota';
import type {
  QuestionBankRecord,
  QuestionDraftInput,
} from '../domain/question';
import type { ListQuestionBankResult } from '../infrastructure/persistence/question-bank.repository';
import { ConsumeExamQuotaUseCase } from './consume-exam-quota';
import { CreateExamUseCase } from './create-exam.use-case';
import { ExportExamPdfUseCase } from './export-exam-pdf.use-case';
import { GenerateExamUseCase } from './generate-exam.use-case';
import {
  DeleteExamUseCase,
  GetExamUseCase,
  ListExamsUseCase,
  UpdateExamUseCase,
} from './list-exams.use-case';
import {
  ListQuestionBankUseCase,
  ListTopicsUseCase,
} from './list-question-bank.use-case';
import {
  CreateQuestionUseCase,
  DeleteQuestionUseCase,
  GetQuestionUseCase,
  UpdateQuestionUseCase,
} from './manage-question-bank.use-case';

@Injectable()
export class ExamFacade {
  constructor(
    private readonly listQuestionBankUseCase: ListQuestionBankUseCase,
    private readonly listTopicsUseCase: ListTopicsUseCase,
    private readonly createExamUseCase: CreateExamUseCase,
    private readonly generateExamUseCase: GenerateExamUseCase,
    private readonly listExamsUseCase: ListExamsUseCase,
    private readonly getExamUseCase: GetExamUseCase,
    private readonly updateExamUseCase: UpdateExamUseCase,
    private readonly deleteExamUseCase: DeleteExamUseCase,
    private readonly consumeExamQuotaUseCase: ConsumeExamQuotaUseCase,
    private readonly exportExamPdfUseCase: ExportExamPdfUseCase,
    private readonly createQuestionUseCase: CreateQuestionUseCase,
    private readonly getQuestionUseCase: GetQuestionUseCase,
    private readonly updateQuestionUseCase: UpdateQuestionUseCase,
    private readonly deleteQuestionUseCase: DeleteQuestionUseCase,
  ) {}

  listQuestionBank(
    authUser: AuthUser,
    query: {
      grade?: number;
      subject?: string;
      topic?: string;
      difficulty?: string;
      type?: string;
      q?: string;
      page?: number;
      pageSize?: number;
      scope?: string;
      includeInactive?: boolean;
    },
  ): Promise<ListQuestionBankResult> {
    return this.listQuestionBankUseCase.execute(authUser, query);
  }

  listTopics(
    authUser: AuthUser,
    grade?: number,
    subject?: string,
  ): Promise<string[]> {
    return this.listTopicsUseCase.execute(authUser, grade, subject);
  }

  createQuestion(
    authUser: AuthUser,
    input: QuestionDraftInput,
  ): Promise<QuestionBankRecord> {
    return this.createQuestionUseCase.execute(authUser, input);
  }

  getQuestion(authUser: AuthUser, id: string): Promise<QuestionBankRecord> {
    return this.getQuestionUseCase.execute(authUser, id);
  }

  updateQuestion(
    authUser: AuthUser,
    id: string,
    input: Partial<QuestionDraftInput>,
  ): Promise<QuestionBankRecord> {
    return this.updateQuestionUseCase.execute(authUser, id, input);
  }

  deleteQuestion(authUser: AuthUser, id: string): Promise<void> {
    return this.deleteQuestionUseCase.execute(authUser, id);
  }

  createExam(authUser: AuthUser, input: CreateExamInput): Promise<ExamRecord> {
    return this.createExamUseCase.execute(authUser, input);
  }

  generateExam(
    authUser: AuthUser,
    input: GenerateExamInput,
  ): Promise<ExamRecord> {
    return this.generateExamUseCase.execute(authUser, input);
  }

  listExams(
    authUser: AuthUser,
    query: { studentId?: string; status?: string },
  ): Promise<ExamRecord[]> {
    return this.listExamsUseCase.execute(authUser, query);
  }

  getExam(authUser: AuthUser, examId: string): Promise<ExamRecord> {
    return this.getExamUseCase.execute(authUser, examId);
  }

  updateExam(
    authUser: AuthUser,
    examId: string,
    input: UpdateExamInput,
  ): Promise<ExamRecord> {
    return this.updateExamUseCase.execute(authUser, examId, input);
  }

  deleteExam(authUser: AuthUser, examId: string): Promise<void> {
    return this.deleteExamUseCase.execute(authUser, examId);
  }

  getQuota(authUser: AuthUser): Promise<ExamQuotaView> {
    return this.consumeExamQuotaUseCase.getView(authUser);
  }

  exportPdf(authUser: AuthUser, examId: string): Promise<Buffer> {
    return this.exportExamPdfUseCase.execute(authUser, examId);
  }
}
