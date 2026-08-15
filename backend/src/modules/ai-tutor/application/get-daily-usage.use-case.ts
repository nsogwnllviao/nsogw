import { Inject, Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/auth';
import { tehranDayDate } from '../domain/quota-day';
import {
  CONVERSATION_REPOSITORY,
  type ConversationRepository,
  type DailyUsageRecord,
} from '../infrastructure/persistence/conversation.repository';
import { assertStudent } from './student-access';

@Injectable()
export class GetDailyUsageUseCase {
  constructor(
    @Inject(CONVERSATION_REPOSITORY)
    private readonly conversations: ConversationRepository,
  ) {}

  async execute(authUser: AuthUser): Promise<DailyUsageRecord> {
    assertStudent(authUser);
    return this.conversations.getUsage(authUser.id, tehranDayDate());
  }
}
