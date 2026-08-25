import { randomUUID } from 'crypto';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { AppModule } from '../src/app.module';

const API = '/api/v1';

type AuthBody = {
  accessToken: string;
  refreshToken: string;
  user: { id: string; role: string; email: string };
};

describe('Novis API (e2e)', () => {
  let app: NestFastifyApplication;
  let accessToken: string;
  let email: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter({ logger: false }),
    );
    app.setGlobalPrefix('api/v1', { exclude: ['health', 'ready'] });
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

    email = `e2e-${randomUUID()}@novis.test`;
    const registered = await app.inject({
      method: 'POST',
      url: `${API}/auth/register`,
      payload: {
        email,
        password: 'ci-pass-1234',
        fullName: 'آوا آزمون',
        role: 'student',
      },
    });
    if (registered.statusCode !== 201) {
      throw new Error(
        `e2e register failed (${registered.statusCode}): ${registered.payload}`,
      );
    }
    const created = JSON.parse(registered.payload) as AuthBody;
    accessToken = created.accessToken;
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  async function inject(
    method: 'GET' | 'POST',
    url: string,
    options?: { token?: string; payload?: Record<string, unknown> },
  ) {
    return app.inject({
      method,
      url,
      headers: options?.token
        ? { authorization: `Bearer ${options.token}` }
        : undefined,
      payload: options?.payload,
    });
  }

  it('GET /health is live without the API prefix', async () => {
    const response = await inject('GET', '/health');
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.payload) as {
      status: string;
      service: string;
    };
    expect(body.status).toBe('ok');
    expect(body.service).toBe('novis-api');
  });

  it('GET /ready confirms Postgres', async () => {
    const response = await inject('GET', '/ready');
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.payload) as {
      status: string;
      checks: { database: string };
    };
    expect(body.status).toBe('ready');
    expect(body.checks.database).toBe('up');
  });

  it('rejects unauthenticated profile access', async () => {
    const response = await inject('GET', `${API}/me`);
    expect(response.statusCode).toBe(401);
  });

  it('logs in and reads the student profile', async () => {
    const loggedIn = await inject('POST', `${API}/auth/login`, {
      payload: { email, password: 'ci-pass-1234' },
    });
    expect(loggedIn.statusCode).toBe(200);
    const session = JSON.parse(loggedIn.payload) as AuthBody;
    expect(session.accessToken.length).toBeGreaterThan(16);
    expect(session.user.email).toBe(email);

    const me = await inject('GET', `${API}/me`, { token: session.accessToken });
    expect(me.statusCode).toBe(200);
    const profile = JSON.parse(me.payload) as {
      email: string;
      role: string;
    };
    expect(profile.email).toBe(email);
    expect(profile.role).toBe('student');
  });

  it('serves empty student surfaces after registration', async () => {
    const conversations = await inject('GET', `${API}/conversations`, {
      token: accessToken,
    });
    expect(conversations.statusCode).toBe(200);
    const conversationList = JSON.parse(conversations.payload) as unknown[];
    expect(conversationList).toEqual([]);

    const quota = await inject('GET', `${API}/conversations/quota`, {
      token: accessToken,
    });
    expect(quota.statusCode).toBe(200);

    const plans = await inject('GET', `${API}/billing/plans`, {
      token: accessToken,
    });
    expect(plans.statusCode).toBe(200);
    const planList = JSON.parse(plans.payload) as Array<{ code: string }>;
    expect(planList.some((plan) => plan.code === 'student_monthly')).toBe(true);

    const exams = await inject('GET', `${API}/exams`, { token: accessToken });
    expect(exams.statusCode).toBe(200);

    const examQuota = await inject('GET', `${API}/exams/quota`, {
      token: accessToken,
    });
    expect(examQuota.statusCode).toBe(200);

    const tasks = await inject('GET', `${API}/tasks`, { token: accessToken });
    expect(tasks.statusCode).toBe(200);

    const bank = await inject('GET', `${API}/question-bank`, {
      token: accessToken,
    });
    expect(bank.statusCode).toBe(200);

    const dashboard = await inject('GET', `${API}/dashboard/student`, {
      token: accessToken,
    });
    expect(dashboard.statusCode).toBe(200);
  });
});
