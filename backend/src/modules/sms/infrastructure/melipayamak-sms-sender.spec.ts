import { Logger } from '@nestjs/common';
import { SmsNotConfiguredError, SmsSendError } from '../domain/sms.errors';
import {
  mapMelipayamakValueCode,
  MelipayamakSmsSender,
} from './melipayamak-sms-sender';

const PHONE = '09120000001';
const CODE = '042069';
const API_KEY = 'secret-api-key-value';

const originalFetch = global.fetch;

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: () => Promise.resolve(JSON.stringify(body)),
  };
}

function makeSender(overrides: Record<string, unknown> = {}) {
  return new MelipayamakSmsSender({
    username: 'panel-user',
    apiKey: API_KEY,
    patternCode: '123456',
    baseUrl: 'https://rest.payamak-panel.com/',
    timeoutMs: 1_000,
    ...overrides,
  });
}

afterEach(() => {
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

describe('MelipayamakSmsSender happy path', () => {
  it('POSTs the documented form to BaseServiceNumber preserving a leading-zero code', async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      jsonResponse({
        Value: '5084123456789012345',
        RetStatus: 1,
        StrRetStatus: 'OK',
      }),
    );
    global.fetch = fetchMock;

    const result = await makeSender().sendOtp(PHONE, CODE);

    expect(result).toEqual({ providerMessageId: '5084123456789012345' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [
      string,
      RequestInit & { signal: AbortSignal },
    ];
    expect(url).toBe(
      'https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber',
    );
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
    });
    const form = new URLSearchParams(
      typeof init.body === 'string' ? init.body : '',
    );
    expect(form.get('username')).toBe('panel-user');
    expect(form.get('password')).toBe(API_KEY);
    expect(form.get('text')).toBe('042069');
    expect(form.get('to')).toBe(PHONE);
    expect(form.get('bodyId')).toBe('123456');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('accepts a numeric-string RetStatus', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue(jsonResponse({ Value: '12345', RetStatus: '1' }));

    await expect(makeSender().sendOtp(PHONE, CODE)).resolves.toEqual({
      providerMessageId: '12345',
    });
  });

  it('logs only the sms.send event shape — never phone, code, or API key', async () => {
    const log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    global.fetch = jest
      .fn()
      .mockResolvedValue(
        jsonResponse({ Value: '5084123456789012345', RetStatus: 1 }),
      );

    await makeSender().sendOtp(PHONE, CODE);

    const logged = JSON.stringify(log.mock.calls);
    expect(logged).toContain('"event":"sms.send"');
    expect(logged).toContain('"provider":"melipayamak"');
    expect(logged).toContain('"outcome":"success"');
    expect(logged).not.toContain(PHONE);
    expect(logged).not.toContain(CODE);
    expect(logged).not.toContain(API_KEY);
    expect(logged).not.toContain('panel-user');
  });
});

describe('MelipayamakSmsSender failures', () => {
  it.each([
    ['0', 'auth'],
    ['-110', 'auth'],
    ['-111', 'ip'],
    ['-109', 'ip'],
    ['-4', 'template'],
    ['-5', 'template'],
    ['2', 'credit'],
    ['19', 'limits'],
    ['3', 'limits'],
    ['6', 'unavailable'],
    ['-6', 'unavailable'],
  ])('maps provider Value %s to %s without retrying', async (value, kind) => {
    const fetchMock = jest
      .fn()
      .mockResolvedValue(
        jsonResponse({ Value: value, RetStatus: 0, StrRetStatus: 'err' }),
      );
    global.fetch = fetchMock;

    const error = await makeSender()
      .sendOtp(PHONE, CODE)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SmsSendError);
    expect(error).toMatchObject({
      kind,
      providerCode: value,
      retStatus: 0,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('mapMelipayamakValueCode defaults unknown codes to unavailable', () => {
    expect(mapMelipayamakValueCode(null)).toBe('unavailable');
    expect(mapMelipayamakValueCode('999')).toBe('unavailable');
    expect(mapMelipayamakValueCode('18')).toBe('unavailable');
  });

  it('times out via AbortSignal.timeout and maps to unavailable/timeout', async () => {
    global.fetch = jest.fn((_url: string, init: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => {
          reject(
            (init.signal?.reason as Error | undefined) ??
              Object.assign(new Error('aborted'), { name: 'AbortError' }),
          );
        });
      });
    });

    const error = await makeSender({ timeoutMs: 20 })
      .sendOtp(PHONE, CODE)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SmsSendError);
    expect(error).toMatchObject({
      kind: 'unavailable',
      providerCode: 'timeout',
    });
  });

  it('maps network failures to unavailable/network', async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError('fetch failed'));

    const error = await makeSender()
      .sendOtp(PHONE, CODE)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SmsSendError);
    expect(error).toMatchObject({
      kind: 'unavailable',
      providerCode: 'network',
    });
  });

  it('maps a non-JSON provider response to unavailable/http_<status>', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 502,
      text: () => Promise.resolve('<html>bad gateway</html>'),
    });

    const error = await makeSender()
      .sendOtp(PHONE, CODE)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SmsSendError);
    expect(error).toMatchObject({
      kind: 'unavailable',
      providerCode: 'http_502',
    });
  });

  it('does not call the provider when not configured', async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock;
    const sender = makeSender({ apiKey: '' });

    expect(sender.isConfigured()).toBe(false);
    await expect(sender.sendOtp(PHONE, CODE)).rejects.toBeInstanceOf(
      SmsNotConfiguredError,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
