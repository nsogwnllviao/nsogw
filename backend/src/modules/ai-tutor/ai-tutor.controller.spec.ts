import {
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { AuthGuard, AUTH_USER_KEY, type AuthUser } from '../../common/auth';
import { GetMyChildrenUseCase } from '../profile/application/get-my-children.use-case';
import { GetMyProfileUseCase } from '../profile/application/get-my-profile.use-case';
import { GetStudentSnapshotUseCase } from '../profile/application/get-student-snapshot.use-case';
import { ListCohortStudentIdsUseCase } from '../profile/application/list-cohort-student-ids.use-case';
import { ProfileFacade } from '../profile/application/profile.facade';
import { RequireLinkedChildUseCase } from '../profile/application/require-linked-child.use-case';
import { UpdateMyProfileUseCase } from '../profile/application/update-my-profile.use-case';
import { PROFILE_REPOSITORY } from '../profile/infrastructure/persistence/profile.repository';
import {
  InMemoryProfileRepository,
  makeParentUser,
  makeStudentUser,
} from '../profile/testing/in-memory-profile.repository';
import { BillingFacade } from '../billing/application/billing.facade';
import { FakeBillingFacade } from '../billing/testing/fake-billing.facade';
import { AiTutorFacade } from './application/ai-tutor.facade';
import { CreateConversationUseCase } from './application/create-conversation.use-case';
import { DeleteConversationUseCase } from './application/delete-conversation.use-case';
import { GetConversationUseCase } from './application/get-conversation.use-case';
import { GetDailyUsageUseCase } from './application/get-daily-usage.use-case';
import { GetProgressSignalsUseCase } from './application/get-progress-signals.use-case';
import { ListConversationsUseCase } from './application/list-conversations.use-case';
import { SendMessageUseCase } from './application/send-message.use-case';
import { AiTutorDomainError } from './domain/ai-tutor.errors';
import { LLM_PROVIDER } from './infrastructure/llm/llm.provider';
import { CONVERSATION_REPOSITORY } from './infrastructure/persistence/conversation.repository';
import { InMemoryConversationRepository } from './testing/in-memory-conversation.repository';
import { FakeLlmProvider } from './testing/fake-llm.provider';
import { AiTutorController } from './ai-tutor.controller';

class TestAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      headers: { authorization?: string };
      [AUTH_USER_KEY]?: AuthUser;
    }>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException();
    }
    const raw = header.slice('Bearer '.length).trim();
    const [id, role] = raw.split(':');
    if (!id || !role) throw new UnauthorizedException();
    request[AUTH_USER_KEY] = {
      id,
      role: role as AuthUser['role'],
      email: `${role}@novis.app`,
      status: 'active',
    };
    return true;
  }
}

const STUDENT_HEADER = 'Bearer 11111111-1111-1111-1111-111111111111:student';
const PARENT_HEADER = 'Bearer 22222222-2222-2222-2222-222222222222:parent';

