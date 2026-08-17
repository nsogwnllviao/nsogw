import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../prisma/prisma.service';
import { AiTutorDomainError } from '../../domain/ai-tutor.errors';
import { dateToDayKey } from '../../domain/quota-day';
import { previewFromMessages } from '../../domain/welcome-message';
import {
  dailyLimitMessage,
  emptyUsage,
  type AppendTurnRecord,
  type ChatMessageRecord,
  type ConversationRecord,
  type ConversationRepository,
  type ConversationSummaryRecord,
  type CreateConversationRecord,
  type DailyUsageRecord,
  type MessageRole,
  type ProgressConversationRecord,
  type QuestionEventRecord,
  type QuotaConsumeInput,
} from './conversation.repository';

type MessageRow = {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  createdAt: Date;
};

type ConversationRow = {
  id: string;
  studentId: string;
  subject: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
  lastMessageAt: Date;
  messages: MessageRow[];
};

@Injectable()
export class PrismaConversationRepository implements ConversationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listSummaries(studentId: string): Promise<ConversationSummaryRecord[]> {
    const rows = await this.prisma.conversation.findMany({
      where: { studentId },
      orderBy: { lastMessageAt: 'desc' },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            conversationId: true,
            role: true,
            content: true,
            createdAt: true,
          },
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      subject: row.subject,
      title: row.title,
      preview: previewFromMessages(row.messages),
      updatedAt: row.updatedAt,
      messageCount: row.messages.filter((item) => item.role !== 'system')
        .length,
    }));
  }

  async findByIdForStudent(
    id: string,
    studentId: string,
  ): Promise<ConversationRecord | null> {
    const row = await this.prisma.conversation.findFirst({
      where: { id, studentId },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    return row ? this.mapConversation(row) : null;
  }

  async create(input: CreateConversationRecord): Promise<ConversationRecord> {
    return this.prisma.$transaction(async (tx) => {
      if (input.quota) {
        await this.consumeQuota(tx, input.quota);
      }

      const row = await tx.conversation.create({
        data: {
          id: input.id,
          studentId: input.studentId,
          subject: input.subject,
          title: input.title,
          lastMessageAt: input.lastMessageAt,
          createdAt: input.createdAt,
          updatedAt: input.lastMessageAt,
          messages: {
            create: input.messages.map((message) => ({
              id: message.id,
              role: message.role,
              content: message.content,
              createdAt: message.createdAt,
            })),
          },
        },
        include: {
          messages: { orderBy: { createdAt: 'asc' } },
        },
      });

      return this.mapConversation(row);
    });
  }

  async appendTurn(input: AppendTurnRecord): Promise<ConversationRecord> {
    return this.prisma.$transaction(async (tx) => {
      await this.consumeQuota(tx, input.quota);

      await tx.message.createMany({
        data: input.messages.map((message) => ({
          id: message.id,
          conversationId: input.conversationId,
          role: message.role,
          content: message.content,
          createdAt: message.createdAt,
        })),
      });

      const row = await tx.conversation.update({
        where: { id: input.conversationId },
        data: {
          title: input.title,
          lastMessageAt: input.lastMessageAt,
          updatedAt: input.lastMessageAt,
        },
        include: {
          messages: { orderBy: { createdAt: 'asc' } },
        },
      });

      return this.mapConversation(row);
    });
  }

  async deleteForStudent(id: string, studentId: string): Promise<boolean> {
    const result = await this.prisma.conversation.deleteMany({
      where: { id, studentId },
    });
    return result.count > 0;
  }

  async listProgressConversations(
    studentId: string,
  ): Promise<ProgressConversationRecord[]> {
    const rows = await this.prisma.conversation.findMany({
      where: { studentId },
      orderBy: { lastMessageAt: 'desc' },
      include: {
        messages: { select: { role: true } },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      studentId: row.studentId,
      subject: row.subject,
      title: row.title,
      lastMessageAt: row.lastMessageAt,
      userMessageCount: row.messages.filter((item) => item.role === 'user')
        .length,
      assistantMessageCount: row.messages.filter(
        (item) => item.role === 'assistant',
      ).length,
    }));
  }

  async listQuestionEvents(
    studentIds: string[],
    since: Date,
  ): Promise<QuestionEventRecord[]> {
    if (studentIds.length === 0) return [];

    const rows = await this.prisma.message.findMany({
      where: {
        role: 'user',
        createdAt: { gte: since },
        conversation: { studentId: { in: studentIds } },
      },
      select: {
        createdAt: true,
        conversationId: true,
        conversation: { select: { studentId: true, subject: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    return rows.map((row) => ({
      studentId: row.conversation.studentId,
      conversationId: row.conversationId,
      subject: row.conversation.subject,
      createdAt: row.createdAt,
    }));
  }

  async getUsage(userId: string, day: Date): Promise<DailyUsageRecord> {
    const row = await this.prisma.usageQuota.findUnique({
      where: { userId_day: { userId, day } },
    });
    if (!row) return emptyUsage(day);
    return {
      date: dateToDayKey(row.day),
      used: row.aiQuestionsUsed,
      limit: row.aiQuestionsLimit,
    };
  }

  private async consumeQuota(
    tx: Pick<PrismaService, 'usageQuota'>,
    quota: QuotaConsumeInput,
  ): Promise<void> {
    const existing = await tx.usageQuota.findUnique({
      where: { userId_day: { userId: quota.userId, day: quota.day } },
    });
    const used = existing?.aiQuestionsUsed ?? 0;
    const limit = quota.limit;
    if (used >= limit) {
      throw new AiTutorDomainError(
        'DAILY_LIMIT',
        dailyLimitMessage(limit, quota.canUpgrade),
      );
    }

    await tx.usageQuota.upsert({
      where: { userId_day: { userId: quota.userId, day: quota.day } },
      create: {
        userId: quota.userId,
        day: quota.day,
        aiQuestionsUsed: 1,
        aiQuestionsLimit: quota.limit,
      },
      update: {
        aiQuestionsUsed: { increment: 1 },
        aiQuestionsLimit: quota.limit,
      },
    });
  }

  private mapConversation(row: ConversationRow): ConversationRecord {
    return {
      id: row.id,
      studentId: row.studentId,
      subject: row.subject,
      title: row.title,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      lastMessageAt: row.lastMessageAt,
      messages: row.messages.map((message) => this.mapMessage(message)),
    };
  }

  private mapMessage(row: MessageRow): ChatMessageRecord {
    return {
      id: row.id,
      conversationId: row.conversationId,
      role: row.role,
      content: row.content,
      createdAt: row.createdAt,
    };
  }
}
