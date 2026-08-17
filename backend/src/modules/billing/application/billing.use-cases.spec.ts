import { ConfigService } from '@nestjs/config';
import type { AuthUser } from '../../../common/auth';
import { GetMyChildrenUseCase } from '../../profile/application/get-my-children.use-case';
import { GetMyProfileUseCase } from '../../profile/application/get-my-profile.use-case';
import { GetStudentSnapshotUseCase } from '../../profile/application/get-student-snapshot.use-case';
import { ListCohortStudentIdsUseCase } from '../../profile/application/list-cohort-student-ids.use-case';
import { ProfileFacade } from '../../profile/application/profile.facade';
import { RequireLinkedChildUseCase } from '../../profile/application/require-linked-child.use-case';
import { UpdateMyProfileUseCase } from '../../profile/application/update-my-profile.use-case';
import {
  InMemoryProfileRepository,
  makeParentUser,
  makeStudentUser,
} from '../../profile/testing/in-memory-profile.repository';
import { FakePaymentGateway } from '../infrastructure/payment/fake.gateway';
import { InMemoryBillingRepository } from '../testing/in-memory-billing.repository';
import { BillingFacade } from './billing.facade';
import { CompletePaymentUseCase } from './complete-payment.use-case';
import { CompleteSandboxPaymentUseCase } from './complete-sandbox-payment.use-case';
import { GetEntitlementUseCase } from './get-entitlement.use-case';
import { GetQuotaEntitlementUseCase } from './get-quota-entitlement.use-case';
import { GetSubscriptionUseCase } from './get-subscription.use-case';
import { ListPlansUseCase } from './list-plans.use-case';
import { StartCheckoutUseCase } from './start-checkout.use-case';

const STUDENT_ID = '11111111-1111-1111-1111-111111111111';
const PARENT_ID = '22222222-2222-2222-2222-222222222222';
const OTHER_ID = '44444444-4444-4444-4444-444444444444';

function studentAuth(id = STUDENT_ID): AuthUser {
  return {
    id,
    role: 'student',
    email: 'student@novis.app',
    status: 'active',
  };
}

function parentAuth(): AuthUser {
  return {
    id: PARENT_ID,
    role: 'parent',
    email: 'parent@novis.app',
    status: 'active',
  };
}

function testConfig(overrides: Record<string, unknown> = {}): ConfigService {
  const map: Record<string, unknown> = {
    'app.nodeEnv': 'test',
    'app.apiPrefix': 'api/v1',
    'app.billing.provider': 'fake',
    'app.billing.apiPublicUrl': 'http://localhost:3001',
    'app.billing.appPublicUrl': 'http://localhost:3000',
    ...overrides,
  };
  return {
    get: (key: string) => map[key],
    getOrThrow: (key: string) => {
      if (map[key] == null) throw new Error(`missing ${key}`);
      return map[key];
    },
  } as ConfigService;
}

function seedFamily(profiles: InMemoryProfileRepository): void {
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
  profiles.seed(
    makeStudentUser({
      id: OTHER_ID,
      email: 'other@novis.app',
      status: 'active',
      student: {
        grade: 8,
        track: null,
        subjects: ['math'],
        inviteCode: 'NOVIS-OTHR',
        schoolName: null,
        birthYear: null,
        profileCompletedAt: new Date(),
      },
    }),
  );
}

function buildFacade(profiles = new InMemoryProfileRepository()) {
  const repo = new InMemoryBillingRepository();
  const gateway = new FakePaymentGateway('http://localhost:3001', 'api/v1');
  const config = testConfig();
  const profileFacade = new ProfileFacade(
    new GetMyProfileUseCase(profiles),
    new UpdateMyProfileUseCase(profiles),
    new GetMyChildrenUseCase(profiles),
    new GetStudentSnapshotUseCase(profiles),
    new ListCohortStudentIdsUseCase(profiles),
    new RequireLinkedChildUseCase(profiles),
  );
  const entitlements = new GetEntitlementUseCase(repo);
  const completePayment = new CompletePaymentUseCase(repo, gateway);
  const facade = new BillingFacade(
    new ListPlansUseCase(),
    new StartCheckoutUseCase(repo, gateway, profileFacade, config),
    new GetSubscriptionUseCase(profileFacade, entitlements),
    new GetQuotaEntitlementUseCase(profileFacade, entitlements),
    entitlements,
    completePayment,
    new CompleteSandboxPaymentUseCase(repo, completePayment, config),
  );
  return { facade, repo, profiles };
}