describe('AiTutorController (http)', () => {
  let app: NestFastifyApplication;
  let llm: FakeLlmProvider;

  beforeEach(async () => {
    const profiles = new InMemoryProfileRepository();
    profiles.seed(
      makeStudentUser({
        status: 'active',
        student: {
          grade: 9,
          track: null,
          subjects: ['math'],
          inviteCode: 'NOVIS-9A2K',
          schoolName: null,
          birthYear: null,
          profileCompletedAt: new Date(),
        },
      }),
    );
    profiles.seed(makeParentUser({ status: 'active' }));

    llm = new FakeLlmProvider();
    llm.replies = ['یک قدم کوچک بردار: مجهول چیست؟'];

    const moduleRef = await Test.createTestingModule({
      controllers: [AiTutorController],
      providers: [
        {
          provide: CONVERSATION_REPOSITORY,
          useClass: InMemoryConversationRepository,
        },
        { provide: LLM_PROVIDER, useValue: llm },
        { provide: PROFILE_REPOSITORY, useValue: profiles },
        GetMyProfileUseCase,
        UpdateMyProfileUseCase,
        GetMyChildrenUseCase,
        GetStudentSnapshotUseCase,
        ListCohortStudentIdsUseCase,
        RequireLinkedChildUseCase,
        ProfileFacade,
        { provide: BillingFacade, useValue: new FakeBillingFacade() },
        ListConversationsUseCase,
        GetConversationUseCase,
        GetDailyUsageUseCase,
        GetProgressSignalsUseCase,
        CreateConversationUseCase,
        SendMessageUseCase,
        DeleteConversationUseCase,
        AiTutorFacade,
      ],
    })
      .overrideGuard(AuthGuard)
      .useClass(TestAuthGuard)
      .compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /conversations requires auth', async () => {
    const response = await app.inject({ method: 'GET', url: '/conversations' });
    expect(response.statusCode).toBe(401);
  });

  it('forbids parents from listing conversations', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/conversations',
      headers: { authorization: PARENT_HEADER },
    });
    expect(response.statusCode).toBe(403);
    expect(JSON.parse(response.payload)).toMatchObject({ code: 'FORBIDDEN' });
  });

  it('creates, lists, loads, replies, and deletes a conversation', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/conversations',
      headers: { authorization: STUDENT_HEADER },
      payload: { subject: 'math', firstMessage: 'معادله درجه دو؟' },
    });
    expect(created.statusCode).toBe(201);
    const body = JSON.parse(created.payload) as {
      id: string;
      userId: string;
      messages: Array<{ content: string }>;
    };
    expect(body.userId).toBe('11111111-1111-1111-1111-111111111111');
    expect(body.messages).toHaveLength(3);
    expect(body.messages[2].content).toContain('مجهول');

    const list = await app.inject({
      method: 'GET',
      url: '/conversations',
      headers: { authorization: STUDENT_HEADER },
    });
    expect(list.statusCode).toBe(200);
    expect(JSON.parse(list.payload)).toHaveLength(1);

    const quota = await app.inject({
      method: 'GET',
      url: '/conversations/quota',
      headers: { authorization: STUDENT_HEADER },
    });
    expect(JSON.parse(quota.payload)).toMatchObject({
      used: 1,
      limit: 10,
      planCode: 'free',
    });

    const loaded = await app.inject({
      method: 'GET',
      url: `/conversations/${body.id}`,
      headers: { authorization: STUDENT_HEADER },
    });
    expect(loaded.statusCode).toBe(200);

    llm.replies = ['حدس خودت را بگو.'];
    const sent = await app.inject({
      method: 'POST',
      url: `/conversations/${body.id}/messages`,
      headers: { authorization: STUDENT_HEADER },
      payload: { content: 'x همان مجهول است' },
    });
    expect(sent.statusCode).toBe(200);
    const sentBody = JSON.parse(sent.payload) as {
      messages: unknown[];
    };
    expect(sentBody.messages).toHaveLength(5);

    const removed = await app.inject({
      method: 'DELETE',
      url: `/conversations/${body.id}`,
      headers: { authorization: STUDENT_HEADER },
    });
    expect(removed.statusCode).toBe(204);
  });

  it('returns 400 for an invalid subject', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/conversations',
      headers: { authorization: STUDENT_HEADER },
      payload: { subject: 'not-a-subject' },
    });
    expect(response.statusCode).toBe(400);
  });

  it('returns 503 when the LLM is unavailable', async () => {
    llm.failWith = new AiTutorDomainError(
      'LLM_UNAVAILABLE',
      'سرویس معلم هوشمند پیکربندی نشده است. لطفاً بعداً تلاش کنید.',
    );

    const response = await app.inject({
      method: 'POST',
      url: '/conversations',
      headers: { authorization: STUDENT_HEADER },
      payload: { subject: 'math', firstMessage: 'کمک' },
    });
    expect(response.statusCode).toBe(503);
    expect(JSON.parse(response.payload)).toMatchObject({
      code: 'LLM_UNAVAILABLE',
    });
  });
});
