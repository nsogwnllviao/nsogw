import { AiTutorDomainError } from '../../domain/ai-tutor.errors';
import { dateToDayKey } from '../../domain/quota-day';

export const FREE_DAILY_QUESTION_LIMIT = 10;

export type MessageRole = 'user' | 'assistant' | 'system';

export type ChatMessageRecord = {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  createdAt: Date;
};

export type ConversationRecord = {
  id: string;
  studentId: string;
  subject: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
  lastMessageAt: Date;
  messages: ChatMessageRecord[];
};

export type ConversationSummaryRecord = {
  id: string;
  subject: string;
  title: string;
  preview: string;
  updatedAt: Date;
  messageCount: number;
};

export type DailyUsageRecord = {
  date: string;
  used: number;
  limit: number;
};

export type NewMessageInput = {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: Date;
};

export type CreateConversationRecord = {
  id: string;
  studentId: string;
  subject: string;
  title: string;
  createdAt: Date;
  lastMessageAt: Date;
  messages: NewMessageInput[];
  quota?: { userId: string; day: Date; limit: number };
};

export type AppendTurnRecord = {
  conversationId: string;
  title?: string;
  lastMessageAt: Date;
  messages: NewMessageInput[];
  quota: { userId: string; day: Date; limit: number };
};

export type ProgressConversationRecord = {
  id: string;
  studentId: string;
  subject: string;
  title: string;
  lastMessageAt: Date;
  userMessageCount: number;
  assistantMessageCount: number;
};

export type QuestionEventRecord = {
  studentId: string;
  conversationId: string;
  subject: string;
  createdAt: Date;
};

export const CONVERSATION_REPOSITORY = Symbol('CONVERSATION_REPOSITORY');

export interface ConversationRepository {
  listSummaries(studentId: string): Promise<ConversationSummaryRecord[]>;
  findByIdForStudent(
    id: string,
    studentId: string,
  ): Promise<ConversationRecord | null>;
  create(input: CreateConversationRecord): Promise<ConversationRecord>;
  appendTurn(input: AppendTurnRecord): Promise<ConversationRecord>;
  deleteForStudent(id: string, studentId: string): Promise<boolean>;
  getUsage(userId: string, day: Date): Promise<DailyUsageRecord>;
  listProgressConversations(
    studentId: string,
  ): Promise<ProgressConversationRecord[]>;
  listQuestionEvents(
    studentIds: string[],
    since: Date,
  ): Promise<QuestionEventRecord[]>;
}

export function emptyUsage(
  day: Date,
  limit = FREE_DAILY_QUESTION_LIMIT,
): DailyUsageRecord {
  return { date: dateToDayKey(day), used: 0, limit };
}

export function assertQuotaAvailable(usage: DailyUsageRecord): void {
  if (usage.used >= usage.limit) {
    throw new AiTutorDomainError(
      'DAILY_LIMIT',
      `سهمیه رایگان امروز تمام شد (${usage.limit} سوال). فردا دوباره تلاش کنید.`,
    );
  }
}
