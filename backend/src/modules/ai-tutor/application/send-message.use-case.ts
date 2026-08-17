import { Inject, Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/auth';
import { BillingFacade } from '../../billing/application/billing.facade';
import { ProfileFacade } from '../../profile/application/profile.facade';
import { AiTutorDomainError } from '../domain/ai-tutor.errors';
import {
  buildSocraticSystemPrompt,
  toLlmHistory,
} from '../domain/prompt-policy';
import { tehranDayDate } from '../domain/quota-day';
import { titleFromMessage } from '../domain/welcome-message';
import {
  LLM_PROVIDER,
  type LlmProvider,
} from '../infrastructure/llm/llm.provider';
import {
  CONVERSATION_REPOSITORY,
  assertQuotaAvailable,
  type ConversationRecord,
  type ConversationRepository,
} from '../infrastructure/persistence/conversation.repository';
import { toMessageInput } from './ids';
import { assertStudent } from './student-access';

const MAX_MESSAGE_LENGTH = 8000;

@Injectable()
export class SendMessageUseCase {
  constructor(
    @Inject(CONVERSATION_REPOSITORY)
    private readonly conversations: ConversationRepository,
    @Inject(LLM_PROVIDER)
    private readonly llm: LlmProvider,
    private readonly profiles: ProfileFacade,
    private readonly billing: BillingFacade,
  ) {}

  async execute(
    authUser: AuthUser,
    input: { conversationId: string; content: string },
  ): Promise<ConversationRecord> {
    assertStudent(authUser);

    const content = input.content.trim();
    if (!content) {
      throw new AiTutorDomainError('EMPTY', 'پیام خالی ارسال نکنید.');
    }
    if (content.length > MAX_MESSAGE_LENGTH) {
      throw new AiTutorDomainError('VALIDATION', 'پیام بیش از حد طولانی است.');
    }

    const conversation = await this.conversations.findByIdForStudent(
      input.conversationId,
      authUser.id,
    );
    if (!conversation) {
      throw new AiTutorDomainError('NOT_FOUND', 'گفتگو پیدا نشد.');
    }

    const now = new Date();
    const usage = await this.conversations.getUsage(
      authUser.id,
      tehranDayDate(now),
    );
    const entitlement = await this.billing.getEntitlement(authUser.id);
    const canUpgrade = entitlement.status !== 'active';
    const limit = entitlement.dailyQuestionLimit;
    assertQuotaAvailable({ ...usage, limit }, canUpgrade);

    const profile = await this.profiles.getProfile(authUser);
    const assistantContent = await this.llm.complete({
      messages: [
        {
          role: 'system',
          content: buildSocraticSystemPrompt({
            subject: conversation.subject,
            grade: profile.student?.grade ?? null,
            track: profile.student?.track ?? null,
          }),
        },
        ...toLlmHistory([
          ...conversation.messages.map((message) => ({
            role: message.role,
            content: message.content,
          })),
          { role: 'user' as const, content },
        ]),
      ],
    });

    const userCount = conversation.messages.filter(
      (message) => message.role === 'user',
    ).length;
    const title =
      userCount === 0
        ? titleFromMessage(content, conversation.subject)
        : conversation.title;

    const lastMessageAt = new Date();
    return this.conversations.appendTurn({
      conversationId: conversation.id,
      title,
      lastMessageAt,
      messages: [
        toMessageInput('user', content, now),
        toMessageInput('assistant', assistantContent, lastMessageAt),
      ],
      quota: {
        userId: authUser.id,
        day: tehranDayDate(now),
        limit,
        canUpgrade,
      },
    });
  }
}