describe('Billing use cases', () => {
  let profiles: InMemoryProfileRepository;
  let facade: BillingFacade;

  beforeEach(() => {
    profiles = new InMemoryProfileRepository();
    seedFamily(profiles);
    ({ facade } = buildFacade(profiles));
  });

  it('lists purchasable student plans', () => {
    expect(facade.listPlans().map((plan) => plan.code)).toEqual([
      'student_monthly',
      'student_yearly',
    ]);
  });

  it('lets a student checkout and activate a monthly plan via sandbox', async () => {
    const checkout = await facade.checkout(studentAuth(), {
      planCode: 'student_monthly',
    });
    expect(checkout.amountToman).toBe(700_000);
    expect(checkout.provider).toBe('fake');
    expect(checkout.authority.startsWith('fake:')).toBe(true);

    const paid = await facade.completeSandbox(studentAuth(), {
      paymentId: checkout.paymentId,
    });
    expect(paid.status).toBe('paid');
    expect(paid.alreadyProcessed).toBe(false);
    expect(paid.subscription?.planCode).toBe('student_monthly');
    expect(paid.subscription?.dailyQuestionLimit).toBe(50);

    const entitlement = await facade.getSubscription(studentAuth());
    expect(entitlement.status).toBe('active');
    expect(await facade.getDailyQuestionLimit(STUDENT_ID)).toBe(50);
  });

  it('does not extend the subscription twice for the same authority', async () => {
    const checkout = await facade.checkout(studentAuth(), {
      planCode: 'student_monthly',
    });
    const first = await facade.completePayment({
      authority: checkout.authority,
      status: 'OK',
    });
    const second = await facade.completePayment({
      authority: checkout.authority,
      status: 'OK',
    });

    expect(first.alreadyProcessed).toBe(false);
    expect(second.alreadyProcessed).toBe(true);
    expect(second.subscription?.endsAt?.getTime()).toBe(
      first.subscription?.endsAt?.getTime(),
    );
    expect(await facade.getDailyQuestionLimit(STUDENT_ID)).toBe(50);
  });

  it('lets a parent checkout for a linked child', async () => {
    await profiles.saveParentProfile({
      userId: PARENT_ID,
      fullName: 'سارا',
      phone: null,
      childStudentId: STUDENT_ID,
    });

    const checkout = await facade.checkout(parentAuth(), {
      planCode: 'student_yearly',
      studentId: STUDENT_ID,
    });
    await facade.completeSandbox(parentAuth(), {
      paymentId: checkout.paymentId,
    });

    const child = await facade.getSubscription(parentAuth(), STUDENT_ID);
    expect(child.status).toBe('active');
    expect(child.planCode).toBe('student_yearly');
    expect(await facade.getDailyQuestionLimit(STUDENT_ID)).toBe(50);
    expect(await facade.getDailyQuestionLimit(PARENT_ID)).toBe(10);
  });

  it('rejects a parent checkout for an unlinked child', async () => {
    await expect(
      facade.checkout(parentAuth(), {
        planCode: 'student_monthly',
        studentId: STUDENT_ID,
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('rejects a student buying for someone else', async () => {
    await expect(
      facade.checkout(studentAuth(), {
        planCode: 'student_monthly',
        studentId: OTHER_ID,
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('returns the free entitlement before any payment', async () => {
    const entitlement = await facade.getSubscription(studentAuth());
    expect(entitlement).toMatchObject({
      planCode: 'free',
      status: 'free',
      dailyQuestionLimit: 10,
    });
    const quota = await facade.getQuota(studentAuth());
    expect(quota.dailyQuestionLimit).toBe(10);
    expect(quota.planCode).toBe('free');
  });
});
