import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/auth';
import type {
  ConversationRecord,
  ConversationSummaryRecord,
  DailyUsageRecord,
} from '../infrastructure/persistence/conversation.repository';
import { CreateConversationUseCase } from './create-conversation.use-case';
import { DeleteConversationUseCase } from './delete-conversation.use-case';
import { GetConversationUseCase } from './get-conversation.use-case';
import { GetDailyUsageUseCase } from './get-daily-usage.use-case';
import { ListConversationsUseCase } from './list-conversations.use-case';
import { SendMessageUseCase } from './send-message.use-case';

@Injectable()
export class AiTutorFacade {
  constructor(
    private readonly listConversations: ListConversationsUseCase,
    private readonly getConversation: GetConversationUseCase,
    private readonly getDailyUsage: GetDailyUsageUseCase,
    private readonly createConversation: CreateConversationUseCase,
    private readonly sendMessage: SendMessageUseCase,
    private readonly deleteConversation: DeleteConversationUseCase,
  ) {}

  list(authUser: AuthUser): Promise<ConversationSummaryRecord[]> {
    return this.listConversations.execute(authUser);
  }

  getById(authUser: AuthUser, id: string): Promise<ConversationRecord> {
    return this.getConversation.execute(authUser, id);
  }

  quota(authUser: AuthUser): Promise<DailyUsageRecord> {
    return this.getDailyUsage.execute(authUser);
  }

  create(
    authUser: AuthUser,
    input: { subject: string; firstMessage?: string },
  ): Promise<ConversationRecord> {
    return this.createConversation.execute(authUser, input);
  }

  send(
    authUser: AuthUser,
    conversationId: string,
    content: string,
  ): Promise<ConversationRecord> {
    return this.sendMessage.execute(authUser, { conversationId, content });
  }

  remove(authUser: AuthUser, id: string): Promise<void> {
    return this.deleteConversation.execute(authUser, id);
  }
}
