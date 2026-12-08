import { randomUUID } from 'crypto';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { AppModule } from '../src/app.module';
import { MAILER } from '../src/modules/mail/domain/mailer';
import { InMemoryMailer } from '../src/modules/mail/testing/in-memory.mailer';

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
        acceptedTerms: true,
        parentalConsent: true,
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
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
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

  it('does not reveal whether an email has an account on password reset', async () => {
    const missing = await inject('POST', `${API}/auth/password/reset`, {
      payload: { email: `missing-${randomUUID()}@novis.test` },
    });
    const existing = await inject('POST', `${API}/auth/password/reset`, {
      payload: { email },
    });
    expect(missing.statusCode).toBe(200);
    expect(existing.statusCode).toBe(200);
    expect(JSON.parse(missing.payload)).toEqual({ ok: true });
    expect(JSON.parse(existing.payload)).toEqual({ ok: true });
  });

  it('blocks checkout until email is verified, then allows reset after verify', async () => {
    const mailer = app.get<InMemoryMailer>(MAILER);
    const verifyToken = tokenFromMail(mailer, '/verify-email');

    const blocked = await inject('POST', `${API}/billing/checkout`, {
      token: accessToken,
      payload: { planCode: 'student_monthly', acceptedTerms: true },
    });
    expect(blocked.statusCode).toBe(403);
    expect(JSON.parse(blocked.payload)).toMatchObject({
      code: 'EMAIL_NOT_VERIFIED',
    });

    const verified = await inject('POST', `${API}/auth/email/verify`, {
      payload: { token: verifyToken },
    });
    expect(verified.statusCode).toBe(200);

    const checkout = await inject('POST', `${API}/billing/checkout`, {
      token: accessToken,
      payload: { planCode: 'student_monthly', acceptedTerms: true },
    });
    expect(checkout.statusCode).toBe(201);
    const checkoutBody = JSON.parse(checkout.payload) as { paymentId: string };
    const settled = await inject('POST', `${API}/billing/sandbox/complete`, {
      token: accessToken,
      payload: { paymentId: checkoutBody.paymentId },
    });
    expect(settled.statusCode).toBe(200);
    const settledBody = JSON.parse(settled.payload) as {
      receipt: {
        amountToman: number;
        authority: string;
        refId: string;
        planCode: string;
      };
    };
    expect(settledBody.receipt).toMatchObject({
      amountToman: 700_000,
      planCode: 'student_monthly',
    });

    const receipt = await inject('GET', `${API}/billing/receipt`, {
      token: accessToken,
    });
    expect(receipt.statusCode).toBe(200);
    const receiptBody = JSON.parse(receipt.payload) as {
      receipt: {
        amountToman: number;
        authority: string;
        refId: string;
        planCode: string;
      };
    };
    expect(receiptBody.receipt).toEqual(settledBody.receipt);
    const receiptMail = mailer.sent.find((item) =>
      item.subject.includes('رسید پرداخت'),
    );
    expect(receiptMail?.text).toContain('۷۰۰٬۰۰۰ تومان');
    expect(receiptMail?.text).toContain(receiptBody.receipt.authority);
    expect(receiptMail?.text).toContain(receiptBody.receipt.refId);

    mailer.clear();
    const resetRequest = await inject('POST', `${API}/auth/password/reset`, {
      payload: { email },
    });
    expect(resetRequest.statusCode).toBe(200);
    const resetToken = tokenFromMail(mailer, '/reset-password');

    const confirmed = await inject(
      'POST',
      `${API}/auth/password/reset/confirm`,
      {
        payload: { token: resetToken, password: 'ci-pass-5678' },
      },
    );
    expect(confirmed.statusCode).toBe(200);

    const oldLogin = await inject('POST', `${API}/auth/login`, {
      payload: { email, password: 'ci-pass-1234' },
    });
    expect(oldLogin.statusCode).toBe(401);

    const newLogin = await inject('POST', `${API}/auth/login`, {
      payload: { email, password: 'ci-pass-5678' },
    });
    expect(newLogin.statusCode).toBe(200);
  });

  it('logs a study session and exposes it in stats and the desktop aggregate', async () => {
    const startedAt = new Date().toISOString();
    const created = await inject('POST', `${API}/study/sessions`, {
      token: accessToken,
      payload: {
        subject: 'math',
        topic: 'معادله درجه دو',
        startedAt,
        durationMinutes: 45,
        focusScore: 4,
        source: 'manual',
      },
    });
    expect(created.statusCode).toBe(201);
    const createdBody = JSON.parse(created.payload) as {
      session: { id: string; durationMinutes: number; studentId: string };
      overlapWarning: boolean;
    };
    expect(createdBody.session.durationMinutes).toBe(45);
    expect(createdBody.overlapWarning).toBe(false);

    const timer = await inject('POST', `${API}/study/sessions`, {
      token: accessToken,
      payload: {
        subject: 'physics',
        startedAt: new Date(Date.now() - 25 * 60_000).toISOString(),
        durationMinutes: 25,
        source: 'timer',
      },
    });
    expect(timer.statusCode).toBe(201);
    expect(
      (JSON.parse(timer.payload) as { session: { source: string } }).session
        .source,
    ).toBe('timer');

    const listed = await inject('GET', `${API}/study/sessions`, {
      token: accessToken,
    });
    expect(listed.statusCode).toBe(200);
    const listBody = JSON.parse(listed.payload) as {
      items: { id: string }[];
      totalMinutes: number;
    };
    expect(
      listBody.items.some((item) => item.id === createdBody.session.id),
    ).toBe(true);
    expect(listBody.totalMinutes).toBeGreaterThanOrEqual(70);

    const stats = await inject('GET', `${API}/study/stats?range=week`, {
      token: accessToken,
    });
    expect(stats.statusCode).toBe(200);
    const statsBody = JSON.parse(stats.payload) as {
      totalMinutes: number;
      todayMinutes: number;
      daily: { date: string; minutes: number }[];
    };
    expect(statsBody.totalMinutes).toBeGreaterThanOrEqual(45);
    expect(statsBody.todayMinutes).toBeGreaterThanOrEqual(45);
    expect(statsBody.daily).toHaveLength(7);

    const desktop = await inject('GET', `${API}/dashboard/desktop`, {
      token: accessToken,
    });
    expect(desktop.statusCode).toBe(200);
    const desktopBody = JSON.parse(desktop.payload) as {
      widgets: {
        studyToday: { minutes: number; weekMinutes: number } | null;
      };
      availability: { studyToday: string };
      prefs: { widgets: unknown[] };
    };
    expect(desktopBody.widgets.studyToday?.minutes).toBeGreaterThanOrEqual(45);
    expect(desktopBody.widgets.studyToday?.weekMinutes).toBeGreaterThanOrEqual(
      45,
    );
    expect(desktopBody.availability.studyToday).toBe('ok');
    expect(desktopBody.prefs.widgets).toHaveLength(11);

    const patched = await inject('PATCH', `${API}/me/study-target`, {
      token: accessToken,
      payload: { weeklyStudyTargetMinutes: 700 },
    });
    expect(patched.statusCode).toBe(200);
    expect(JSON.parse(patched.payload)).toEqual({
      weeklyStudyTargetMinutes: 700,
    });
    const badTarget = await inject('PATCH', `${API}/me/study-target`, {
      token: accessToken,
      payload: { weeklyStudyTargetMinutes: 30 },
    });
    expect(badTarget.statusCode).toBe(400);

    const updatedStats = await inject('GET', `${API}/study/stats?range=week`, {
      token: accessToken,
    });
    expect(
      (JSON.parse(updatedStats.payload) as { targetMinutes: number })
        .targetMinutes,
    ).toBe(700);
  }, 30_000);

  it('does not let another student read or change a study session', async () => {
    const otherEmail = `e2e-other-${randomUUID()}@novis.test`;
    const registered = await inject('POST', `${API}/auth/register`, {
      payload: {
        email: otherEmail,
        password: 'ci-pass-1234',
        fullName: 'دانشآموز دوم',
        role: 'student',
        acceptedTerms: true,
        parentalConsent: true,
      },
    });
    expect(registered.statusCode).toBe(201);
    const otherToken = (JSON.parse(registered.payload) as AuthBody).accessToken;

    const created = await inject('POST', `${API}/study/sessions`, {
      token: accessToken,
      payload: {
        subject: 'science',
        startedAt: new Date().toISOString(),
        durationMinutes: 20,
      },
    });
    expect(created.statusCode).toBe(201);
    const id = (JSON.parse(created.payload) as { session: { id: string } })
      .session.id;

    const patched = await inject('PATCH', `${API}/study/sessions/${id}`, {
      token: otherToken,
      payload: { durationMinutes: 90 },
    });
    expect(patched.statusCode).toBe(404);
    expect(JSON.parse(patched.payload)).toMatchObject({ code: 'NOT_FOUND' });

    const removed = await inject('DELETE', `${API}/study/sessions/${id}`, {
      token: otherToken,
    });
    expect(removed.statusCode).toBe(404);

    const anonymous = await inject('GET', `${API}/study/sessions`, {});
    expect(anonymous.statusCode).toBe(401);
  }, 30_000);

  it('refuses register and checkout without legal consent', async () => {
    const denied = await inject('POST', `${API}/auth/register`, {
      payload: {
        email: `e2e-legal-${randomUUID()}@novis.test`,
        password: 'ci-pass-1234',
        fullName: 'بدون رضایت',
        role: 'student',
        acceptedTerms: true,
      },
    });
    expect(denied.statusCode).toBe(403);
    expect(JSON.parse(denied.payload)).toMatchObject({
      code: 'PARENTAL_CONSENT_REQUIRED',
    });

    const noTerms = await inject('POST', `${API}/auth/register`, {
      payload: {
        email: `e2e-legal-${randomUUID()}@novis.test`,
        password: 'ci-pass-1234',
        fullName: 'بدون قوانین',
        role: 'parent',
        acceptedTerms: false,
      },
    });
    expect(noTerms.statusCode).toBe(403);
    expect(JSON.parse(noTerms.payload)).toMatchObject({
      code: 'TERMS_NOT_ACCEPTED',
    });

    const checkout = await inject('POST', `${API}/billing/checkout`, {
      token: accessToken,
      payload: { planCode: 'student_monthly', acceptedTerms: false },
    });
    expect(checkout.statusCode).toBe(403);
    expect(JSON.parse(checkout.payload)).toMatchObject({
      code: 'TERMS_NOT_ACCEPTED',
    });
  });
});

function tokenFromMail(mailer: InMemoryMailer, path: string): string {
  const blob = mailer.sent.map((item) => item.text).join('\n');
  const match = blob.match(new RegExp(`${path}\\?token=([^\\s]+)`));
  if (!match?.[1]) {
    throw new Error(
      `No ${path} token in mailer (${mailer.sent.length} messages)`,
    );
  }
  return decodeURIComponent(match[1]);
}
