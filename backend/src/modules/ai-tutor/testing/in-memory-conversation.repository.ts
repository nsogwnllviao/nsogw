/* eslint-disable @typescript-eslint/require-await */
import { AiTutorDomainError } from '../domain/ai-tutor.errors';
import { dateToDayKey } from '../domain/quota-day';
import { previewFromMessages } from '../domain/welcome-message';
import {
  FREE_DAILY_QUESTION_LIMIT,
  emptyUsage,
  type AppendTurnRecord,
  type ConversationRecord,
  type ConversationRepository,
  type ConversationSummaryRecord,
  type CreateConversationRecord,
  type DailyUsageRecord,
  type ProgressConversationRecord,
  type QuestionEventRecord,
} from '../infrastructure/persistence/conversation.repository';

function cloneConversation(row: ConversationRecord): ConversationRecord {
  return {
    ...row,
    messages: row.messages.map((message) => ({ ...message })),
  };
}

/** In-memory ConversationRepository for unit tests. */
export class InMemoryConversationRepository implements ConversationRepository {
  conversations = new Map<string, ConversationRecord>();
  usage = new Map<string, DailyUsageRecord>();

  seed(conversation: ConversationRecord): void {
    this.conversations.set(conversation.id, cloneConversation(conversation));
  }

  seedUsage(userId: string, usage: DailyUsageRecord): void {
    this.usage.set(this.usageKey(userId, usage.date), { ...usage });
  }

  async listSummaries(studentId: string): Promise<ConversationSummaryRecord[]> {
    return [...this.conversations.values()]
      .filter((item) => item.studentId === studentId)
      .sort((a, b) => b.lastMessageAt.getTime() - a.lastMessageAt.getTime())
      .map((item) => ({
        id: item.id,
        subject: item.subject,
        title: item.title,
        preview: previewFromMessages(item.messages),
        updatedAt: item.updatedAt,
        messageCount: item.messages.filter(
          (message) => message.role !== 'system',
        ).length,
      }));
  }

  async findByIdForStudent(
    id: string,
    studentId: string,
  ): Promise<ConversationRecord | null> {
    const row = this.conversations.get(id);
    if (!row || row.studentId !== studentId) return null;
    return cloneConversation(row);
  }

  async create(input: CreateConversationRecord): Promise<ConversationRecord> {
    if (input.quota) {
      this.consumeQuota(input.quota);
    }
    const record: ConversationRecord = {
      id: input.id,
      studentId: input.studentId,
      subject: input.subject,
      title: input.title,
      createdAt: input.createdAt,
      updatedAt: input.lastMessageAt,
      lastMessageAt: input.lastMessageAt,
      messages: input.messages.map((message) => ({
        id: message.id,
        conversationId: input.id,
        role: message.role,
        content: message.content,
        createdAt: message.createdAt,
      })),
    };
    this.conversations.set(record.id, record);
    return cloneConversation(record);
  }

  async appendTurn(input: AppendTurnRecord): Promise<ConversationRecord> {
    const existing = this.conversations.get(input.conversationId);
    if (!existing) {
      throw new AiTutorDomainError('NOT_FOUND', 'گفتگو پیدا نشد.');
    }
    this.consumeQuota(input.quota);
    existing.title = input.title ?? existing.title;
    existing.lastMessageAt = input.lastMessageAt;
    existing.updatedAt = input.lastMessageAt;
    existing.messages.push(
      ...input.messages.map((message) => ({
        id: message.id,
        conversationId: existing.id,
        role: message.role,
        content: message.content,
        createdAt: message.createdAt,
      })),
    );
    return cloneConversation(existing);
  }

  async deleteForStudent(id: string, studentId: string): Promise<boolean> {
    const row = this.conversations.get(id);
    if (!row || row.studentId !== studentId) return false;
    this.conversations.delete(id);
    return true;
  }

  async listProgressConversations(
    studentId: string,
  ): Promise<ProgressConversationRecord[]> {
    return [...this.conversations.values()]
      .filter((item) => item.studentId === studentId)
      .sort((a, b) => b.lastMessageAt.getTime() - a.lastMessageAt.getTime())
      .map((item) => ({
        id: item.id,
        studentId: item.studentId,
        subject: item.subject,
        title: item.title,
        lastMessageAt: item.lastMessageAt,
        userMessageCount: item.messages.filter(
          (message) => message.role === 'user',
        ).length,
        assistantMessageCount: item.messages.filter(
          (message) => message.role === 'assistant',
        ).length,
      }));
  }

  async listQuestionEvents(
    studentIds: string[],
    since: Date,
  ): Promise<QuestionEventRecord[]> {
    const allowed = new Set(studentIds);
    const events: QuestionEventRecord[] = [];
    for (const conversation of this.conversations.values()) {
      if (!allowed.has(conversation.studentId)) continue;
      for (const message of conversation.messages) {
        if (message.role !== 'user' || message.createdAt < since) continue;
        events.push({
          studentId: conversation.studentId,
          conversationId: conversation.id,
          subject: conversation.subject,
          createdAt: message.createdAt,
        });
      }
    }
    return events.sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
    );
  }

  async getUsage(userId: string, day: Date): Promise<DailyUsageRecord> {
    const current = this.usage.get(this.usageKey(userId, dateToDayKey(day)));
    return current ? { ...current } : emptyUsage(day);
  }

  private consumeQuota(quota: {
    userId: string;
    day: Date;
    limit: number;
  }): void {
    const date = dateToDayKey(quota.day);
    const key = this.usageKey(quota.userId, date);
    const current = this.usage.get(key) ?? {
      date,
      used: 0,
      limit: quota.limit || FREE_DAILY_QUESTION_LIMIT,
    };
    if (current.used >= current.limit) {
      throw new AiTutorDomainError(
        'DAILY_LIMIT',
        `سهمیه رایگان امروز تمام شد (${current.limit} سوال). فردا دوباره تلاش کنید.`,
      );
    }
    this.usage.set(key, { ...current, used: current.used + 1 });
  }

  private usageKey(userId: string, date: string): string {
    return `${userId}:${date}`;
  }
}
