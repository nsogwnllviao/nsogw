import { validateEnv } from './env.validation';

function baseEnv(overrides: Record<string, unknown> = {}) {
  return {
    DATABASE_URL: 'postgresql://novis:novis@localhost:5432/novis',
    MINIO_ROOT_PASSWORD: 'minio-secret',
    JWT_ACCESS_SECRET: 'access-secret-16',
    JWT_REFRESH_SECRET: 'refresh-secret-16',
    ...overrides,
  };
}

describe('validateEnv billing (production)', () => {
  it('rejects the fake gateway in production', () => {
    expect(() =>
      validateEnv(
        baseEnv({
          NODE_ENV: 'production',
          PAYMENT_PROVIDER: 'fake',
          ZARINPAL_MERCHANT_ID: 'merchant-id-value',
          API_PUBLIC_URL: 'https://api.novis.app',
          APP_PUBLIC_URL: 'https://novis.app',
        }),
      ),
    ).toThrow(/PAYMENT_PROVIDER=fake is not allowed in production/);
  });

  it('rejects production without a merchant id', () => {
    expect(() =>
      validateEnv(
        baseEnv({
          NODE_ENV: 'production',
          PAYMENT_PROVIDER: 'zarinpal',
          ZARINPAL_MERCHANT_ID: '',
          API_PUBLIC_URL: 'https://api.novis.app',
          APP_PUBLIC_URL: 'https://novis.app',
        }),
      ),
    ).toThrow(/ZARINPAL_MERCHANT_ID is required in production/);
  });

  it('rejects a public http callback URL in production', () => {
    expect(() =>
      validateEnv(
        baseEnv({
          NODE_ENV: 'production',
          PAYMENT_PROVIDER: 'zarinpal',
          ZARINPAL_MERCHANT_ID: 'merchant-id-value',
          API_PUBLIC_URL: 'http://staging.novis.app',
          APP_PUBLIC_URL: 'https://novis.app',
        }),
      ),
    ).toThrow(/API_PUBLIC_URL must be https/);
  });

  it('accepts zarinpal + merchant + https in production', () => {
    const env = validateEnv(
      baseEnv({
        NODE_ENV: 'production',
        PAYMENT_PROVIDER: 'zarinpal',
        ZARINPAL_MERCHANT_ID: 'merchant-id-value',
        ZARINPAL_SANDBOX: 'false',
        API_PUBLIC_URL: 'https://api.novis.app',
        APP_PUBLIC_URL: 'https://novis.app',
      }),
    );
    expect(env.PAYMENT_PROVIDER).toBe('zarinpal');
    expect(env.ZARINPAL_SANDBOX).toBe(false);
  });

  it('allows localhost http in production for local compose', () => {
    const env = validateEnv(
      baseEnv({
        NODE_ENV: 'production',
        PAYMENT_PROVIDER: 'zarinpal',
        ZARINPAL_MERCHANT_ID: 'merchant-id-value',
        API_PUBLIC_URL: 'http://localhost',
        APP_PUBLIC_URL: 'http://127.0.0.1',
      }),
    );
    expect(env.API_PUBLIC_URL).toBe('http://localhost');
  });

  it('still allows the fake gateway outside production', () => {
    const env = validateEnv(baseEnv({ NODE_ENV: 'development' }));
    expect(env.PAYMENT_PROVIDER).toBe('fake');
  });
});
