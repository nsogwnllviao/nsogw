import { Inject, Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/auth';
import {
  CONVERSATION_REPOSITORY,
  type ConversationRepository,
  type ConversationSummaryRecord,
} from '../infrastructure/persistence/conversation.repository';
import { assertStudent } from './student-access';

@Injectable()
export class ListConversationsUseCase {
  constructor(
    @Inject(CONVERSATION_REPOSITORY)
    private readonly conversations: ConversationRepository,
  ) {}

  async execute(authUser: AuthUser): Promise<ConversationSummaryRecord[]> {
    assertStudent(authUser);
    return this.conversations.listSummaries(authUser.id);
  }
}
