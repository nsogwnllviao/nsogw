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
import { AiTutorFacade } from '../ai-tutor/application/ai-tutor.facade';
import { CreateConversationUseCase } from '../ai-tutor/application/create-conversation.use-case';
import { DeleteConversationUseCase } from '../ai-tutor/application/delete-conversation.use-case';
import { GetConversationUseCase } from '../ai-tutor/application/get-conversation.use-case';
import { GetDailyUsageUseCase } from '../ai-tutor/application/get-daily-usage.use-case';
import { GetProgressSignalsUseCase } from '../ai-tutor/application/get-progress-signals.use-case';
import { ListConversationsUseCase } from '../ai-tutor/application/list-conversations.use-case';
import { SendMessageUseCase } from '../ai-tutor/application/send-message.use-case';
import { UploadAttachmentUseCase } from '../ai-tutor/application/upload-attachment.use-case';
import { LLM_PROVIDER } from '../ai-tutor/infrastructure/llm/llm.provider';
import { OCR_PROVIDER } from '../ai-tutor/infrastructure/ocr/ocr.provider';
import { CONVERSATION_REPOSITORY } from '../ai-tutor/infrastructure/persistence/conversation.repository';
import { FakeLlmProvider } from '../ai-tutor/testing/fake-llm.provider';
import { FakeOcrProvider } from '../ai-tutor/testing/fake-ocr.provider';
import { BillingFacade } from '../billing/application/billing.facade';
import { FakeBillingFacade } from '../billing/testing/fake-billing.facade';
import { InMemoryConversationRepository } from '../ai-tutor/testing/in-memory-conversation.repository';
import { MediaFacade } from '../media/application/media.facade';
import { OBJECT_STORAGE } from '../media/infrastructure/object-storage';
import { InMemoryObjectStorage } from '../media/testing/in-memory-object-storage';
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
import { AnalyticsFacade } from './application/analytics.facade';
import { AssembleProgressUseCase } from './application/assemble-progress.use-case';
import { GetParentDashboardUseCase } from './application/get-parent-dashboard.use-case';
import { GetStudentDashboardUseCase } from './application/get-student-dashboard.use-case';
import { GetWeeklyReportPdfUseCase } from './application/get-weekly-report-pdf.use-case';
import { DashboardController } from './dashboard.controller';
import { ReportsController } from './reports.controller';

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

const STUDENT_ID = '11111111-1111-1111-1111-111111111111';
const PARENT_ID = '22222222-2222-2222-2222-222222222222';
const STUDENT_HEADER = `Bearer ${STUDENT_ID}:student`;
const PARENT_HEADER = `Bearer ${PARENT_ID}:parent`;
const NOW = new Date('2026-08-15T10:00:00.000Z');

describe('Analytics HTTP', () => {
  let app: NestFastifyApplication;
  let conversations: InMemoryConversationRepository;

  beforeEach(async () => {
    const profiles = new InMemoryProfileRepository();
    conversations = new InMemoryConversationRepository();
    profiles.seed(
      makeStudentUser({
        status: 'active',
        fullName: 'آوا محمدی',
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
    await new UpdateMyProfileUseCase(profiles).execute(
      {
        id: PARENT_ID,
        role: 'parent',
        email: 'parent@novis.app',
        status: 'active',
      },
      { fullName: 'سارا محمدی', childInviteCode: 'NOVIS-9A2K' },
    );

    conversations.seed({
      id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      studentId: STUDENT_ID,
      subject: 'math',
      title: 'معادله درجه دو',
      createdAt: NOW,
      updatedAt: NOW,
      lastMessageAt: NOW,
      messages: [
        {
          id: 'm1',
          conversationId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
          role: 'user',
          content: 'دلتا چیست؟',
          createdAt: NOW,
          attachments: [],
        },
        {
          id: 'm2',
          conversationId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
          role: 'assistant',
          content: 'یک قدم کوچک',
          createdAt: NOW,
          attachments: [],
        },
      ],
    });

    const moduleRef = await Test.createTestingModule({
      controllers: [DashboardController, ReportsController],
      providers: [
        { provide: PROFILE_REPOSITORY, useValue: profiles },
        { provide: CONVERSATION_REPOSITORY, useValue: conversations },
        { provide: LLM_PROVIDER, useValue: new FakeLlmProvider() },
        { provide: OCR_PROVIDER, useClass: FakeOcrProvider },
        { provide: OBJECT_STORAGE, useClass: InMemoryObjectStorage },
        MediaFacade,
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
        UploadAttachmentUseCase,
        AiTutorFacade,
        AssembleProgressUseCase,
        GetStudentDashboardUseCase,
        GetParentDashboardUseCase,
        GetWeeklyReportPdfUseCase,
        AnalyticsFacade,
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

  it('requires auth for the student dashboard', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/dashboard/student',
    });
    expect(response.statusCode).toBe(401);
  });

  it('returns the student dashboard', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/dashboard/student',
      headers: { authorization: STUDENT_HEADER },
    });
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.payload) as {
      studentId: string;
      questionsThisWeek: number;
    };
    expect(body.studentId).toBe(STUDENT_ID);
    expect(body.questionsThisWeek).toBeGreaterThanOrEqual(1);
  });

  it('forbids parents from the student dashboard', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/dashboard/student',
      headers: { authorization: PARENT_HEADER },
    });
    expect(response.statusCode).toBe(403);
  });

  it('returns the parent dashboard for a linked child', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/dashboard/parent/${STUDENT_ID}`,
      headers: { authorization: PARENT_HEADER },
    });
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.payload) as {
      parentId: string;
      child: { id: string };
      weeklyReport: { fileName: string };
    };
    expect(body.parentId).toBe(PARENT_ID);
    expect(body.child.id).toBe(STUDENT_ID);
    expect(body.weeklyReport.fileName).toMatch(/\.pdf$/);
  });

  it('downloads a weekly PDF for the student', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/reports/weekly/${STUDENT_ID}`,
      headers: { authorization: STUDENT_HEADER },
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('application/pdf');
    expect(response.rawPayload.subarray(0, 4).toString()).toBe('%PDF');
  }, 15_000);
});
