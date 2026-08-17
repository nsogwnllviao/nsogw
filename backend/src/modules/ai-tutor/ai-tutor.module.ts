import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '../../common/auth';
import { BillingModule } from '../billing/billing.module';
import { MediaModule } from '../media/media.module';
import { ProfileModule } from '../profile/profile.module';
import { AiTutorFacade } from './application/ai-tutor.facade';
import { CreateConversationUseCase } from './application/create-conversation.use-case';
import { DeleteConversationUseCase } from './application/delete-conversation.use-case';
import { GetConversationUseCase } from './application/get-conversation.use-case';
import { GetDailyUsageUseCase } from './application/get-daily-usage.use-case';
import { GetProgressSignalsUseCase } from './application/get-progress-signals.use-case';
import { ListConversationsUseCase } from './application/list-conversations.use-case';
import { SendMessageUseCase } from './application/send-message.use-case';
import { UploadAttachmentUseCase } from './application/upload-attachment.use-case';
import { LLM_PROVIDER } from './infrastructure/llm/llm.provider';
import { OpenAiCompatibleLlmProvider } from './infrastructure/llm/openai-compatible.llm.provider';
import { GoogleVisionOcrProvider } from './infrastructure/ocr/google-vision.ocr.provider';
import { OCR_PROVIDER } from './infrastructure/ocr/ocr.provider';
import { TesseractOcrProvider } from './infrastructure/ocr/tesseract.ocr.provider';
import { CONVERSATION_REPOSITORY } from './infrastructure/persistence/conversation.repository';
import { PrismaConversationRepository } from './infrastructure/persistence/prisma-conversation.repository';
import { FakeOcrProvider } from './testing/fake-ocr.provider';
import { AiTutorController } from './ai-tutor.controller';

@Module({
  imports: [ProfileModule, BillingModule, MediaModule],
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
    {
      provide: OCR_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const nodeEnv = config.get<string>('app.nodeEnv') ?? 'development';
        const provider = config.get<string>('app.ocr.provider') ?? 'tesseract';
        const visionKey = (
          config.get<string>('app.ocr.googleVisionApiKey') ?? ''
        ).trim();
        if (nodeEnv === 'test' || provider === 'fake') {
          return new FakeOcrProvider();
        }
        if (provider === 'google-vision' && visionKey) {
          return new GoogleVisionOcrProvider(visionKey);
        }
        return new TesseractOcrProvider();
      },
    },
    ListConversationsUseCase,
    GetConversationUseCase,
    GetDailyUsageUseCase,
    GetProgressSignalsUseCase,
    CreateConversationUseCase,
    SendMessageUseCase,
    DeleteConversationUseCase,
    UploadAttachmentUseCase,
    AiTutorFacade,
  ],
  exports: [AiTutorFacade],
})
export class AiTutorModule {}
