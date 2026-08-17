import { Module } from '@nestjs/common';
import { AuthGuard } from '../../common/auth';
import { BillingModule } from '../billing/billing.module';
import { ProfileModule } from '../profile/profile.module';
import { AiTutorFacade } from './application/ai-tutor.facade';
import { CreateConversationUseCase } from './application/create-conversation.use-case';
import { DeleteConversationUseCase } from './application/delete-conversation.use-case';
import { GetConversationUseCase } from './application/get-conversation.use-case';
import { GetDailyUsageUseCase } from './application/get-daily-usage.use-case';
import { GetProgressSignalsUseCase } from './application/get-progress-signals.use-case';
import { ListConversationsUseCase } from './application/list-conversations.use-case';
import { SendMessageUseCase } from './application/send-message.use-case';
import { LLM_PROVIDER } from './infrastructure/llm/llm.provider';
import { OpenAiCompatibleLlmProvider } from './infrastructure/llm/openai-compatible.llm.provider';
import { CONVERSATION_REPOSITORY } from './infrastructure/persistence/conversation.repository';
import { PrismaConversationRepository } from './infrastructure/persistence/prisma-conversation.repository';
import { AiTutorController } from './ai-tutor.controller';

@Module({
  imports: [ProfileModule, BillingModule],
  controllers: [AiTutorController],
  providers: [
    AuthGuard,
    {
      provide: CONVERSATION_REPOSITORY,
      useClass: PrismaConversationRepository,
    },
    {
      provide: LLM_PROVIDER,
      useClass: OpenAiCompatibleLlmProvider,
    },
    ListConversationsUseCase,
    GetConversationUseCase,
    GetDailyUsageUseCase,
    GetProgressSignalsUseCase,
    CreateConversationUseCase,
    SendMessageUseCase,
    DeleteConversationUseCase,
    AiTutorFacade,
  ],
  exports: [AiTutorFacade],
})
export class AiTutorModule {}
