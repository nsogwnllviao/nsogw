import type { PrismaService } from '../../../prisma/prisma.service';
import { hashPhoneOtp } from '../domain/phone-otp';
import { PhoneOtpTokenService } from './phone-otp-token.service';

type Row = {
  id: string;
  userId: string;
  phone: string;
  codeHash: string;
  expiresAt: Date;
  consumedAt: Date | null;
  createdAt: Date;
};

type Where = {
  id?: string;
  userId?: string;
  phone?: string;
  consumedAt?: null;
  expiresAt?: { gt: Date };
};

function makeFakePrisma() {
  const rows: Row[] = [];
  let seq = 0;

  const project = (row: Row, select?: Record<string, boolean>) => {
    if (!select) return row;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(select)) {
      out[key] = row[key as keyof Row];
    }
    return out;
  };

  const matches = (row: Row, where: Where) =>
    (where.id === undefined || row.id === where.id) &&
    (where.userId === undefined || row.userId === where.userId) &&
    (where.phone === undefined || row.phone === where.phone) &&
    (where.consumedAt === undefined || row.consumedAt === null) &&
    (where.expiresAt === undefined ||
      row.expiresAt.getTime() > where.expiresAt.gt.getTime());

  const phoneLoginToken = {
    updateMany: jest.fn(
      (args: { where: Where; data: { consumedAt: Date } }) => {
        let count = 0;
        for (const row of rows) {
          if (matches(row, args.where)) {
            row.consumedAt = args.data.consumedAt;
            count += 1;
          }
        }
        return Promise.resolve({ count });
      },
    ),
    create: jest.fn(
      (args: {
        data: {
          userId: string;
          phone: string;
          codeHash: string;
          expiresAt: Date;
        };
        select?: Record<string, boolean>;
      }) => {
        seq += 1;
        const row: Row = {
          id: `token-${seq}`,
          ...args.data,
          consumedAt: null,
          createdAt: new Date(Date.now() + seq),
        };
        rows.push(row);
        return Promise.resolve(project(row, args.select));
      },
    ),
    findFirst: jest.fn(
      (args: {
        where: Where;
        orderBy?: unknown;
        select?: Record<string, boolean>;
      }) => {
        const found = rows
          .filter((row) => matches(row, args.where))
          .sort((a, b) => {
            const byCreated = b.createdAt.getTime() - a.createdAt.getTime();
            if (byCreated !== 0) return byCreated;
            return b.id.localeCompare(a.id);
          })[0];
        return Promise.resolve(found ? project(found, args.select) : null);
      },
    ),
  };

  const fake = {
    phoneLoginToken,
    $transaction: jest.fn(
      (
        callback: (tx: { phoneLoginToken: typeof phoneLoginToken }) => unknown,
      ) => callback({ phoneLoginToken }),
    ),
  };

  return { fake, rows, phoneLoginToken };
}

function setup() {
  const { fake, rows, phoneLoginToken } = makeFakePrisma();
  const service = new PhoneOtpTokenService(fake as unknown as PrismaService);
  return { service, rows, phoneLoginToken };
}

const USER_ID = '11111111-1111-1111-1111-111111111111';
const PHONE = '09120000001';

describe('PhoneOtpTokenService', () => {
  it('issues a hashed code and supersedes earlier unconsumed tokens', async () => {
    const { service, rows } = setup();

    const first = await service.issue(USER_ID, PHONE);
    const second = await service.issue(USER_ID, PHONE);

    expect(first.code).toMatch(/^\d{6}$/);
    expect(second.code).toMatch(/^\d{6}$/);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.consumedAt).not.toBeNull();
    expect(rows[1]?.consumedAt).toBeNull();
    expect(rows[1]?.codeHash).toBe(hashPhoneOtp(PHONE, second.code));
    // Raw code is never stored.
    expect(rows[1]?.codeHash).not.toBe(second.code);
    expect(second.tokenId).toBe(rows[1]?.id);
    expect(second.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('findLatestActive returns only the latest unconsumed token for the exact phone snapshot', async () => {
    const { service } = setup();
    const issued = await service.issue(USER_ID, PHONE);

    await expect(service.findLatestActive(USER_ID, PHONE)).resolves.toEqual({
      id: issued.tokenId,
      codeHash: hashPhoneOtp(PHONE, issued.code),
      expiresAt: issued.expiresAt,
    });
    await expect(
      service.findLatestActive(USER_ID, '09120000002'),
    ).resolves.toBeNull();
    await expect(
      service.findLatestActive('22222222-2222-2222-2222-222222222222', PHONE),
    ).resolves.toBeNull();
  });

  it('findLatestActive orders deterministically by createdAt then id', async () => {
    const { service, rows, phoneLoginToken } = setup();
    await service.issue(USER_ID, PHONE);
    const second = await service.issue(USER_ID, PHONE);
    const firstRow = rows[0];
    const secondRow = rows[1];
    if (!firstRow || !secondRow) throw new Error('expected two issued rows');

    // Same-instant writes (identical createdAt) fall back to id desc.
    const sameInstant = new Date();
    firstRow.consumedAt = null;
    firstRow.createdAt = sameInstant;
    secondRow.consumedAt = null;
    secondRow.createdAt = sameInstant;

    const latest = await service.findLatestActive(USER_ID, PHONE);
    expect(latest?.id).toBe(second.tokenId);

    const args = phoneLoginToken.findFirst.mock.calls.at(-1)?.[0];
    expect(args?.orderBy).toEqual([{ createdAt: 'desc' }, { id: 'desc' }]);
  });

  it('consume is single-use and atomic-guarded', async () => {
    const { service } = setup();
    const issued = await service.issue(USER_ID, PHONE);

    await expect(service.consume(issued.tokenId)).resolves.toBe(true);
    await expect(service.consume(issued.tokenId)).resolves.toBe(false);
    await expect(service.findLatestActive(USER_ID, PHONE)).resolves.toBeNull();
  });

  it('expired tokens are neither found active nor consumable', async () => {
    const { service } = setup();
    const issued = await service.issue(USER_ID, PHONE, -1_000);

    await expect(service.findLatestActive(USER_ID, PHONE)).resolves.toBeNull();
    await expect(service.consume(issued.tokenId)).resolves.toBe(false);
  });

  it('invalidate marks the token consumed', async () => {
    const { service, rows } = setup();
    const issued = await service.issue(USER_ID, PHONE);

    await service.invalidate(issued.tokenId);

    expect(rows[0]?.consumedAt).not.toBeNull();
    await expect(service.consume(issued.tokenId)).resolves.toBe(false);
  });
});
