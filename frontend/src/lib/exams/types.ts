export type QuestionType = "multiple_choice" | "essay";
export type QuestionDifficulty = "easy" | "medium" | "hard" | "konkoor";
export type QuestionVisibility = "catalog" | "shared" | "private";
export type QuestionScope = "all" | "mine" | "shared" | "catalog";
export type ExamStatus = "draft" | "ready" | "archived";

export type QuestionChoice = {
  key: string;
  text: string;
};

export type QuestionBankItem = {
  id: string;
  type: QuestionType;
  difficulty: QuestionDifficulty;
  grade: number;
  subject: string;
  topic: string;
  stem: string;
  choices: QuestionChoice[] | null;
  correctKey: string | null;
  essayRubric: string | null;
  source: string;
  year: number | null;
  ownerUserId: string | null;
  visibility: QuestionVisibility;
  isActive: boolean;
  canEdit: boolean;
};

export type QuestionBankList = {
  items: QuestionBankItem[];
  total: number;
  page: number;
  pageSize: number;
};

export type ExamQuestion = {
  id: string;
  questionId: string;
  sortOrder: number;
  points: number;
  question: QuestionBankItem;
};

export type Exam = {
  id: string;
  creatorUserId: string;
  ownerStudentId: string | null;
  title: string;
  grade: number;
  subject: string;
  topic: string | null;
  difficulty: QuestionDifficulty | null;
  status: ExamStatus;
  questionCount: number;
  includeAnswerKey: boolean;
  createdAt: string;
  updatedAt: string;
  questions?: ExamQuestion[];
};

export type ExamQuota = {
  month: string;
  used: number;
  limit: number | null;
  unlimited: boolean;
};

export type CreateExamInput = {
  title: string;
  grade: number;
  subject: string;
  topic?: string | null;
  difficulty?: QuestionDifficulty | null;
  questionIds: string[];
  includeAnswerKey?: boolean;
  studentId?: string;
};

export type CreateQuestionInput = {
  type: QuestionType;
  difficulty: QuestionDifficulty;
  grade: number;
  subject: string;
  topic: string;
  stem: string;
  choices?: QuestionChoice[] | null;
  correctKey?: string | null;
  essayRubric?: string | null;
  source?: string | null;
  year?: number | null;
  visibility?: QuestionVisibility;
  isActive?: boolean;
};

export type UpdateQuestionInput = Partial<CreateQuestionInput>;

export type GenerateExamInput = {
  title: string;
  grade: number;
  subject: string;
  topic?: string | null;
  difficulty?: QuestionDifficulty | null;
  types?: QuestionType[];
  count: number;
  includeAnswerKey?: boolean;
  studentId?: string;
};

export class ExamError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "ExamError";
    this.code = code;
  }
}

export const DIFFICULTY_LABELS: Record<QuestionDifficulty, string> = {
  easy: "آسان",
  medium: "متوسط",
  hard: "دشوار",
  konkoor: "کنکوری",
};

export const TYPE_LABELS: Record<QuestionType, string> = {
  multiple_choice: "چندگزینه‌ای",
  essay: "تشریحی",
};

export const STATUS_LABELS: Record<ExamStatus, string> = {
  draft: "پیش‌نویس",
  ready: "آماده",
  archived: "آرشیو",
};

export const VISIBILITY_LABELS: Record<QuestionVisibility, string> = {
  catalog: "بانک رسمی",
  shared: "اشتراک با معلمان",
  private: "فقط خودم",
};

export function canManageQuestionBank(
  role: string | undefined,
): boolean {
  return (
    role === "teacher" ||
    role === "school_admin" ||
    role === "platform_admin"
  );
}

export function canWriteOfficialCatalog(role: string | undefined): boolean {
  return role === "school_admin" || role === "platform_admin";
}
